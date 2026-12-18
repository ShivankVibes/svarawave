require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const https = require('https');
const nodemailer = require('nodemailer');
const { MongoClient } = require('mongodb');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Shared MongoDB setup (database: y5j2, collection: svarawave)
const NINE_DAYS_MS = 9 * 24 * 60 * 60 * 1000;
const TEN_DAYS_MS = 10 * 24 * 60 * 60 * 1000;

let svarawaveCol = null;
if (process.env.MONGODB_URI) {
  const mongoClient = new MongoClient(process.env.MONGODB_URI);
  mongoClient.connect().then(async () => {
    const dbName = process.env.MONGODB_DB || 'y5j2';
    const db = mongoClient.db(dbName);
    svarawaveCol = db.collection('svarawave');
    await svarawaveCol.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => {});
    await svarawaveCol.updateOne(
      { _id: 'app_meta' },
      { $set: { app: 'SvaraWave', updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
      { upsert: true }
    );
    console.log(`✅ Connected to MongoDB (database: ${dbName}, collection: svarawave, 10-day TTL active)`);
  }).catch((err) => {
    console.warn('⚠️ MongoDB connection failed, continuing in-memory:', err.message);
  });
}

function getMailTransporter() {
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  if (!smtpUser || !smtpPass) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465,
    auth: { user: smtpUser, pass: smtpPass },
    connectionTimeout: 7000,
    greetingTimeout: 7000,
    socketTimeout: 10000
  });
}

async function sendEmailUnified({ to, subject, html, attachments = [] }) {
  // Prefer HTTPS-based Resend API if configured (works on Render Free Tier where SMTP 465/587 is blocked)
  if (process.env.RESEND_API_KEY) {
    const payload = {
      from: process.env.RESEND_FROM || 'SvaraWave <onboarding@resend.dev>',
      to: Array.isArray(to) ? to : [to],
      subject,
      html,
      attachments: attachments.map((a) => ({
        filename: a.filename,
        content: Buffer.isBuffer(a.content) ? a.content.toString('base64') : Buffer.from(String(a.content)).toString('base64')
      }))
    };
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`
      },
      body: JSON.stringify(payload)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.message || `Resend error (${resp.status})`);
    }
    return { provider: 'resend', id: data.id };
  }

  const transporter = getMailTransporter();
  if (!transporter) {
    const err = new Error('No email provider configured (set RESEND_API_KEY or SMTP_USER/SMTP_PASS).');
    err.notConfigured = true;
    throw err;
  }

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || `SvaraWave <${process.env.SMTP_USER}>`,
      to: Array.isArray(to) ? to.join(', ') : to,
      subject,
      html,
      attachments
    });
    return { provider: 'smtp' };
  } catch (err) {
    if (err.code === 'ETIMEDOUT' || err.code === 'ECONNREFUSED' || /timeout/i.test(err.message)) {
      throw new Error('SMTP connection timed out (Render Free Tier blocks outbound SMTP ports 465/587). Add RESEND_API_KEY on Render to send emails over HTTPS.');
    }
    throw err;
  }
}

async function sendDay9ExpiryAlert(room, usedByName, usedByEmail) {
  const recipients = new Set();
  if (room.ownerEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(room.ownerEmail)) recipients.add(room.ownerEmail);
  if (usedByEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(usedByEmail)) recipients.add(usedByEmail);
  if (recipients.size === 0 && process.env.SMTP_USER) recipients.add(process.env.SMTP_USER);

  console.warn(`⏰ [9TH-DAY ALERT] SvaraWave room/passcode "${room.id}" was used on Day 9 by "${usedByName}". Deleting at ${new Date(room.expiresAt).toISOString()}`);

  if (recipients.size === 0) return;

  const toList = Array.from(recipients);
  try {
    await sendEmailUnified({
      to: toList,
      subject: `⚠️ SvaraWave 9th-Day Alert: "${room.id}" expires in 24 hours`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#0f172a;color:#f8fafc;border-radius:14px;">
          <h2 style="margin:0 0 10px;color:#fbbf24;">⚠️ 9th-Day Usage Alert</h2>
          <p style="color:#cbd5e1;font-size:14px;line-height:1.5;">
            Your SvaraWave room/passcode <strong>${room.id}</strong> was just accessed by <strong>${String(usedByName || 'a participant').replace(/</g, '&lt;')}</strong> on <strong>Day 9</strong>.
          </p>
          <p style="color:#fca5a5;font-size:14px;line-height:1.5;">
            Per the 10-day retention policy, this room, its passcode, and associated account data will be <strong>permanently deleted tomorrow</strong> (${new Date(room.expiresAt).toUTCString()}).
          </p>
        </div>
      `
    });
    console.log(`📧 Sent 9th-day expiry alert email to ${toList.join(', ')} for room "${room.id}"`);
  } catch (err) {
    console.error('Failed to send 9th-day alert email:', err.message);
  }
}

// Cleanup expired (10+ days old) rooms & passcodes every 15 minutes
setInterval(async () => {
  const now = Date.now();
  for (const [rId, room] of rooms.entries()) {
    if (now >= room.expiresAt) {
      io.to(rId).emit('room-expired', { message: 'This room & passcode expired (10 days after creation) and have been deleted.' });
      rooms.delete(rId);
      console.log(`🗑️ Deleted expired SvaraWave room/passcode "${rId}" (10 days after creation)`);
    }
  }
  if (svarawaveCol) {
    await svarawaveCol.deleteMany({ type: 'room', expiresAt: { $lte: new Date(now) } }).catch(() => {});
  }
}, 15 * 60 * 1000);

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

function fetchMeteredIce(apiKey) {
  return new Promise((resolve) => {
    const url = `https://dvarabell.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(apiKey)}`;
    https.get(url, (resp) => {
      let body = '';
      resp.on('data', (c) => (body += c));
      resp.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          if (Array.isArray(parsed) && parsed.length > 0) return resolve(parsed);
        } catch (_) {}
        resolve(null);
      });
    }).on('error', () => resolve(null));
  });
}

app.get('/api/ice-servers', async (req, res) => {
  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' }
  ];

  if (process.env.METERED_API_KEY) {
    const dynamicIce = await fetchMeteredIce(process.env.METERED_API_KEY);
    if (dynamicIce) {
      return res.json({ iceServers: [...iceServers, ...dynamicIce] });
    }
  }

  if (process.env.TURN_URL && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
    iceServers.push({
      urls: process.env.TURN_URL,
      username: process.env.TURN_USERNAME,
      credential: process.env.TURN_CREDENTIAL
    });
  } else {
    // Global Metered TURN relays (including port 443 TLS for strict school/corporate Wi-Fi)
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

async function transcribeWithAI(recordingBase64, recordingMime) {
  const base64Data = recordingBase64.includes(',') ? recordingBase64.split(',')[1] : recordingBase64;
  const audioBuffer = Buffer.from(base64Data, 'base64');
  const mime = (recordingMime || 'video/webm').split(';')[0];
  const ext = mime.includes('mp4') ? 'mp4' : 'webm';

  // Option 1: Groq Whisper (fastest & free tier)
  if (process.env.GROQ_API_KEY) {
    const form = new FormData();
    form.append('file', new Blob([audioBuffer], { type: mime }), `call.${ext}`);
    form.append('model', 'whisper-large-v3-turbo');
    form.append('response_format', 'verbose_json');

    const resp = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: form
    });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Groq Whisper error (${resp.status}): ${errText.slice(0, 200)}`);
    }
    const data = await resp.json();
    if (Array.isArray(data.segments) && data.segments.length > 0) {
      return data.segments.map((s) => {
        const sec = Math.floor(s.start || 0);
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        return { speaker: 'Call Audio', time: `${mm}:${ss}`, text: String(s.text || '').trim() };
      }).filter((x) => x.text);
    }
    if (data.text) {
      return [{ speaker: 'Call Audio', time: '00:00', text: data.text.trim() }];
    }
    return [];
  }

  // Option 2: Gemini 2.5 Flash multimodal audio transcription
  if (process.env.GEMINI_API_KEY) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: 'Transcribe this call recording accurately. Return only a JSON array of objects with keys "time" (MM:SS), "speaker" (e.g. Speaker 1, Speaker 2), and "text". If there is no speech, return [].' },
            { inline_data: { mime_type: mime, data: base64Data } }
          ]
        }],
        generationConfig: { responseMimeType: 'application/json' }
      })
    });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Gemini error (${resp.status}): ${errText.slice(0, 200)}`);
    }
    const data = await resp.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
    const parsed = JSON.parse(rawText);
    if (Array.isArray(parsed)) {
      return parsed.map((l) => ({
        speaker: String(l.speaker || 'Speaker'),
        time: String(l.time || '00:00'),
        text: String(l.text || '').trim()
      })).filter((x) => x.text);
    }
    return [];
  }

  return null;
}

async function summarizeWithGroq(lines) {
  if (!process.env.GROQ_API_KEY || !Array.isArray(lines) || lines.length === 0) return null;
  const plain = lines.map((l) => `[${l.time || '00:00'}] ${l.speaker || 'Speaker'}: ${l.text || ''}`).join('\n').slice(0, 12000);
  try {
    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content: 'Summarize this video call transcript concisely with: 1) Key Summary (2-3 bullets), and 2) Action Items (if any). Keep it clean plain text.'
          },
          { role: 'user', content: plain }
        ]
      })
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    return data?.choices?.[0]?.message?.content?.trim() || null;
  } catch (_) {
    return null;
  }
}

app.post('/api/transcribe', async (req, res) => {
  try {
    const { recordingBase64, recordingMime, roomId } = req.body || {};
    if (!recordingBase64) {
      return res.status(400).json({ ok: false, error: 'No recording provided.' });
    }
    const lines = await transcribeWithAI(recordingBase64, recordingMime);
    if (lines === null) {
      return res.status(200).json({
        ok: false,
        configured: false,
        error: 'Set GROQ_API_KEY or GEMINI_API_KEY on the server for AI audio transcription.'
      });
    }
    const summary = await summarizeWithGroq(lines);
    if (svarawaveCol && roomId && lines.length > 0) {
      svarawaveCol.updateOne(
        { type: 'room', roomId: sanitizeRoomId(roomId) },
        { $set: { aiTranscript: lines, aiSummary: summary || '', transcribedAt: new Date() } }
      ).catch(() => {});
    }
    res.json({ ok: true, transcript: lines, summary });
  } catch (err) {
    console.error('AI transcribe error:', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Phase 3: Email Call Recording & Transcript Summary
app.post('/api/send-summary', async (req, res) => {
  try {
    const { email, roomId, participantName, duration, transcript, recordingBase64, recordingMime } = req.body || {};
    const cleanEmail = String(email || '').trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
    }

    if (!process.env.RESEND_API_KEY && (!process.env.SMTP_USER || !process.env.SMTP_PASS)) {
      return res.status(200).json({
        ok: false,
        configured: false,
        error: 'Email provider is not configured yet (add RESEND_API_KEY on Render, or SMTP_USER/SMTP_PASS locally).'
      });
    }

    let lines = Array.isArray(transcript) ? transcript : [];
    if (lines.length === 0 && recordingBase64) {
      try {
        const aiLines = await transcribeWithAI(recordingBase64, recordingMime);
        if (Array.isArray(aiLines) && aiLines.length > 0) lines = aiLines;
      } catch (e) {
        console.warn('Auto AI transcribe during email failed:', e.message);
      }
    }
    const aiSummary = await summarizeWithGroq(lines);
    const summaryHtml = aiSummary
      ? `<div style="background:#1e293b;padding:16px;border-radius:10px;border:1px solid rgba(96,165,250,0.35);margin-bottom:14px;"><h3 style="margin:0 0 8px;font-size:15px;color:#60a5fa;">AI Meeting Summary</h3><pre style="margin:0;white-space:pre-wrap;font-family:Inter,Arial,sans-serif;font-size:13px;line-height:1.5;color:#e2e8f0;">${aiSummary.replace(/</g, '&lt;')}</pre></div>`
      : '';
    const transcriptHtml = lines.length
      ? lines.map((l) => `<p style="margin:6px 0;font-family:sans-serif;font-size:14px;"><strong>${String(l.speaker || 'Speaker').replace(/</g, '&lt;')}</strong> <span style="color:#64748b;font-size:12px;">(${String(l.time || '')})</span>: ${String(l.text || '').replace(/</g, '&lt;')}</p>`).join('')
      : '<p style="color:#64748b;font-family:sans-serif;">No live transcript lines were captured during this call.</p>';

    const attachments = [];
    if (recordingBase64 && typeof recordingBase64 === 'string') {
      const base64Data = recordingBase64.includes(',') ? recordingBase64.split(',')[1] : recordingBase64;
      const ext = (recordingMime || '').includes('mp4') ? 'mp4' : 'webm';
      attachments.push({
        filename: `SvaraWave-${sanitizeRoomId(roomId) || 'call'}.${ext}`,
        content: Buffer.from(base64Data, 'base64'),
        contentType: recordingMime || 'video/webm'
      });
    }
    if (lines.length > 0) {
      const txtContent = lines.map((l) => `[${l.time || ''}] ${l.speaker || 'Speaker'}: ${l.text || ''}`).join('\n');
      attachments.push({
        filename: `SvaraWave-${sanitizeRoomId(roomId) || 'call'}-transcript.txt`,
        content: txtContent,
        contentType: 'text/plain'
      });
    }

    await sendEmailUnified({
      to: cleanEmail,
      subject: `SvaraWave Call Summary — Room "${roomId || 'meeting'}" (${duration || '00:00'})`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:640px;margin:0 auto;padding:24px;background:#0f172a;color:#f8fafc;border-radius:14px;">
          <h2 style="margin:0 0 8px;color:#60a5fa;">SvaraWave Call Summary</h2>
          <p style="margin:0 0 18px;color:#94a3b8;font-size:14px;">
            Room: <strong style="color:#fff;">${String(roomId || '').replace(/</g, '&lt;')}</strong> &bull;
            Duration: <strong style="color:#fff;">${String(duration || '00:00').replace(/</g, '&lt;')}</strong> &bull;
            Requested by: <strong style="color:#fff;">${String(participantName || 'Participant').replace(/</g, '&lt;')}</strong>
          </p>
          ${summaryHtml}
          <div style="background:#1e293b;padding:16px;border-radius:10px;border:1px solid rgba(255,255,255,0.1);">
            <h3 style="margin:0 0 10px;font-size:15px;color:#f8fafc;">Call Transcript</h3>
            ${transcriptHtml}
          </div>
          ${attachments.some((a) => a.filename.endsWith('.webm') || a.filename.endsWith('.mp4')) ? '<p style="margin-top:16px;font-size:13px;color:#34d399;">Your call recording is attached to this email.</p>' : ''}
        </div>
      `,
      attachments
    });

    res.json({ ok: true, message: `Summary emailed to ${cleanEmail}!` });
  } catch (err) {
    console.error('Send summary email error:', err);
    res.status(500).json({ ok: false, error: err.message || 'Failed to send email.' });
  }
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

  socket.on('join-room', async ({ roomId: rawRoomId, name, passcode, email, audioEnabled, videoEnabled }, ack) => {
    const roomId = sanitizeRoomId(rawRoomId);
    if (!roomId) {
      return ack?.({ ok: false, error: 'Invalid room code.' });
    }

    const now = Date.now();
    let room = rooms.get(roomId);

    // Hydrate from MongoDB if server restarted and room is still within 10 days
    if (!room && svarawaveCol) {
      const dbRoom = await svarawaveCol.findOne({ type: 'room', roomId }).catch(() => null);
      if (dbRoom) {
        const dbExpiresAt = dbRoom.expiresAt ? new Date(dbRoom.expiresAt).getTime() : (new Date(dbRoom.createdAt).getTime() + TEN_DAYS_MS);
        if (now >= dbExpiresAt) {
          await svarawaveCol.deleteOne({ _id: dbRoom._id }).catch(() => {});
        } else {
          room = {
            id: roomId,
            hostId: null,
            locked: Boolean(dbRoom.locked),
            passcode: dbRoom.passcode || '',
            ownerEmail: dbRoom.ownerEmail || '',
            createdAt: new Date(dbRoom.createdAt).getTime(),
            expiresAt: dbExpiresAt,
            day9AlertSent: Boolean(dbRoom.day9AlertSent),
            participants: new Map()
          };
          rooms.set(roomId, room);
        }
      }
    }

    // Delete if 10+ days old
    if (room && now >= room.expiresAt) {
      rooms.delete(roomId);
      if (svarawaveCol) await svarawaveCol.deleteOne({ type: 'room', roomId }).catch(() => {});
      room = null;
    }

    const isNewRoom = !room;

    if (isNewRoom) {
      const createdAt = now;
      const expiresAt = now + TEN_DAYS_MS;
      room = {
        id: roomId,
        hostId: socket.id,
        locked: false,
        passcode: passcode ? String(passcode).trim() : '',
        ownerEmail: email ? String(email).trim() : '',
        createdAt,
        expiresAt,
        day9AlertSent: false,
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
      if (!room.hostId) {
        room.hostId = socket.id;
      }
    }

    const participant = {
      id: socket.id,
      name: String(name || 'Guest').trim().slice(0, 40) || 'Guest',
      email: email ? String(email).trim() : '',
      audioEnabled: audioEnabled !== false,
      videoEnabled: videoEnabled !== false,
      screenSharing: false,
      handRaised: false,
      isHost: room.hostId === socket.id,
      joinedAt: now
    };

    currentRoomId = roomId;
    room.participants.set(socket.id, participant);
    socket.join(roomId);

    // 9th-Day Usage Alert check (between Day 9 and Day 10)
    const ageMs = now - room.createdAt;
    if (ageMs >= NINE_DAYS_MS && ageMs < TEN_DAYS_MS && !room.day9AlertSent) {
      room.day9AlertSent = true;
      sendDay9ExpiryAlert(room, participant.name, participant.email);
      socket.emit('expiry-warning', {
        message: '⚠️ Day 9 Alert: This room & passcode will be automatically deleted tomorrow (10 days after creation).'
      });
    }

    if (svarawaveCol) {
      svarawaveCol.updateOne(
        { type: 'room', roomId },
        {
          $setOnInsert: {
            type: 'room',
            roomId,
            passcode: room.passcode,
            ownerEmail: room.ownerEmail,
            createdAt: new Date(room.createdAt),
            expiresAt: new Date(room.expiresAt)
          },
          $set: {
            lastActivityAt: new Date(),
            day9AlertSent: room.day9AlertSent
          },
          $push: { joins: { name: participant.name, email: participant.email, joinedAt: new Date() } }
        },
        { upsert: true }
      ).catch(() => {});
    }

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
  socket.on('webrtc-offer', ({ to, sdp, reset }) => {
    if (!currentRoomId || !to) return;
    io.to(to).emit('webrtc-offer', { from: socket.id, sdp, reset: Boolean(reset) });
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

  // Live transcript line broadcast
  socket.on('transcript-line', ({ text, time }) => {
    if (!currentRoomId) return;
    const room = rooms.get(currentRoomId);
    const p = room?.participants.get(socket.id);
    if (!p) return;
    const clean = String(text || '').trim().slice(0, 500);
    if (!clean) return;
    const entry = {
      speaker: p.name,
      text: clean,
      time: String(time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
    };
    if (svarawaveCol) {
      svarawaveCol.updateOne(
        { type: 'room', roomId: currentRoomId },
        { $push: { transcript: entry } }
      ).catch(() => {});
    }
    io.to(currentRoomId).emit('transcript-line', entry);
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
      room.hostId = null;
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
