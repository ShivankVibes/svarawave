require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// In-memory room registry: roomId -> { hostId, locked, passcode, participants: Map<socketId, participant> }
const rooms = new Map();

function sanitizeRoomId(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '')
    .slice(0, 40);
}

function getRoomSnapshot(room) {
  return Array.from(room.participants.values());
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, activeRooms: rooms.size, uptime: process.uptime() });
});

app.get('/api/ice-servers', (req, res) => {
  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' }
  ];

  if (process.env.TURN_URL && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
    iceServers.push({
      urls: process.env.TURN_URL,
      username: process.env.TURN_USERNAME,
      credential: process.env.TURN_CREDENTIAL
    });
  } else {
    // Fallback Metered TURN servers for NAT / firewall traversal
    const meteredAuth = {
      username: '99aca009b521a187e9e195b3',
      credential: 'vDa8w2es/fLncp15'
    };
    iceServers.push(
      { urls: 'turn:a.relay.metered.ca:80', ...meteredAuth },
      { urls: 'turn:a.relay.metered.ca:80?transport=tcp', ...meteredAuth },
      { urls: 'turn:a.relay.metered.ca:443', ...meteredAuth },
      { urls: 'turns:a.relay.metered.ca:443?transport=tcp', ...meteredAuth }
    );
  }

  res.json({ iceServers });
});

app.get('/api/rooms/:roomId', (req, res) => {
  const roomId = sanitizeRoomId(req.params.roomId);
  const room = rooms.get(roomId);
  if (!room) {
    return res.json({ exists: false, participantCount: 0, locked: false, hasPasscode: false });
  }
  res.json({
    exists: true,
    participantCount: room.participants.size,
    locked: room.locked,
    hasPasscode: Boolean(room.passcode)
  });
});

io.on('connection', (socket) => {
  let currentRoomId = null;

  socket.on('join-room', ({ roomId: rawRoomId, name, passcode, audioEnabled, videoEnabled }, ack) => {
    const roomId = sanitizeRoomId(rawRoomId);
    if (!roomId) {
      return ack?.({ ok: false, error: 'Invalid room code.' });
    }

    let room = rooms.get(roomId);
    const isNewRoom = !room;

    if (isNewRoom) {
      room = {
        id: roomId,
        hostId: socket.id,
        locked: false,
        passcode: passcode ? String(passcode).trim() : '',
        participants: new Map()
      };
      rooms.set(roomId, room);
    } else {
      if (room.locked) {
        return ack?.({ ok: false, error: 'This meeting is locked by the host.' });
      }
      if (room.passcode && room.passcode !== String(passcode || '').trim()) {
        return ack?.({ ok: false, error: 'Incorrect meeting passcode.' });
      }
      if (room.participants.size >= 12) {
        return ack?.({ ok: false, error: 'Room is at full mesh capacity (12 participants max).' });
      }
    }

    const participant = {
      id: socket.id,
      name: String(name || 'Guest').trim().slice(0, 40) || 'Guest',
      audioEnabled: audioEnabled !== false,
      videoEnabled: videoEnabled !== false,
      screenSharing: false,
      handRaised: false,
      isHost: room.hostId === socket.id,
      joinedAt: Date.now()
    };

    currentRoomId = roomId;
    room.participants.set(socket.id, participant);
    socket.join(roomId);

    // Send existing participants to the newcomer so they initiate WebRTC offers
    const existing = getRoomSnapshot(room).filter((p) => p.id !== socket.id);

    ack?.({
      ok: true,
      roomId,
      self: participant,
      participants: existing,
      locked: room.locked
    });

    // Notify existing peers
    socket.to(roomId).emit('peer-joined', { participant });
  });

  // WebRTC signaling relay
  socket.on('webrtc-offer', ({ to, sdp }) => {
    if (!currentRoomId || !to) return;
    io.to(to).emit('webrtc-offer', { from: socket.id, sdp });
  });

  socket.on('webrtc-answer', ({ to, sdp }) => {
    if (!currentRoomId || !to) return;
    io.to(to).emit('webrtc-answer', { from: socket.id, sdp });
  });

  socket.on('webrtc-ice-candidate', ({ to, candidate }) => {
    if (!currentRoomId || !to) return;
    io.to(to).emit('webrtc-ice-candidate', { from: socket.id, candidate });
  });

  // Media state updates (mic, cam, screen share, hand raise)
  socket.on('media-state', (patch) => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room) return;
    const p = room.participants.get(socket.id);
    if (!p) return;

    if (typeof patch.audioEnabled === 'boolean') p.audioEnabled = patch.audioEnabled;
    if (typeof patch.videoEnabled === 'boolean') p.videoEnabled = patch.videoEnabled;
    if (typeof patch.screenSharing === 'boolean') p.screenSharing = patch.screenSharing;
    if (typeof patch.handRaised === 'boolean') p.handRaised = patch.handRaised;

    socket.to(currentRoomId).emit('peer-media-state', {
      id: socket.id,
      audioEnabled: p.audioEnabled,
      videoEnabled: p.videoEnabled,
      screenSharing: p.screenSharing,
      handRaised: p.handRaised
    });
  });

  // Chat messages
  socket.on('chat-message', ({ text }) => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room) return;
    const p = room.participants.get(socket.id);
    if (!p) return;

    const clean = String(text || '').trim().slice(0, 1000);
    if (!clean) return;

    io.to(currentRoomId).emit('chat-message', {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      senderId: socket.id,
      senderName: p.name,
      text: clean,
      timestamp: Date.now()
    });
  });

  // Floating emoji reactions
  socket.on('reaction', ({ emoji }) => {
    if (!currentRoomId) return;
    const allowed = ['👏', '❤️', '😂', '👍', '🎉', '🔥'];
    if (!allowed.includes(emoji)) return;
    const room = rooms.get(currentRoomId);
    const p = room?.participants.get(socket.id);
    if (!p) return;

    io.to(currentRoomId).emit('reaction', {
      senderId: socket.id,
      senderName: p.name,
      emoji
    });
  });

  // Host controls
  socket.on('host-toggle-lock', ({ locked }) => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room || room.hostId !== socket.id) return;
    room.locked = Boolean(locked);
    io.to(currentRoomId).emit('room-lock-changed', { locked: room.locked });
  });

  socket.on('host-mute-peer', ({ targetId }) => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room || room.hostId !== socket.id) return;
    if (room.participants.has(targetId)) {
      io.to(targetId).emit('force-mute', { by: socket.id });
    }
  });

  socket.on('host-kick-peer', ({ targetId }) => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    if (!room || room.hostId !== socket.id || targetId === socket.id) return;
    const targetSocket = io.sockets.sockets.get(targetId);
    if (targetSocket) {
      targetSocket.emit('kicked-from-room');
      leaveCurrentRoom(targetSocket, currentRoomId);
    }
  });

  function leaveCurrentRoom(sock, rId) {
    if (!rId) return;
    const room = rooms.get(rId);
    if (!room) return;

    const wasHost = room.hostId === sock.id;
    room.participants.delete(sock.id);
    sock.leave(rId);

    if (room.participants.size === 0) {
      rooms.delete(rId);
      return;
    }

    // Transfer host if host left
    if (wasHost) {
      const nextHost = room.participants.values().next().value;
      if (nextHost) {
        nextHost.isHost = true;
        room.hostId = nextHost.id;
        io.to(rId).emit('host-changed', { newHostId: nextHost.id, newHostName: nextHost.name });
      }
    }

    sock.to(rId).emit('peer-left', { id: sock.id });
  }

  socket.on('leave-room', () => {
    leaveCurrentRoom(socket, currentRoomId);
    currentRoomId = null;
  });

  socket.on('disconnect', () => {
    leaveCurrentRoom(socket, currentRoomId);
    currentRoomId = null;
  });
});

const os = require('os');
const PORT = process.env.PORT || 3001;
const HOST = '0.0.0.0';

function getLocalNetworkIPs() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

server.listen(PORT, HOST, () => {
  console.log(`\n🌊 SvaraWave server running:`);
  console.log(`   • Local (this device):   http://localhost:${PORT}`);
  const ips = getLocalNetworkIPs();
  if (ips.length > 0) {
    ips.forEach((ip) => {
      console.log(`   • On Your Wi-Fi (phone): http://${ip}:${PORT}`);
    });
  }
  console.log('');
});
