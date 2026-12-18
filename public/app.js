/* SvaraWave — WebRTC Mesh Video Conferencing Client */
(() => {
  const socket = io();

  const ICONS = {
    mic: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>',
    micOff: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="2" x2="22" y1="2" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" x2="12" y1="19" y2="22"/></svg>',
    cam: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/></svg>',
    camOff: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.66 6H14a2 2 0 0 1 2 2v2.5l5.248-3.062A.5.5 0 0 1 22 7.87v8.196"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2"/><path d="m2 2 20 20"/></svg>',
    signal: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20h.01"/><path d="M7 20v-4"/><path d="M12 20v-8"/><path d="M17 20V8"/><path d="M22 4v16"/></svg>',
    pin: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" x2="12" y1="17" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>',
    hand: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v0"/><path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>',
    grid: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>',
    spotlight: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/></svg>',
    lock: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    unlock: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>'
  };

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
  const recordBtn = document.getElementById('record-btn');
  const transcribeBtn = document.getElementById('transcribe-btn');
  const captionsBar = document.getElementById('captions-bar');
  const userEmailInput = document.getElementById('user-email');
  const summaryDialog = document.getElementById('summary-dialog');
  const summaryMetaText = document.getElementById('summary-meta-text');
  const summaryTranscriptPreview = document.getElementById('summary-transcript-preview');
  const downloadRecordingBtn = document.getElementById('download-recording-btn');
  const downloadTranscriptBtn = document.getElementById('download-transcript-btn');
  const aiTranscribeBtn = document.getElementById('ai-transcribe-btn');
  const summaryEmailForm = document.getElementById('summary-email-form');
  const summaryEmailInput = document.getElementById('summary-email-input');
  const summaryStatusMsg = document.getElementById('summary-status-msg');
  const leaveBtn = document.getElementById('leave-btn');
  const layoutToggleBtn = document.getElementById('layout-toggle-btn');
  const dataSaverBtn = document.getElementById('data-saver-btn');

  // App State
  let localStream = null;
  let previewReadyPromise = null;
  let screenStream = null;
  let iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
  let iceReadyPromise = null;
  let roomId = null;
  let selfUser = null;
  let userEmail = '';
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

  // Phase 3: Recording & Transcription state
  let isRecording = false;
  let mediaRecorder = null;
  let recordedChunks = [];
  let recordedBlob = null;
  let recordAudioCtx = null;
  let isTranscribing = false;
  let speechRecognition = null;
  let transcriptLog = []; // { speaker, text, time }
  let lastCallMeta = { roomId: '', duration: '00:00', participantName: '' };

  // Shared AudioContext for lightweight speaker detection (avoids N contexts + 60fps RAF)
  let sharedAudioCtx = null;

  // peerId -> { pc, participant, stream, pendingCandidates, analyserStop }
  const peers = new Map();

  // Polyfill-free light-dismiss fallback for <dialog closedby="any">
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dlg) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dlg of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dlg.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dlg); });
      dlg.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dlg)) dlg.close(); });
    }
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
    const run = async () => {
      try {
        if (localStream) {
          localStream.getTracks().forEach((t) => t.stop());
        }
        const videoPreset = {
          width: { ideal: 640, max: 960 },
          height: { ideal: 360, max: 540 },
          frameRate: { ideal: 24, max: 24 }
        };
        const audioConstraint = micSelect.value
          ? { deviceId: { exact: micSelect.value }, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          : { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
        const videoConstraint = camSelect.value ? { deviceId: { exact: camSelect.value }, ...videoPreset } : videoPreset;

        try {
          localStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint, video: videoConstraint });
        } catch (bothErr) {
          // Fallback if camera or mic alone is busy/unavailable (e.g. another tab/app holds camera)
          console.warn('Audio+video getUserMedia failed, trying audio-only/video-only fallback:', bothErr);
          try {
            localStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint, video: false });
            videoEnabled = false;
          } catch (_) {
            localStream = await navigator.mediaDevices.getUserMedia({ audio: false, video: videoConstraint });
            audioEnabled = false;
          }
        }

        localStream.getAudioTracks().forEach((t) => (t.enabled = audioEnabled));
        localStream.getVideoTracks().forEach((t) => (t.enabled = videoEnabled));
        previewVideo.srcObject = localStream;
        syncLobbyButtons();
        await loadDevices();
        await syncLocalTracksToPeers();
      } catch (err) {
        lobbyError.textContent = 'Camera/microphone permission needed to join with video. You can still join muted.';
        console.warn('Media preview error:', err);
      }
    };
    previewReadyPromise = run();
    return previewReadyPromise;
  }

  async function syncLocalTracksToPeers() {
    if (!localStream || peers.size === 0) return;
    const audioTrack = localStream.getAudioTracks()[0] || null;
    const activeVideoTrack = (screenSharing && screenStream?.getVideoTracks()[0])
      ? screenStream.getVideoTracks()[0]
      : (localStream.getVideoTracks()[0] || null);

    for (const [peerId, { pc }] of peers.entries()) {
      let needsRenegotiate = false;
      for (const t of pc.getTransceivers()) {
        const kind = t.receiver?.track?.kind || t.sender?.track?.kind;
        if (kind === 'audio' && audioTrack && t.sender.track !== audioTrack) {
          await t.sender.replaceTrack(audioTrack).catch(() => {});
          t.sender.setStreams?.(localStream);
          if (t.direction === 'recvonly' || t.direction === 'inactive') {
            t.direction = 'sendrecv';
            needsRenegotiate = true;
          }
        } else if (kind === 'video' && activeVideoTrack && t.sender.track !== activeVideoTrack) {
          await t.sender.replaceTrack(activeVideoTrack).catch(() => {});
          t.sender.setStreams?.(screenSharing && screenStream ? screenStream : localStream);
          if (t.direction === 'recvonly' || t.direction === 'inactive') {
            t.direction = 'sendrecv';
            needsRenegotiate = true;
          }
        }
      }
      if (needsRenegotiate && pc.signalingState === 'stable') {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('webrtc-offer', { to: peerId, sdp: pc.localDescription });
        } catch (err) {
          console.warn('Renegotiation error:', err);
        }
      }
    }
  }

  micSelect.addEventListener('change', initPreviewMedia);
  camSelect.addEventListener('change', initPreviewMedia);

  function syncLobbyButtons() {
    lobbyMicBtn.classList.toggle('off', !audioEnabled);
    lobbyMicBtn.setAttribute('aria-pressed', String(audioEnabled));
    lobbyMicBtn.querySelector('.icon').innerHTML = audioEnabled ? ICONS.mic : ICONS.micOff;
    lobbyMicBtn.querySelector('.label').textContent = audioEnabled ? 'Mic On' : 'Mic Off';

    lobbyCamBtn.classList.toggle('off', !videoEnabled);
    lobbyCamBtn.setAttribute('aria-pressed', String(videoEnabled));
    lobbyCamBtn.querySelector('.icon').innerHTML = videoEnabled ? ICONS.cam : ICONS.camOff;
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

  // Fetch ICE servers early and expose promise so join waits for TURN credentials
  function ensureIceServersLoaded() {
    if (!iceReadyPromise) {
      iceReadyPromise = fetch('/api/ice-servers')
        .then((r) => r.json())
        .then((d) => { if (Array.isArray(d.iceServers)) iceServers = d.iceServers; })
        .catch(() => {});
    }
    return iceReadyPromise;
  }
  ensureIceServersLoaded();

  initPreviewMedia();

  // ── JOIN MEETING ────────────────────────────────────────────────
  joinForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    lobbyError.textContent = '';

    const name = displayNameInput.value.trim();
    const code = roomCodeInput.value.trim();
    const passcode = roomPasscodeInput.value.trim();
    userEmail = userEmailInput ? userEmailInput.value.trim() : '';
    if (!name || !code) {
      lobbyError.textContent = 'Please enter your name and a meeting code.';
      return;
    }

    await ensureIceServersLoaded();
    if (previewReadyPromise) {
      await previewReadyPromise;
    }

    socket.emit('join-room', {
      roomId: code,
      name,
      passcode,
      email: userEmail,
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
    transcriptLog = [];
    recordedBlob = null;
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
      dataSaverBtn.innerHTML = `${ICONS.signal}<span>${dataSaverMode ? 'Data Saver' : profile.label}</span>`;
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
  function playRemoteVideoSafely(vid) {
    if (!vid || !vid.srcObject) return;
    vid.play().catch((err) => {
      if (err?.name === 'NotAllowedError') {
        // Autoplay with unmuted audio was blocked; play muted so video renders immediately, then unmute on tap
        vid.muted = true;
        vid.dataset.autoplayMuted = '1';
        vid.play().catch(() => {});
        showToast('Tap anywhere to unmute meeting audio');
      }
    });
  }

  function createPeerConnection(participant, isInitiator, forceRelay = false) {
    if (!forceRelay && peers.has(participant.id)) return peers.get(participant.id);

    let existingTileStream = null;
    if (forceRelay && peers.has(participant.id)) {
      const old = peers.get(participant.id);
      clearTimeout(old.relayTimer);
      old.analyserStop?.();
      old.pc.close();
      peers.delete(participant.id);
      existingTileStream = null;
    }

    const pc = new RTCPeerConnection({
      iceServers,
      iceTransportPolicy: forceRelay ? 'relay' : 'all',
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
      iceCandidatePoolSize: 4
    });
    const remoteStream = existingTileStream || new MediaStream();
    const peerObj = {
      pc,
      participant,
      stream: remoteStream,
      pendingCandidates: [],
      analyserStop: null,
      relayTimer: null,
      forceRelay,
      iceRestartAttempted: false
    };
    peers.set(participant.id, peerObj);

    // Attach local tracks or sendrecv transceivers so audio, video, and screen share ALWAYS negotiate
    const audioTrack = localStream?.getAudioTracks()[0] || null;
    const activeVideoTrack = (screenSharing && screenStream?.getVideoTracks()[0])
      ? screenStream.getVideoTracks()[0]
      : (localStream?.getVideoTracks()[0] || null);

    if (isInitiator) {
      if (audioTrack) {
        pc.addTrack(audioTrack, localStream);
      } else {
        pc.addTransceiver('audio', { direction: 'sendrecv' });
      }

      if (activeVideoTrack) {
        pc.addTrack(activeVideoTrack, screenSharing && screenStream ? screenStream : localStream);
      } else {
        // Keep sendrecv transceiver so screen sharing / late camera works even if user has no camera initially
        pc.addTransceiver('video', { direction: 'sendrecv' });
      }
    }
    // Note: Responder (!isInitiator) binds tracks to the offered transceivers inside `webrtc-offer`
    // after `setRemoteDescription` to prevent duplicate/mismatched transceivers.

    pc.ontrack = (event) => {
      const track = event.track;
      let added = false;
      if (track && !remoteStream.getTracks().some((rt) => rt.id === track.id)) {
        remoteStream.addTrack(track);
        added = true;
      }
      if (event.streams?.[0]) {
        event.streams[0].getTracks().forEach((t) => {
          if (!remoteStream.getTracks().some((rt) => rt.id === t.id)) {
            remoteStream.addTrack(t);
            added = true;
          }
        });
      }

      const vid = document.querySelector(`#tile-${CSS.escape(participant.id)} video`);
      if (vid) {
        if (vid.srcObject !== remoteStream || added) {
          // Re-attach srcObject when tracks are added so Safari/Chrome always render newly arrived tracks
          vid.srcObject = remoteStream;
        }
        playRemoteVideoSafely(vid);
      }

      if (track?.kind === 'video') {
        const refreshAvatar = () => updateTileUI(participant.id, peerObj.participant);
        track.onunmute = refreshAvatar;
        track.onended = refreshAvatar;
        if (!track.muted) refreshAvatar();
      }

      if (!peerObj.analyserStop && remoteStream.getAudioTracks().length > 0) {
        peerObj.analyserStop = attachSpeakerDetector(participant.id, remoteStream);
      }
    };

    pc.oniceconnectionstatechange = () => {
      const st = pc.iceConnectionState;
      const tile = document.getElementById(`tile-${participant.id}`);
      const connEl = tile?.querySelector('.conn-badge');
      if (st === 'connected' || st === 'completed') {
        clearTimeout(peerObj.relayTimer);
        updateTileUI(participant.id, peerObj.participant);
      }
      if (connEl) {
        if (st === 'connected' || st === 'completed') {
          connEl.textContent = '';
          connEl.classList.add('hidden');
        } else if (st === 'failed') {
          connEl.textContent = 'Connection failed (retrying...)';
          connEl.classList.remove('hidden');
        } else if (st === 'checking' || st === 'new') {
          connEl.textContent = forceRelay ? 'Connecting via Relay...' : 'Connecting...';
          connEl.classList.remove('hidden');
        }
      }
      if (st === 'failed' && isInitiator) {
        clearTimeout(peerObj.relayTimer);
        if (!peerObj.iceRestartAttempted && pc.restartIce) {
          peerObj.iceRestartAttempted = true;
          pc.restartIce();
          pc.createOffer({ iceRestart: true })
            .then((offer) => pc.setLocalDescription(offer))
            .then(() => socket.emit('webrtc-offer', { to: participant.id, sdp: pc.localDescription }))
            .catch(() => {});
        } else if (!forceRelay) {
          // Last resort: recreate both sides' RTCPeerConnections with TURN relay only
          createPeerConnection(participant, true, true);
        }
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
          socket.emit('webrtc-offer', { to: participant.id, sdp: pc.localDescription, reset: forceRelay });
        })
        .catch((err) => console.error('Offer error:', err));
    }

    // Re-scale bitrate for current participant count
    setTimeout(() => applyAdaptiveVideoQuality(), 400);

    return peerObj;
  }

  socket.on('peer-joined', ({ participant }) => {
    const existing = peers.get(participant.id);
    if (existing) {
      existing.participant = participant;
      renderVideoTile({ ...participant, isLocal: false }, existing.stream);
    } else {
      createPeerConnection(participant, false);
    }
    applyAdaptiveVideoQuality();
    refreshParticipantsUI();
    appendSystemChat(`${participant.name} joined the meeting.`);
  });

  socket.on('webrtc-offer', async ({ from, sdp, reset }) => {
    try {
      if (reset && peers.has(from)) {
        const old = peers.get(from);
        const savedParticipant = old.participant;
        clearTimeout(old.relayTimer);
        old.analyserStop?.();
        old.pc.close();
        peers.delete(from);
        createPeerConnection(savedParticipant, false);
      }

      let peerObj = peers.get(from);
      if (!peerObj) {
        peerObj = createPeerConnection({ id: from, name: 'Participant', audioEnabled: true, videoEnabled: true }, false);
      }
      const { pc } = peerObj;
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));

      // Ensure responder's audio/video tracks are bound to the negotiated transceivers
      const audioTrack = localStream?.getAudioTracks()[0] || null;
      const activeVideoTrack = (screenSharing && screenStream?.getVideoTracks()[0])
        ? screenStream.getVideoTracks()[0]
        : (localStream?.getVideoTracks()[0] || null);

      for (const t of pc.getTransceivers()) {
        const kind = t.receiver?.track?.kind;
        if (kind === 'audio' && audioTrack && !t.sender.track) {
          await t.sender.replaceTrack(audioTrack).catch(() => {});
          t.sender.setStreams?.(localStream);
          t.direction = 'sendrecv';
        } else if (kind === 'video' && activeVideoTrack && !t.sender.track) {
          await t.sender.replaceTrack(activeVideoTrack).catch(() => {});
          t.sender.setStreams?.(screenSharing && screenStream ? screenStream : localStream);
          t.direction = 'sendrecv';
        }
      }

      while (peerObj.pendingCandidates.length) {
        await pc.addIceCandidate(new RTCIceCandidate(peerObj.pendingCandidates.shift())).catch(() => {});
      }
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('webrtc-answer', { to: from, sdp: pc.localDescription });
    } catch (err) {
      console.error('webrtc-offer handling error:', err);
    }
  });

  // Unlock remote media playback / unmute autoplay-muted video on first user interaction
  document.addEventListener('pointerdown', () => {
    document.querySelectorAll('.video-tile:not(.local) video').forEach((v) => {
      if (v.dataset.autoplayMuted === '1') {
        v.muted = false;
        delete v.dataset.autoplayMuted;
      }
      if (v.paused && v.srcObject) v.play().catch(() => {});
    });
  }, { passive: true });

  socket.on('webrtc-answer', async ({ from, sdp }) => {
    try {
      const peerObj = peers.get(from);
      if (!peerObj) return;
      await peerObj.pc.setRemoteDescription(new RTCSessionDescription(sdp));
      while (peerObj.pendingCandidates.length) {
        await peerObj.pc.addIceCandidate(new RTCIceCandidate(peerObj.pendingCandidates.shift())).catch(() => {});
      }
    } catch (err) {
      console.error('webrtc-answer handling error:', err);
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
          ${user.isLocal ? '' : '<small class="conn-badge" style="color:#94a3b8;font-size:0.75rem;">Connecting...</small>'}
        </div>
        <div class="hand-badge hidden">${ICONS.hand} Hand Raised</div>
        <div class="tile-overlay-bar">
          <span class="tile-name-pill">
            <span class="mic-state">${ICONS.mic}</span>
            <span class="name-text">${escapeHtml(user.name)}</span>
          </span>
          <button type="button" class="tile-pin-btn" title="Pin / Unpin">${ICONS.pin}<span>Pin</span></button>
        </div>
      `;
      tile.querySelector('.tile-pin-btn').addEventListener('click', () => {
        pinnedPeerId = pinnedPeerId === user.id ? null : user.id;
        updateGridLayout();
      });
      const vidEl = tile.querySelector('video');
      if (!user.isLocal && vidEl) {
        const onFrameReady = () => {
          const current = peers.get(user.id)?.participant || user;
          updateTileUI(user.id, current);
        };
        vidEl.addEventListener('loadeddata', onFrameReady);
        vidEl.addEventListener('playing', onFrameReady);
      }
      videoStage.appendChild(tile);
    } else {
      const nameEl = tile.querySelector('.name-text');
      const avatarNameEl = tile.querySelector('.tile-avatar > span');
      const avatarCircleEl = tile.querySelector('.avatar-circle');
      if (nameEl) nameEl.textContent = user.name;
      if (avatarNameEl) avatarNameEl.textContent = user.name;
      if (avatarCircleEl) avatarCircleEl.textContent = (user.name || '?')[0].toUpperCase();
    }

    const vid = tile.querySelector('video');
    if (stream && stream.getTracks().length > 0 && vid.srcObject !== stream) {
      vid.srcObject = stream;
    }

    updateTileUI(user.id, user);
    updateGridLayout();
  }

  function updateTileUI(id, state) {
    const tile = document.getElementById(`tile-${id}`);
    if (!tile) return;
    tile.classList.toggle('sharing', Boolean(state.screenSharing));
    const wantsVideo = Boolean(state.videoEnabled || state.screenSharing);
    let hasLiveVideo = wantsVideo;
    if (id !== 'local' && wantsVideo) {
      const vid = tile.querySelector('video');
      const tracks = vid?.srcObject?.getVideoTracks?.() || [];
      hasLiveVideo = (vid && vid.readyState >= 2) || tracks.some((t) => t.readyState === 'live' && !t.muted);
    }
    tile.querySelector('.tile-avatar').classList.toggle('hidden', hasLiveVideo);
    tile.querySelector('.hand-badge').classList.toggle('hidden', !state.handRaised);
    tile.querySelector('.mic-state').innerHTML = state.audioEnabled ? ICONS.mic : ICONS.micOff;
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
      if (pinBtn) pinBtn.innerHTML = `${ICONS.pin}<span>${isPinned ? 'Unpin' : 'Pin'}</span>`;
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
    micBtn.querySelector('.dock-icon').innerHTML = audioEnabled ? ICONS.mic : ICONS.micOff;
    micBtn.querySelector('.dock-label').textContent = audioEnabled ? 'Mute' : 'Unmute';

    camBtn.classList.toggle('off', !videoEnabled);
    camBtn.setAttribute('aria-pressed', String(videoEnabled));
    camBtn.querySelector('.dock-icon').innerHTML = videoEnabled ? ICONS.cam : ICONS.camOff;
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

  function getVideoSender(pc) {
    const byTrack = pc.getSenders().find((s) => s.track?.kind === 'video');
    if (byTrack) return byTrack;
    const byTransceiver = pc.getTransceivers().find((t) => t.receiver?.track?.kind === 'video');
    return byTransceiver?.sender || null;
  }

  screenBtn.addEventListener('click', async () => {
    if (!screenSharing) {
      try {
        screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        const screenTrack = screenStream.getVideoTracks()[0];
        screenTrack.onended = () => stopScreenShare();

        for (const [peerId, { pc }] of peers.entries()) {
          const sender = getVideoSender(pc);
          if (sender) {
            await sender.replaceTrack(screenTrack);
          } else {
            pc.addTrack(screenTrack, screenStream);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            socket.emit('webrtc-offer', { to: peerId, sdp: pc.localDescription });
          }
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
      const sender = getVideoSender(pc);
      if (sender) await sender.replaceTrack(camTrack);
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
    layoutToggleBtn.innerHTML = spotlightMode ? `${ICONS.spotlight}<span>Spotlight</span>` : `${ICONS.grid}<span>Gallery</span>`;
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
      const hostTag = p.isHost ? '<span class="host-pill">Host</span>' : '';
      const handTag = p.handRaised ? `<span title="Hand Raised">${ICONS.hand}</span>` : '';
      li.innerHTML = `
        <span style="display:inline-flex;align-items:center;gap:6px;">${escapeHtml(p.name)}${hostTag}${handTag}</span>
        <div class="participant-actions">
          <span>${p.audioEnabled ? ICONS.mic : ICONS.micOff}</span>
          <span>${p.videoEnabled ? ICONS.cam : ICONS.camOff}</span>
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
    toggleLockBtn.innerHTML = isRoomLocked ? `${ICONS.unlock}<span>Unlock Meeting</span>` : `${ICONS.lock}<span>Lock Meeting</span>`;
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

  socket.on('expiry-warning', ({ message }) => {
    if (message) showToast(message);
  });

  socket.on('room-expired', ({ message }) => {
    showToast(message || 'This room has expired after 10 days.');
    leaveMeeting();
  });

  // ── PHASE 3: CALL RECORDING & LIVE TRANSCRIPTION ────────────────
  function startCallRecording() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      recordAudioCtx = new AudioCtx();
      const dest = recordAudioCtx.createMediaStreamDestination();

      if (localStream && localStream.getAudioTracks().length > 0) {
        recordAudioCtx.createMediaStreamSource(new MediaStream([localStream.getAudioTracks()[0]])).connect(dest);
      }
      for (const peerObj of peers.values()) {
        const remoteAudio = peerObj.stream?.getAudioTracks()[0];
        if (remoteAudio) {
          recordAudioCtx.createMediaStreamSource(new MediaStream([remoteAudio])).connect(dest);
        }
      }

      const mixedTracks = [...dest.stream.getAudioTracks()];
      const activeVideo = (screenSharing && screenStream?.getVideoTracks()[0])
        ? screenStream.getVideoTracks()[0]
        : localStream?.getVideoTracks()[0];
      if (activeVideo) mixedTracks.push(activeVideo);

      const combinedStream = new MediaStream(mixedTracks);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : (MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : '');

      recordedChunks = [];
      recordedBlob = null;
      mediaRecorder = mimeType ? new MediaRecorder(combinedStream, { mimeType }) : new MediaRecorder(combinedStream);
      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recordedChunks.push(e.data);
      };
      mediaRecorder.onstop = () => {
        if (recordedChunks.length > 0) {
          recordedBlob = new Blob(recordedChunks, { type: mediaRecorder.mimeType || 'video/webm' });
        }
        recordAudioCtx?.close().catch(() => {});
        recordAudioCtx = null;
      };
      mediaRecorder.start(1000);
      isRecording = true;
      recordBtn?.classList.add('recording');
      recordBtn?.setAttribute('aria-pressed', 'true');
      if (recordBtn) recordBtn.querySelector('.dock-label').textContent = 'Stop Rec';
      showToast('Call recording started');
    } catch (err) {
      console.error('Recording error:', err);
      showToast('Could not start recording');
    }
  }

  function stopCallRecording() {
    return new Promise((resolve) => {
      if (!isRecording || !mediaRecorder) return resolve();
      const mr = mediaRecorder;
      const prevOnStop = mr.onstop;
      mr.onstop = (ev) => {
        prevOnStop?.(ev);
        resolve();
      };
      if (mr.state !== 'inactive') mr.stop();
      else resolve();
      isRecording = false;
      recordBtn?.classList.remove('recording');
      recordBtn?.setAttribute('aria-pressed', 'false');
      if (recordBtn) recordBtn.querySelector('.dock-label').textContent = 'Record';
    });
  }

  recordBtn?.addEventListener('click', async () => {
    if (!isRecording) {
      startCallRecording();
    } else {
      await stopCallRecording();
      showToast('Recording saved — ready to download or email after call');
    }
  });

  function startTranscription() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Live captions require Chrome, Edge, or Safari');
      return;
    }
    speechRecognition = new SpeechRec();
    speechRecognition.continuous = true;
    speechRecognition.interimResults = true;
    speechRecognition.lang = 'en-US';

    speechRecognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript?.trim();
        if (!text) continue;
        if (res.isFinal) {
          const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          socket.emit('transcript-line', { text, time });
          captionsBar.textContent = `${selfUser?.name || 'You'}: ${text}`;
          captionsBar.classList.remove('hidden');
        } else {
          interim = text;
        }
      }
      if (interim) {
        captionsBar.textContent = `${selfUser?.name || 'You'}: ${interim}`;
        captionsBar.classList.remove('hidden');
      }
    };

    speechRecognition.onend = () => {
      if (isTranscribing) {
        try { speechRecognition.start(); } catch (_) {}
      }
    };

    speechRecognition.start();
    isTranscribing = true;
    transcribeBtn?.classList.add('highlight');
    transcribeBtn?.setAttribute('aria-pressed', 'true');
    showToast('Live transcription started');
  }

  function stopTranscription() {
    isTranscribing = false;
    try { speechRecognition?.stop(); } catch (_) {}
    speechRecognition = null;
    captionsBar?.classList.add('hidden');
    transcribeBtn?.classList.remove('highlight');
    transcribeBtn?.setAttribute('aria-pressed', 'false');
  }

  transcribeBtn?.addEventListener('click', () => {
    if (!isTranscribing) startTranscription();
    else stopTranscription();
  });

  socket.on('transcript-line', ({ speaker, text, time }) => {
    transcriptLog.push({ speaker, text, time });
    captionsBar.textContent = `${speaker}: ${text}`;
    captionsBar.classList.remove('hidden');
    clearTimeout(captionsBar._hideT);
    captionsBar._hideT = setTimeout(() => {
      if (!isTranscribing) captionsBar.classList.add('hidden');
    }, 4500);
  });

  function blobToBase64(blob) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  }

  function renderSummaryTranscript() {
    summaryTranscriptPreview.innerHTML = transcriptLog.length
      ? transcriptLog.map((l) => `<div><strong>${escapeHtml(l.speaker)}</strong> <small>(${escapeHtml(l.time)})</small>: ${escapeHtml(l.text)}</div>`).join('')
      : '<em>No transcript yet. Click "AI Transcribe Recording" or enable "Captions" during your next call.</em>';
    downloadTranscriptBtn.classList.toggle('hidden', transcriptLog.length === 0);
  }

  async function runAITranscription() {
    if (!recordedBlob) return;
    if (recordedBlob.size > 18 * 1024 * 1024) {
      summaryStatusMsg.textContent = 'Recording exceeds 18 MB upload limit for AI transcription.';
      return;
    }
    aiTranscribeBtn.disabled = true;
    aiTranscribeBtn.textContent = 'Transcribing audio...';
    try {
      const recordingBase64 = await blobToBase64(recordedBlob);
      const resp = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recordingBase64,
          recordingMime: recordedBlob.type || 'video/webm',
          roomId: lastCallMeta.roomId
        })
      });
      const data = await resp.json();
      if (data.ok && Array.isArray(data.transcript)) {
        transcriptLog = data.transcript;
        renderSummaryTranscript();
        summaryStatusMsg.textContent = `AI transcribed ${transcriptLog.length} segment(s).`;
      } else {
        summaryStatusMsg.textContent = data.error || 'AI transcription unavailable.';
      }
    } catch (err) {
      summaryStatusMsg.textContent = `Transcription error: ${err.message}`;
    } finally {
      aiTranscribeBtn.disabled = false;
      aiTranscribeBtn.textContent = 'AI Transcribe Recording';
    }
  }

  aiTranscribeBtn?.addEventListener('click', runAITranscription);

  function openSummaryDialog() {
    if (!summaryDialog) return;
    summaryMetaText.textContent = `Room "${lastCallMeta.roomId}" • Duration ${lastCallMeta.duration}`;
    renderSummaryTranscript();

    aiTranscribeBtn.classList.toggle('hidden', !recordedBlob);
    downloadRecordingBtn.classList.toggle('hidden', !recordedBlob);
    summaryEmailInput.value = userEmail || '';
    summaryStatusMsg.textContent = '';
    summaryDialog.showModal();

    if (recordedBlob && transcriptLog.length === 0) {
      runAITranscription();
    }
  }

  downloadRecordingBtn?.addEventListener('click', () => {
    if (!recordedBlob) return;
    const url = URL.createObjectURL(recordedBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SvaraWave-${lastCallMeta.roomId || 'call'}.webm`;
    a.click();
    URL.revokeObjectURL(url);
  });

  downloadTranscriptBtn?.addEventListener('click', () => {
    if (!transcriptLog.length) return;
    const txt = transcriptLog.map((l) => `[${l.time}] ${l.speaker}: ${l.text}`).join('\n');
    const blob = new Blob([txt], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SvaraWave-${lastCallMeta.roomId || 'call'}-transcript.txt`;
    a.click();
    URL.revokeObjectURL(url);
  });

  summaryEmailForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = summaryEmailInput.value.trim();
    if (!email) return;
    const sendBtn = document.getElementById('send-summary-btn');
    if (sendBtn) sendBtn.disabled = true;
    summaryStatusMsg.textContent = 'Sending email...';

    let recordingBase64 = null;
    if (recordedBlob && recordedBlob.size <= 18 * 1024 * 1024) {
      recordingBase64 = await blobToBase64(recordedBlob);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 18000);

    try {
      const resp = await fetch('/api/send-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          email,
          roomId: lastCallMeta.roomId,
          participantName: lastCallMeta.participantName,
          duration: lastCallMeta.duration,
          transcript: transcriptLog,
          recordingBase64,
          recordingMime: recordedBlob?.type || 'video/webm'
        })
      });
      const data = await resp.json();
      summaryStatusMsg.textContent = data.ok ? `✅ ${data.message}` : `⚠️ ${data.error}`;
    } catch (err) {
      summaryStatusMsg.textContent = err.name === 'AbortError'
        ? '⚠️ Request timed out. On Render Free Tier, set RESEND_API_KEY (SMTP ports 465/587 are blocked).'
        : `⚠️ Failed to reach server: ${err.message}`;
    } finally {
      clearTimeout(timeoutId);
      if (sendBtn) sendBtn.disabled = false;
    }
  });

  // ── INVITE & LEAVE ──────────────────────────────────────────────
  function copyInviteLink() {
    const shareUrl = `${window.location.origin}/?room=${encodeURIComponent(roomId)}`;
    navigator.clipboard?.writeText(shareUrl).then(() => showToast('Invite link copied!'));
  }

  document.getElementById('copy-invite-btn').addEventListener('click', copyInviteLink);
  document.getElementById('dialog-copy-btn').addEventListener('click', copyInviteLink);

  async function leaveMeeting() {
    lastCallMeta = {
      roomId: roomId || '',
      duration: meetingTimer.textContent || '00:00',
      participantName: selfUser?.name || 'Participant'
    };

    if (isRecording) await stopCallRecording();
    if (isTranscribing) stopTranscription();

    socket.emit('leave-room');
    clearInterval(timerInterval);
    if (screenSharing) stopScreenShare();

    for (const peerObj of peers.values()) {
      clearTimeout(peerObj.relayTimer);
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

    if (recordedBlob || transcriptLog.length > 0 || userEmail) {
      openSummaryDialog();
    }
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
