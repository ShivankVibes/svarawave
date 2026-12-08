/* SvaraWave — WebRTC Mesh Video Conferencing Client */
(() => {
  const socket = io();

  // DOM References
  const lobbyScreen = document.getElementById('lobby-screen');
  const roomScreen = document.getElementById('room-screen');
  const previewVideo = document.getElementById('preview-video');
  const previewOffOverlay = document.getElementById('preview-off-overlay');
  const previewAvatar = document.getElementById('preview-avatar');
  const lobbyMicBtn = document.getElementById('lobby-mic-btn');
  const lobbyCamBtn = document.getElementById('lobby-cam-btn');
  const micSelect = document.getElementById('mic-select');
  const camSelect = document.getElementById('cam-select');
  const joinForm = document.getElementById('join-form');
  const displayNameInput = document.getElementById('display-name');
  const roomCodeInput = document.getElementById('room-code');
  const roomPasscodeInput = document.getElementById('room-passcode');
  const genCodeBtn = document.getElementById('gen-code-btn');
  const lobbyError = document.getElementById('lobby-error');

  const roomTitle = document.getElementById('room-title');
  const lockBadge = document.getElementById('lock-badge');
  const meetingTimer = document.getElementById('meeting-timer');
  const videoStage = document.getElementById('video-stage');
  const participantCountEl = document.getElementById('participant-count');
  const participantsList = document.getElementById('participants-list');
  const hostControlsBar = document.getElementById('host-controls-bar');
  const toggleLockBtn = document.getElementById('toggle-lock-btn');
  const sideDrawer = document.getElementById('side-drawer');
  const chatBadge = document.getElementById('chat-badge');
  const chatMessages = document.getElementById('chat-messages');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const reactionsLayer = document.getElementById('reactions-layer');
  const inviteDialog = document.getElementById('invite-dialog');
  const inviteUrlText = document.getElementById('invite-url-text');
  const toastEl = document.getElementById('toast');

  const micBtn = document.getElementById('mic-btn');
  const camBtn = document.getElementById('cam-btn');
  const screenBtn = document.getElementById('screen-btn');
  const handBtn = document.getElementById('hand-btn');
  const leaveBtn = document.getElementById('leave-btn');
  const layoutToggleBtn = document.getElementById('layout-toggle-btn');
  const dataSaverBtn = document.getElementById('data-saver-btn');

  // App State
  let localStream = null;
  let screenStream = null;
  let iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
  let roomId = null;
  let selfUser = null;
  let isRoomLocked = false;
  let audioEnabled = true;
  let videoEnabled = true;
  let screenSharing = false;
  let handRaised = false;
  let dataSaverMode = false;
  let pinnedPeerId = null;
  let spotlightMode = false;
  let unreadChat = 0;
  let timerInterval = null;
  let meetingStartMs = 0;

  // Shared AudioContext for lightweight speaker detection (avoids N contexts + 60fps RAF)
  let sharedAudioCtx = null;

  // peerId -> { pc, participant, stream, pendingCandidates, analyserStop }
  const peers = new Map();

  // Polyfill-free light-dismiss fallback for <dialog closedby="any">
  if (!('closedBy' in HTMLDialogElement.prototype) && inviteDialog) {
    const outside = (e, dlg) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    inviteDialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, inviteDialog); });
    inviteDialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, inviteDialog)) inviteDialog.close(); });
  }

  // Fallback if Invoker Commands (`command="show-modal"`) are unsupported
  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    document.getElementById('invite-modal-btn')?.addEventListener('click', () => inviteDialog?.showModal());
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  function generateRoomCode() {
    const words = ['alpha', 'nova', 'pulse', 'orbit', 'spark', 'zenith'];
    const w = words[Math.floor(Math.random() * words.length)];
    const num = Math.floor(1000 + Math.random() * 9000);
    return `${w}-${num}`;
  }

  // Prefill from ?room= URL param
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('room')) {
    roomCodeInput.value = urlParams.get('room');
  } else {
    roomCodeInput.value = generateRoomCode();
  }

  displayNameInput.addEventListener('input', () => {
    const val = displayNameInput.value.trim();
    previewAvatar.textContent = val ? val[0].toUpperCase() : '?';
  });

  genCodeBtn.addEventListener('click', () => {
    roomCodeInput.value = generateRoomCode();
  });

  // ── MEDIA & DEVICES ─────────────────────────────────────────────
  async function loadDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const devices = await navigator.mediaDevices.enumerateDevices();
    const mics = devices.filter((d) => d.kind === 'audioinput');
    const cams = devices.filter((d) => d.kind === 'videoinput');

    micSelect.innerHTML = mics.map((d, i) => `<option value="${d.deviceId}">${d.label || `Microphone ${i + 1}`}</option>`).join('');
    camSelect.innerHTML = cams.map((d, i) => `<option value="${d.deviceId}">${d.label || `Camera ${i + 1}`}</option>`).join('');
  }

  async function initPreviewMedia() {
    try {
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
      }
      const videoPreset = {
        width: { ideal: 640, max: 960 },
        height: { ideal: 360, max: 540 },
        frameRate: { ideal: 24, max: 24 }
      };
      const constraints = {
        audio: micSelect.value
          ? { deviceId: { exact: micSelect.value }, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: camSelect.value ? { deviceId: { exact: camSelect.value }, ...videoPreset } : videoPreset
      };
      localStream = await navigator.mediaDevices.getUserMedia(constraints);
      localStream.getAudioTracks().forEach((t) => (t.enabled = audioEnabled));
      localStream.getVideoTracks().forEach((t) => (t.enabled = videoEnabled));
      previewVideo.srcObject = localStream;
      previewOffOverlay.classList.toggle('hidden', videoEnabled);
      await loadDevices();
    } catch (err) {
      lobbyError.textContent = 'Camera/microphone permission needed to join with video. You can still join muted.';
      console.warn('Media preview error:', err);
    }
  }

  micSelect.addEventListener('change', initPreviewMedia);
  camSelect.addEventListener('change', initPreviewMedia);

  function syncLobbyButtons() {
    lobbyMicBtn.classList.toggle('off', !audioEnabled);
    lobbyMicBtn.setAttribute('aria-pressed', String(audioEnabled));
    lobbyMicBtn.querySelector('.label').textContent = audioEnabled ? 'Mic On' : 'Mic Off';

    lobbyCamBtn.classList.toggle('off', !videoEnabled);
    lobbyCamBtn.setAttribute('aria-pressed', String(videoEnabled));
    lobbyCamBtn.querySelector('.label').textContent = videoEnabled ? 'Cam On' : 'Cam Off';
    previewOffOverlay.classList.toggle('hidden', videoEnabled);
  }

  lobbyMicBtn.addEventListener('click', () => {
    audioEnabled = !audioEnabled;
    localStream?.getAudioTracks().forEach((t) => (t.enabled = audioEnabled));
    syncLobbyButtons();
  });

  lobbyCamBtn.addEventListener('click', () => {
    videoEnabled = !videoEnabled;
    localStream?.getVideoTracks().forEach((t) => (t.enabled = videoEnabled));
    syncLobbyButtons();
  });

  // Fetch ICE servers early
  fetch('/api/ice-servers')
    .then((r) => r.json())
    .then((d) => { if (Array.isArray(d.iceServers)) iceServers = d.iceServers; })
    .catch(() => {});

  initPreviewMedia();

  // ── JOIN MEETING ────────────────────────────────────────────────
  joinForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    lobbyError.textContent = '';

    const name = displayNameInput.value.trim();
    const code = roomCodeInput.value.trim();
    const passcode = roomPasscodeInput.value.trim();
    if (!name || !code) {
      lobbyError.textContent = 'Please enter your name and a meeting code.';
      return;
    }

    socket.emit('join-room', {
      roomId: code,
      name,
      passcode,
      audioEnabled,
      videoEnabled
    }, (res) => {
      if (!res?.ok) {
        lobbyError.textContent = res?.error || 'Unable to join room.';
        return;
      }

      roomId = res.roomId;
      selfUser = res.self;
      isRoomLocked = Boolean(res.locked);
      enterMeetingUI(res.participants || []);
    });
  });

  function enterMeetingUI(existingParticipants) {
    lobbyScreen.classList.remove('active');
    roomScreen.classList.add('active');

    roomTitle.textContent = roomId;
    const shareUrl = `${window.location.origin}/?room=${encodeURIComponent(roomId)}`;
    inviteUrlText.textContent = shareUrl;
    window.history.replaceState({}, '', `?room=${encodeURIComponent(roomId)}`);

    syncRoomControls();
    updateLockUI();

    // Render self tile
    renderVideoTile({
      id: 'local',
      name: `${selfUser.name} (You)`,
      audioEnabled,
      videoEnabled,
      screenSharing,
      handRaised,
      isLocal: true
    }, localStream);

    // Connect to all existing participants (newcomer sends offers)
    existingParticipants.forEach((p) => {
      createPeerConnection(p, true);
    });

    refreshParticipantsUI();
    startTimer();
    appendSystemChat(`You joined room "${roomId}".`);
  }

  function startTimer() {
    meetingStartMs = Date.now();
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      const sec = Math.floor((Date.now() - meetingStartMs) / 1000);
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      meetingTimer.textContent = `${m}:${s}`;
    }, 1000);
  }

  // ── ADAPTIVE BANDWIDTH & QUALITY SCALING (5+ PEERS) ──────────────
  function getTargetVideoProfile() {
    const totalParticipants = peers.size + 1;
    if (dataSaverMode) {
      return { maxBitrate: 120000, maxFramerate: 12, scaleResolutionDownBy: 2.0, label: 'Data Saver' };
    }
    if (screenSharing) {
      return { maxBitrate: 900000, maxFramerate: 15, scaleResolutionDownBy: 1.0, label: 'Screen Share' };
    }
    if (totalParticipants <= 2) {
      return { maxBitrate: 1000000, maxFramerate: 24, scaleResolutionDownBy: 1.0, label: 'HD' };
    }
    if (totalParticipants <= 4) {
      return { maxBitrate: 420000, maxFramerate: 20, scaleResolutionDownBy: 1.35, label: 'Balanced' };
    }
    // 5+ participants in mesh: cap each upload stream so 4+ simultaneous streams stay lag-free
    return { maxBitrate: 220000, maxFramerate: 15, scaleResolutionDownBy: 1.8, label: `${totalParticipants}p Optimized` };
  }

  async function applyAdaptiveVideoQuality() {
    const profile = getTargetVideoProfile();
    if (dataSaverBtn) {
      dataSaverBtn.classList.toggle('active', dataSaverMode || peers.size + 1 >= 5);
      dataSaverBtn.setAttribute('aria-pressed', String(dataSaverMode));
      dataSaverBtn.textContent = dataSaverMode ? '📶 Data Saver' : `📶 ${profile.label}`;
    }

    for (const { pc } of peers.values()) {
      for (const sender of pc.getSenders()) {
        if (!sender.track) continue;
        try {
          const params = sender.getParameters();
          if (!params.encodings || params.encodings.length === 0) {
            params.encodings = [{}];
          }
          if (sender.track.kind === 'video') {
            params.degradationPreference = 'maintain-framerate';
            params.encodings[0].maxBitrate = profile.maxBitrate;
            params.encodings[0].maxFramerate = profile.maxFramerate;
            params.encodings[0].scaleResolutionDownBy = profile.scaleResolutionDownBy;
          } else if (sender.track.kind === 'audio') {
            params.encodings[0].maxBitrate = 48000;
          }
          await sender.setParameters(params);
        } catch (_) {
          // Some browsers restrict setParameters before negotiation completes
        }
      }
    }
  }

  dataSaverBtn?.addEventListener('click', () => {
    dataSaverMode = !dataSaverMode;
    applyAdaptiveVideoQuality();
    showToast(dataSaverMode ? 'Data Saver ON (120 kbps/peer)' : 'Auto quality enabled');
  });

  // ── WEBRTC PEER CONNECTIONS ─────────────────────────────────────
  function createPeerConnection(participant, isInitiator) {
    if (peers.has(participant.id)) return peers.get(participant.id);

    const pc = new RTCPeerConnection({
      iceServers,
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
      iceCandidatePoolSize: 4
    });
    const remoteStream = new MediaStream();
    const peerObj = {
      pc,
      participant,
      stream: remoteStream,
      pendingCandidates: [],
      analyserStop: null
    };
    peers.set(participant.id, peerObj);

    // Attach local tracks (or screen track if currently sharing)
    if (localStream) {
      localStream.getTracks().forEach((track) => {
        if (track.kind === 'video' && screenSharing && screenStream) {
          const scrTrack = screenStream.getVideoTracks()[0];
          if (scrTrack) {
            pc.addTrack(scrTrack, screenStream);
            return;
          }
        }
        pc.addTrack(track, localStream);
      });
    }

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((t) => {
        if (!remoteStream.getTracks().some((rt) => rt.id === t.id)) {
          remoteStream.addTrack(t);
        }
      });
      const vid = document.querySelector(`#tile-${CSS.escape(participant.id)} video`);
      if (vid && vid.srcObject !== remoteStream) {
        vid.srcObject = remoteStream;
      }
      if (!peerObj.analyserStop && remoteStream.getAudioTracks().length > 0) {
        peerObj.analyserStop = attachSpeakerDetector(participant.id, remoteStream);
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('webrtc-ice-candidate', {
          to: participant.id,
          candidate: event.candidate
        });
      }
    };

    renderVideoTile({ ...participant, isLocal: false }, remoteStream);

    if (isInitiator) {
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => {
          socket.emit('webrtc-offer', { to: participant.id, sdp: pc.localDescription });
        })
        .catch((err) => console.error('Offer error:', err));
    }

    // Re-scale bitrate for current participant count
    setTimeout(() => applyAdaptiveVideoQuality(), 400);

    return peerObj;
  }

  socket.on('peer-joined', ({ participant }) => {
    createPeerConnection(participant, false);
    applyAdaptiveVideoQuality();
    refreshParticipantsUI();
    appendSystemChat(`${participant.name} joined the meeting.`);
  });

  socket.on('webrtc-offer', async ({ from, sdp }) => {
    let peerObj = peers.get(from);
    if (!peerObj) {
      peerObj = createPeerConnection({ id: from, name: 'Participant', audioEnabled: true, videoEnabled: true }, false);
    }
    const { pc } = peerObj;
    await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    while (peerObj.pendingCandidates.length) {
      await pc.addIceCandidate(new RTCIceCandidate(peerObj.pendingCandidates.shift()));
    }
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    socket.emit('webrtc-answer', { to: from, sdp: pc.localDescription });
  });

  socket.on('webrtc-answer', async ({ from, sdp }) => {
    const peerObj = peers.get(from);
    if (!peerObj) return;
    await peerObj.pc.setRemoteDescription(new RTCSessionDescription(sdp));
    while (peerObj.pendingCandidates.length) {
      await peerObj.pc.addIceCandidate(new RTCIceCandidate(peerObj.pendingCandidates.shift()));
    }
  });

  socket.on('webrtc-ice-candidate', async ({ from, candidate }) => {
    const peerObj = peers.get(from);
    if (!peerObj || !candidate) return;
    if (peerObj.pc.remoteDescription) {
      await peerObj.pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
    } else {
      peerObj.pendingCandidates.push(candidate);
    }
  });

  socket.on('peer-left', ({ id }) => {
    const peerObj = peers.get(id);
    if (!peerObj) return;
    appendSystemChat(`${peerObj.participant.name} left the meeting.`);
    peerObj.analyserStop?.();
    peerObj.pc.close();
    peers.delete(id);
    document.getElementById(`tile-${id}`)?.remove();
    if (pinnedPeerId === id) pinnedPeerId = null;
    updateGridLayout();
    refreshParticipantsUI();
    applyAdaptiveVideoQuality();
  });

  socket.on('peer-media-state', ({ id, audioEnabled: a, videoEnabled: v, screenSharing: s, handRaised: h }) => {
    const peerObj = peers.get(id);
    if (!peerObj) return;
    Object.assign(peerObj.participant, {
      audioEnabled: a,
      videoEnabled: v,
      screenSharing: s,
      handRaised: h
    });
    updateTileUI(id, peerObj.participant);
    refreshParticipantsUI();
  });

  // ── VIDEO TILE RENDERING ────────────────────────────────────────
  function renderVideoTile(user, stream) {
    const tileId = `tile-${user.id}`;
    let tile = document.getElementById(tileId);
    if (!tile) {
      tile = document.createElement('div');
      tile.id = tileId;
      tile.className = `video-tile${user.isLocal ? ' local' : ''}`;
      tile.innerHTML = `
        <video autoplay playsinline ${user.isLocal ? 'muted' : ''}></video>
        <div class="tile-avatar">
          <div class="avatar-circle">${(user.name || '?')[0].toUpperCase()}</div>
          <span>${escapeHtml(user.name)}</span>
        </div>
        <div class="hand-badge hidden">✋ Hand Raised</div>
        <div class="tile-overlay-bar">
          <span class="tile-name-pill">
            <span class="mic-state">🎤</span>
            <span class="name-text">${escapeHtml(user.name)}</span>
          </span>
          <button type="button" class="tile-pin-btn" title="Pin / Unpin">📌 Pin</button>
        </div>
      `;
      tile.querySelector('.tile-pin-btn').addEventListener('click', () => {
        pinnedPeerId = pinnedPeerId === user.id ? null : user.id;
        updateGridLayout();
      });
      videoStage.appendChild(tile);
    }

    const vid = tile.querySelector('video');
    if (stream && vid.srcObject !== stream) {
      vid.srcObject = stream;
    }

    updateTileUI(user.id, user);
    updateGridLayout();
  }

  function updateTileUI(id, state) {
    const tile = document.getElementById(`tile-${id}`);
    if (!tile) return;
    tile.classList.toggle('sharing', Boolean(state.screenSharing));
    tile.querySelector('.tile-avatar').classList.toggle('hidden', Boolean(state.videoEnabled || state.screenSharing));
    tile.querySelector('.hand-badge').classList.toggle('hidden', !state.handRaised);
    tile.querySelector('.mic-state').textContent = state.audioEnabled ? '🎤' : '🔇';
  }

  function updateGridLayout() {
    const tiles = Array.from(videoStage.querySelectorAll('.video-tile'));
    videoStage.dataset.count = String(tiles.length);
    videoStage.classList.toggle('spotlight', spotlightMode && !pinnedPeerId);
    tiles.forEach((tile) => {
      const id = tile.id.replace('tile-', '');
      const isPinned = pinnedPeerId === id;
      tile.classList.toggle('pinned', isPinned);
      const pinBtn = tile.querySelector('.tile-pin-btn');
      if (pinBtn) pinBtn.textContent = isPinned ? '📌 Unpin' : '📌 Pin';
    });
  }

  // Lightweight active speaker glow: 1 shared AudioContext + 200ms poll (5 Hz instead of 60fps RAF)
  function attachSpeakerDetector(id, stream) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
        sharedAudioCtx = new AudioCtx();
      }
      if (sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume().catch(() => {});
      }
      const src = sharedAudioCtx.createMediaStreamSource(stream);
      const analyser = sharedAudioCtx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);

      const intervalId = setInterval(() => {
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        const avg = sum / buf.length;
        const tile = document.getElementById(`tile-${id}`);
        if (tile) tile.classList.toggle('speaking', avg > 18);
      }, 200);

      return () => {
        clearInterval(intervalId);
        try { src.disconnect(); } catch (_) {}
      };
    } catch {
      return null;
    }
  }

  // ── MEETING CONTROLS ────────────────────────────────────────────
  function syncRoomControls() {
    micBtn.classList.toggle('off', !audioEnabled);
    micBtn.setAttribute('aria-pressed', String(audioEnabled));
    micBtn.querySelector('.dock-icon').textContent = audioEnabled ? '🎤' : '🔇';
    micBtn.querySelector('.dock-label').textContent = audioEnabled ? 'Mute' : 'Unmute';

    camBtn.classList.toggle('off', !videoEnabled);
    camBtn.setAttribute('aria-pressed', String(videoEnabled));
    camBtn.querySelector('.dock-label').textContent = videoEnabled ? 'Stop Video' : 'Start Video';

    screenBtn.classList.toggle('highlight', screenSharing);
    screenBtn.setAttribute('aria-pressed', String(screenSharing));
    screenBtn.querySelector('.dock-label').textContent = screenSharing ? 'Stop Share' : 'Share Screen';

    handBtn.classList.toggle('highlight', handRaised);
    handBtn.setAttribute('aria-pressed', String(handRaised));
  }

  function broadcastMediaState() {
    socket.emit('media-state', { audioEnabled, videoEnabled, screenSharing, handRaised });
    updateTileUI('local', { audioEnabled, videoEnabled, screenSharing, handRaised });
    refreshParticipantsUI();
  }

  micBtn.addEventListener('click', () => {
    audioEnabled = !audioEnabled;
    localStream?.getAudioTracks().forEach((t) => (t.enabled = audioEnabled));
    syncRoomControls();
    broadcastMediaState();
  });

  camBtn.addEventListener('click', () => {
    videoEnabled = !videoEnabled;
    localStream?.getVideoTracks().forEach((t) => (t.enabled = videoEnabled));
    syncRoomControls();
    broadcastMediaState();
  });

  screenBtn.addEventListener('click', async () => {
    if (!screenSharing) {
      try {
        screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        const screenTrack = screenStream.getVideoTracks()[0];
        screenTrack.onended = () => stopScreenShare();

        for (const { pc } of peers.values()) {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) await sender.replaceTrack(screenTrack);
        }

        const localVid = document.querySelector('#tile-local video');
        if (localVid) localVid.srcObject = screenStream;

        screenSharing = true;
        syncRoomControls();
        broadcastMediaState();
        applyAdaptiveVideoQuality();
        showToast('Screen sharing started');
      } catch (err) {
        if (err.name !== 'AbortError') showToast('Could not start screen share');
      }
    } else {
      await stopScreenShare();
    }
  });

  async function stopScreenShare() {
    if (!screenSharing) return;
    screenStream?.getTracks().forEach((t) => t.stop());
    screenStream = null;
    const camTrack = localStream?.getVideoTracks()[0] || null;

    for (const { pc } of peers.values()) {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && camTrack) await sender.replaceTrack(camTrack);
    }

    const localVid = document.querySelector('#tile-local video');
    if (localVid) localVid.srcObject = localStream;

    screenSharing = false;
    syncRoomControls();
    broadcastMediaState();
    applyAdaptiveVideoQuality();
    showToast('Screen sharing stopped');
  }

  handBtn.addEventListener('click', () => {
    handRaised = !handRaised;
    syncRoomControls();
    broadcastMediaState();
  });

  layoutToggleBtn.addEventListener('click', () => {
    spotlightMode = !spotlightMode;
    layoutToggleBtn.textContent = spotlightMode ? '⊞ Spotlight' : '⊞ Gallery';
    updateGridLayout();
  });

  // Reactions
  document.querySelectorAll('.emoji-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      socket.emit('reaction', { emoji: btn.dataset.emoji });
      document.getElementById('reaction-popover')?.hidePopover?.();
    });
  });

  socket.on('reaction', ({ senderName, emoji }) => {
    const el = document.createElement('div');
    el.className = 'floating-reaction';
    el.innerHTML = `<span>${emoji}</span><small>${escapeHtml(senderName)}</small>`;
    reactionsLayer.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  });

  // ── DRAWER (CHAT & PARTICIPANTS) ────────────────────────────────
  function openDrawer(tabName) {
    sideDrawer.classList.remove('hidden');
    document.querySelectorAll('.drawer-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tabName));
    document.querySelectorAll('.drawer-content').forEach((c) => c.classList.toggle('active', c.id === `tab-${tabName}`));
    if (tabName === 'chat') {
      unreadChat = 0;
      chatBadge.classList.add('hidden');
    }
  }

  document.getElementById('chat-btn').addEventListener('click', () => openDrawer('chat'));
  document.getElementById('participants-btn').addEventListener('click', () => openDrawer('people'));
  document.getElementById('close-drawer-btn').addEventListener('click', () => sideDrawer.classList.add('hidden'));
  document.querySelectorAll('.drawer-tab').forEach((tab) => {
    tab.addEventListener('click', () => openDrawer(tab.dataset.tab));
  });

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    socket.emit('chat-message', { text });
    chatInput.value = '';
  });

  socket.on('chat-message', ({ senderName, text, timestamp }) => {
    const timeStr = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const div = document.createElement('div');
    div.className = 'chat-msg';
    div.innerHTML = `<div class="chat-msg-head"><strong>${escapeHtml(senderName)}</strong><span>${timeStr}</span></div><div>${escapeHtml(text)}</div>`;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    const chatTabOpen = !sideDrawer.classList.contains('hidden') && document.getElementById('tab-chat').classList.contains('active');
    if (!chatTabOpen) {
      unreadChat += 1;
      chatBadge.textContent = String(unreadChat);
      chatBadge.classList.remove('hidden');
    }
  });

  function appendSystemChat(text) {
    const div = document.createElement('div');
    div.className = 'chat-msg system';
    div.textContent = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  // ── PARTICIPANTS & HOST CONTROLS ────────────────────────────────
  function refreshParticipantsUI() {
    const all = [
      { id: selfUser?.id || 'local', name: `${selfUser?.name || 'You'} (You)`, audioEnabled, videoEnabled, handRaised, isHost: selfUser?.isHost, isSelf: true },
      ...Array.from(peers.values()).map((p) => p.participant)
    ];

    participantCountEl.textContent = String(all.length);
    hostControlsBar.classList.toggle('hidden', !selfUser?.isHost);

    participantsList.innerHTML = '';
    all.forEach((p) => {
      const li = document.createElement('li');
      li.className = 'participant-row';
      const badges = `${p.isHost ? ' 👑' : ''}${p.handRaised ? ' ✋' : ''}`;
      li.innerHTML = `
        <span>${escapeHtml(p.name)}${badges}</span>
        <div class="participant-actions">
          <span>${p.audioEnabled ? '🎤' : '🔇'}</span>
          <span>${p.videoEnabled ? '📹' : '🚫'}</span>
        </div>
      `;

      if (selfUser?.isHost && !p.isSelf) {
        const actions = li.querySelector('.participant-actions');
        const muteBtn = document.createElement('button');
        muteBtn.type = 'button';
        muteBtn.className = 'mini-btn';
        muteBtn.textContent = 'Mute';
        muteBtn.onclick = () => socket.emit('host-mute-peer', { targetId: p.id });

        const kickBtn = document.createElement('button');
        kickBtn.type = 'button';
        kickBtn.className = 'mini-btn danger';
        kickBtn.textContent = 'Remove';
        kickBtn.onclick = () => socket.emit('host-kick-peer', { targetId: p.id });

        actions.append(muteBtn, kickBtn);
      }

      participantsList.appendChild(li);
    });
  }

  toggleLockBtn.addEventListener('click', () => {
    socket.emit('host-toggle-lock', { locked: !isRoomLocked });
  });

  function updateLockUI() {
    lockBadge.classList.toggle('hidden', !isRoomLocked);
    toggleLockBtn.textContent = isRoomLocked ? '🔓 Unlock Meeting' : '🔒 Lock Meeting';
  }

  socket.on('room-lock-changed', ({ locked }) => {
    isRoomLocked = locked;
    updateLockUI();
    showToast(locked ? 'Meeting locked by host' : 'Meeting unlocked');
  });

  socket.on('host-changed', ({ newHostId, newHostName }) => {
    if (selfUser && newHostId === selfUser.id) {
      selfUser.isHost = true;
      showToast('You are now the meeting host');
    } else {
      const p = peers.get(newHostId)?.participant;
      if (p) p.isHost = true;
      showToast(`${newHostName} is now the host`);
    }
    refreshParticipantsUI();
  });

  socket.on('force-mute', () => {
    if (audioEnabled) {
      audioEnabled = false;
      localStream?.getAudioTracks().forEach((t) => (t.enabled = false));
      syncRoomControls();
      broadcastMediaState();
      showToast('Host muted your microphone');
    }
  });

  socket.on('kicked-from-room', () => {
    showToast('You were removed from the meeting by the host');
    leaveMeeting();
  });

  // ── INVITE & LEAVE ──────────────────────────────────────────────
  function copyInviteLink() {
    const shareUrl = `${window.location.origin}/?room=${encodeURIComponent(roomId)}`;
    navigator.clipboard?.writeText(shareUrl).then(() => showToast('Invite link copied!'));
  }

  document.getElementById('copy-invite-btn').addEventListener('click', copyInviteLink);
  document.getElementById('dialog-copy-btn').addEventListener('click', copyInviteLink);

  function leaveMeeting() {
    socket.emit('leave-room');
    clearInterval(timerInterval);
    if (screenSharing) stopScreenShare();

    for (const peerObj of peers.values()) {
      peerObj.analyserStop?.();
      peerObj.pc.close();
    }
    peers.clear();

    videoStage.innerHTML = '';
    chatMessages.innerHTML = '';
    roomScreen.classList.remove('active');
    lobbyScreen.classList.add('active');
    pinnedPeerId = null;
    roomId = null;
  }

  leaveBtn.addEventListener('click', leaveMeeting);

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
})();
