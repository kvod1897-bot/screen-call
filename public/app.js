
'use strict';

const $ = (id) => document.getElementById(id);
const remoteVideo = $('remote');
const remoteAudio = $('remote-audio');
const localVideo = $('local');
const statusEl = $('status');
const statsEl = $('stats');
const placeholder = $('placeholder');
const placeholderText = $('placeholder-text');
const shareBtn = $('share-btn');
const micBtn = $('mic-btn');
const hangupBtn = $('hangup-btn');
const muteBtn = $('mute-btn');
const volumeEl = $('volume');
const motionChk = $('motion');
const sysChk = $('sys-audio');
const friendsEl = $('friends');
const chatPanel = $('chat-panel');
const chatTitle = $('chat-title');
const chatMessagesEl = $('chat-messages');
const chatForm = $('chat-form');
const chatInput = $('chat-input');
const chatCloseBtn = $('chat-close');
const chatNotificationsBtn = $('chat-notifications-btn');
const callStateEl = $('call-state');
const overlay = $('overlay');
const loginError = $('login-error');
const nickInput = $('nick-input');
const emailInput = $('email-input');
const passwordInput = $('password-input');
const authHint = $('auth-hint');
const authResend = $('auth-resend');
const authConfirmed = $('auth-confirmed');
let authMode = 'login';
const incomingBox = $('incoming');
const incomingTitle = $('incoming-title');
const acceptBtn = $('accept-btn');
const declineBtn = $('decline-btn');
const meName = $('me-name');
const meInput = $('me-input');

/* ================= ICE / TURN ================= */

let ICE_SERVERS = [
  {
    urls: [
      'stun:stun.l.google.com:19302',
      'stun:stun1.l.google.com:19302',
    ],
  },
];

async function loadIceConfig() {
  try {
    const response = await fetch('/ice-config', {
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const config = await response.json();

    if (!Array.isArray(config.iceServers) || !config.iceServers.length) {
      throw new Error('Список ICE-серверов пустой');
    }

    ICE_SERVERS = config.iceServers;

    const hasTurn = ICE_SERVERS.some((server) => {
      const urls = Array.isArray(server.urls)
        ? server.urls
        : [server.urls];

      return urls.some((url) => String(url).startsWith('turn'));
    });

    console.log(
      hasTurn
        ? 'ICE: STUN и TURN загружены'
        : 'ICE: загружен только STUN'
    );
  } catch (e) {
    console.warn('Не удалось загрузить /ice-config:', e);
    console.warn('Используется резервный STUN');
  }
}

const iceConfigReady = loadIceConfig();

/* ================= соединение с сервером ================= */

const socket = io({
  autoConnect: false,
  transports: ['websocket', 'polling'],
  reconnectionDelayMax: 4000,
  auth: (callback) => {
    const user = window.ScreenCallAuth?.currentUser();
    if (!user) return callback({});
    user.getIdToken().then((token) => callback({ token })).catch(() => callback({}));
  },
});

const cleanNick = (s) =>
  String(s ?? '')
    .trim()
    .replace(/[^\p{L}\p{N}_-]/gu, '')
    .slice(0, 20);

let me = '';
let friends = [];
let selectedChat = null;
let chatMessages = [];

let call = {
  active: false,
  peer: null,
  initiator: false,
};

let pendingOutgoing = null;
let pendingIncoming = null;

let pc = null;
let videoSender = null;
let micSender = null;
let sysSender = null;

let polite = true;
let makingOffer = false;
let ignoreOffer = false;
let isSettingRemoteAnswerPending = false;

let pendingCandidates = [];
let pendingSignals = [];

const remoteStream = new MediaStream();

let screenStream = null;
let micStream = null;
let micOutputStream = null;
let micAudioContext = null;

let micOn = false;
let sharing = false;
let wakeLock = null;

/* ================= сообщения ================= */

function toast(text) {
  const el = document.createElement('div');

  el.className = 'toast';
  el.textContent = text;

  document.body.append(el);

  requestAnimationFrame(() => el.classList.add('show'));

  setTimeout(() => {
    el.classList.remove('show');

    setTimeout(() => el.remove(), 250);
  }, 2600);
}

function setStatus(text, kind = '') {
  statusEl.textContent = text;
  statusEl.dataset.kind = kind;
}

function showNotification(title, body, tag = 'screen-call') {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const notification = new Notification(title, {
      body,
      tag,
      icon: '/favicon.ico',
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
      if (selectedChat) chatInput.focus();
    };
  } catch (e) {
    console.warn('Не удалось показать уведомление:', e);
  }
}

async function enableNotifications() {
  if (!('Notification' in window)) {
    toast('Уведомления не поддерживаются этим приложением');
    return;
  }
  try {
    const permission = await Notification.requestPermission();
    toast(permission === 'granted'
      ? 'Уведомления включены'
      : 'Разреши уведомления в настройках браузера');
  } catch (e) {
    toast('Не удалось включить уведомления');
  }
}

function formatMessageTime(timestamp) {
  try {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit', minute: '2-digit'
    });
  } catch {
    return '';
  }
}

function renderChatMessages() {
  chatMessagesEl.replaceChildren();
  if (!chatMessages.length) {
    const empty = document.createElement('p');
    empty.className = 'chat-empty';
    empty.textContent = 'Сообщений пока нет. Напиши первым!';
    chatMessagesEl.append(empty);
    return;
  }

  for (const message of chatMessages) {
    const item = document.createElement('div');
    item.className = 'chat-message' + (message.from === me ? ' mine' : '');
    const body = document.createElement('span');
    body.textContent = message.text;
    const meta = document.createElement('small');
    meta.className = 'chat-meta';
    meta.textContent = `${message.from} · ${formatMessageTime(message.at)}`;
    item.append(body, meta);
    chatMessagesEl.append(item);
  }
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
}

function openChat(friendName) {
  selectedChat = friendName;
  chatMessages = [];
  chatTitle.textContent = `Чат с ${friendName}`;
  chatPanel.hidden = false;
  renderChatMessages();
  socket.emit('chat-history', friendName);
  chatInput.focus();
}

function setRemoteScreen(on) {
  placeholder.hidden = on;

  if (on) return;

  placeholderText.textContent = call.active
    ? `${call.peer} в звонке. Экран пока не передаётся.`
    : 'Добавь друга и нажми «Позвонить».';
}

/* ================= рингтон ================= */

let audioCtx = null;
let ringTimer = null;

function beep() {
  try {
    audioCtx =
      audioCtx ||
      new (window.AudioContext || window.webkitAudioContext)();

    const t = audioCtx.currentTime;

    for (const [freq, at] of [[660, 0], [880, 0.18]]) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.value = freq;

      gain.gain.setValueAtTime(0.0001, t + at);
      gain.gain.exponentialRampToValueAtTime(0.22, t + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.16);

      osc.connect(gain).connect(audioCtx.destination);

      osc.start(t + at);
      osc.stop(t + at + 0.2);
    }
  } catch {
    // Без звука — не критично.
  }
}

function startRing() {
  stopRing();
  beep();
  ringTimer = setInterval(beep, 2500);
}

function stopRing() {
  clearInterval(ringTimer);
  ringTimer = null;
}

/* ================= звук: Opus ================= */

function boostOpus(sdp) {
  if (!sdp) return sdp;

  try {
    const m = sdp.match(/a=rtpmap:(\d+) opus\/48000\/2/i);

    if (!m) return sdp;

    const pt = m[1];
    const re = new RegExp(`a=fmtp:${pt} ([^\\r\\n]*)`);
    const cur = sdp.match(re);

    if (!cur) return sdp;

    const drop =
      /^(stereo|sprop-stereo|maxaveragebitrate|maxplaybackrate|sprop-maxcapturerate|usedtx|cbr)$/i;

    const kept = cur[1]
      .split(';')
      .filter((p) => p && !drop.test(p.split('=')[0]));

    kept.push(
      'stereo=1',
      'sprop-stereo=1',
      'maxaveragebitrate=256000',
      'maxplaybackrate=48000',
      'sprop-maxcapturerate=48000',
      'usedtx=0',
    );

    return sdp.replace(re, `a=fmtp:${pt} ${kept.join(';')}`);
  } catch (e) {
    console.warn('boostOpus', e);
    return sdp;
  }
}

async function tuneAudioSenders() {
  for (const sender of [micSender, sysSender]) {
    if (!sender) continue;

    try {
      const p = sender.getParameters();

      if (!p.encodings?.length) continue;

      p.encodings[0].maxBitrate = 256000;
      p.encodings[0].networkPriority = 'high';

      await sender.setParameters(p);
    } catch (e) {
      console.warn('audio params', e);
    }
  }
}

/* ================= ICE-кандидаты ================= */

async function flushPendingCandidates() {
  if (!pc || !pc.remoteDescription) return;

  const currentPc = pc;
  const candidates = pendingCandidates.splice(0);

  for (const candidate of candidates) {
    if (currentPc !== pc) return;

    try {
      await currentPc.addIceCandidate(candidate);
    } catch (e) {
      if (!ignoreOffer) {
        console.warn('Не удалось добавить отложенный ICE candidate:', e);
      }
    }
  }
}

/* ================= peer connection ================= */

function sendSignal(data) {
  if (call.active) {
    socket.emit('signal', { data });
  }
}

function createPc() {
  if (pc) return pc;

  pc = new RTCPeerConnection({
    iceServers: ICE_SERVERS,
    bundlePolicy: 'max-bundle',
  });

  const currentPc = pc;

  currentPc.onnegotiationneeded = async () => {
    if (!call.active || currentPc !== pc) return;

    try {
      makingOffer = true;

      const offer = await currentPc.createOffer();

      if (currentPc !== pc) return;

      await currentPc.setLocalDescription({
        type: 'offer',
        sdp: boostOpus(offer.sdp),
      });

      sendSignal({
        description: currentPc.localDescription,
      });
    } catch (e) {
      console.error('negotiation failed', e);
    } finally {
      makingOffer = false;
    }
  };

  currentPc.onicecandidate = ({ candidate }) => {
    if (candidate) {
      sendSignal({ candidate });
    }
  };

  currentPc.ontrack = ({ track }) => {
    if (!remoteStream.getTracks().includes(track)) {
      remoteStream.addTrack(track);
    }

    if (track.kind === 'video') {
      remoteVideo.srcObject = remoteStream;
      remoteVideo.play().catch(() => {});

      track.addEventListener('mute', () => setRemoteScreen(false));
      track.addEventListener('unmute', () => setRemoteScreen(true));
      track.addEventListener('ended', () => setRemoteScreen(false));

      setRemoteScreen(!track.muted && track.readyState === 'live');
    } else {
      remoteAudio.srcObject = remoteStream;

      remoteAudio.play().catch(() => {
        const resume = () => {
          remoteAudio.play().catch(() => {});
          document.removeEventListener('click', resume);
        };

        document.addEventListener('click', resume);
      });
    }
  };

  currentPc.onconnectionstatechange = () => {
    if (currentPc !== pc) return;

    const st = currentPc.connectionState;

    if (st === 'connected') {
      setStatus('на связи', 'ok');
      tuneSender();
      tuneAudioSenders();
    } else if (st === 'connecting') {
      setStatus('соединяемся…', 'wait');
    } else if (st === 'disconnected') {
      setStatus('связь прервалась…', 'warn');
    } else if (st === 'failed') {
      setStatus('соединение не удалось', 'bad');
      console.error('WebRTC connection failed');
    } else if (st === 'closed') {
      setStatus('звонок завершён', '');
    }
  };

  currentPc.oniceconnectionstatechange = () => {
    if (currentPc !== pc) return;

    console.log('ICE connection state:', currentPc.iceConnectionState);
  };

  // Три заранее созданные дорожки:
  // экран, микрофон и звук экрана.
  const vt = currentPc.addTransceiver('video', {
    direction: 'sendrecv',
  });

  const mt = currentPc.addTransceiver('audio', {
    direction: 'sendrecv',
  });

  const st = currentPc.addTransceiver('audio', {
    direction: 'sendrecv',
  });

  preferVideoCodecs(vt);

  videoSender = vt.sender;
  micSender = mt.sender;
  sysSender = st.sender;

  applyLocalTracks();

  return currentPc;
}

function teardownPc() {
  if (pc) {
    pc.onnegotiationneeded = null;
    pc.onicecandidate = null;
    pc.ontrack = null;
    pc.onconnectionstatechange = null;
    pc.oniceconnectionstatechange = null;

    pc.close();
    pc = null;
  }

  videoSender = null;
  micSender = null;
  sysSender = null;

  pendingCandidates = [];
  pendingSignals = [];

  makingOffer = false;
  ignoreOffer = false;
  isSettingRemoteAnswerPending = false;
}

function preferVideoCodecs(transceiver) {
  if (
    !transceiver?.setCodecPreferences ||
    !window.RTCRtpSender?.getCapabilities
  ) {
    return;
  }

  const caps = RTCRtpSender.getCapabilities('video');

  if (!caps?.codecs?.length) return;

  const order = [
    'video/vp9',
    'video/h264',
    'video/vp8',
    'video/av1',
  ];

  const rank = (c) => {
    const i = order.indexOf(String(c.mimeType).toLowerCase());
    return i === -1 ? 99 : i;
  };

  try {
    transceiver.setCodecPreferences(
      [...caps.codecs].sort((a, b) => rank(a) - rank(b))
    );
  } catch (e) {
    console.warn('codec prefs', e);
  }
}

async function tuneSender(attempt = 0) {
  if (!videoSender) return;

  const motion = motionChk.checked;

  try {
    const p = videoSender.getParameters();

    if (!p.encodings || p.encodings.length === 0) {
      if (attempt < 8) {
        setTimeout(() => tuneSender(attempt + 1), 500);
      }

      return;
    }

    p.degradationPreference = motion
      ? 'maintain-framerate'
      : 'maintain-resolution';

    p.encodings[0].priority = 'high';
    p.encodings[0].maxBitrate = motion
      ? 6000000
      : 12000000;

    await videoSender.setParameters(p);
  } catch (e) {
    console.warn('tuneSender', e);
  }
}

/* ================= обработка сигналов ================= */

async function handleSignal(data) {
  if (!pc || !call.active) return;

  const currentPc = pc;

  if (data.description) {
    const desc = data.description;

    const readyForOffer =
      !makingOffer &&
      (
        currentPc.signalingState === 'stable' ||
        isSettingRemoteAnswerPending
      );

    const offerCollision =
      desc.type === 'offer' && !readyForOffer;

    ignoreOffer = !polite && offerCollision;

    if (ignoreOffer) {
      console.warn('Игнорируем конфликтующий offer');
      return;
    }

    try {
      isSettingRemoteAnswerPending = desc.type === 'answer';

      await currentPc.setRemoteDescription(desc);

      isSettingRemoteAnswerPending = false;
      ignoreOffer = false;

      if (currentPc !== pc) return;

      await flushPendingCandidates();

      if (desc.type === 'offer') {
        const answer = await currentPc.createAnswer();

        await currentPc.setLocalDescription({
          type: 'answer',
          sdp: boostOpus(answer.sdp),
        });

        sendSignal({
          description: currentPc.localDescription,
        });
      }
    } catch (e) {
      isSettingRemoteAnswerPending = false;
      console.error('setRemoteDescription:', e);
    }

    return;
  }

  if (data.candidate) {
    if (ignoreOffer) return;

    if (!currentPc.remoteDescription) {
      pendingCandidates.push(data.candidate);
      return;
    }

    try {
      await currentPc.addIceCandidate(data.candidate);
    } catch (e) {
      if (!ignoreOffer) {
        console.warn('addIceCandidate:', e);
      }
    }
  }
}

/* ================= локальные дорожки ================= */

async function applyLocalTracks() {
  if (!pc) return;

  const v = sharing
    ? (screenStream?.getVideoTracks()[0] ?? null)
    : null;

  const sys = sharing && sysChk.checked
    ? (screenStream?.getAudioTracks()[0] ?? null)
    : null;

  const mic = micOn
    ? ((micOutputStream || micStream)?.getAudioTracks()[0] ?? null)
    : null;

  try {
    if (videoSender) await videoSender.replaceTrack(v);
  } catch (e) {
    console.warn(e);
  }

  try {
    if (sysSender) await sysSender.replaceTrack(sys);
  } catch (e) {
    console.warn(e);
  }

  try {
    if (micSender) await micSender.replaceTrack(mic);
  } catch (e) {
    console.warn(e);
  }
}

async function ensureMic() {
  if (!micStream) {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Браузер приложения не поддерживает доступ к микрофону');
    }

    // Start with the simplest Android WebView-compatible audio request.
    // Advanced constraints can make some Android devices reject the audio source.
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });

    // Keep an Android foreground service alive during an active microphone call.
    try {
      const nativeCall = window.Capacitor?.Plugins?.CallForeground;
      if (nativeCall?.start) await nativeCall.start();
    } catch (serviceError) {
      console.warn('Не удалось включить фоновый режим звонка:', serviceError);
    }

    // Raise outgoing microphone level by about 5 dB. A compressor helps
    // control peaks so louder speech is less likely to clip.
    micOutputStream = micStream;

    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        micAudioContext = new AudioContextClass();
        if (micAudioContext.state === 'suspended') {
          await micAudioContext.resume();
        }

        const source = micAudioContext.createMediaStreamSource(micStream);
        const highPass = micAudioContext.createBiquadFilter();
        const presence = micAudioContext.createBiquadFilter();
        const gain = micAudioContext.createGain();
        const compressor = micAudioContext.createDynamicsCompressor();
        const destination = micAudioContext.createMediaStreamDestination();

        // Remove low-frequency rumble and gently improve speech intelligibility.
        highPass.type = 'highpass';
        highPass.frequency.value = 100;
        highPass.Q.value = 0.7;
        presence.type = 'peaking';
        presence.frequency.value = 2800;
        presence.Q.value = 0.9;
        presence.gain.value = 1.5;

        gain.gain.value = 1.8;
        compressor.threshold.value = -18;
        compressor.knee.value = 20;
        compressor.ratio.value = 2.5;
        compressor.attack.value = 0.008;
        compressor.release.value = 0.25;

        source.connect(highPass);
        highPass.connect(presence);
        presence.connect(gain);
        gain.connect(compressor);
        compressor.connect(destination);
        micOutputStream = destination.stream;
      }
    } catch (audioError) {
      console.warn('Не удалось усилить микрофон, используется исходный звук:', audioError);
      micOutputStream = micStream;
      if (micAudioContext) {
        micAudioContext.close().catch(() => {});
        micAudioContext = null;
      }
    }

    micStream.getAudioTracks()[0].addEventListener('ended', () => {
      micOn = false;
      applyLocalTracks();
      refresh();
    });
  }

  micOn = true;
  await applyLocalTracks();
}

async function toggleMic() {
  if (micOn) {
    micOn = false;
    await applyLocalTracks();
  } else {
    try {
      await ensureMic();
    } catch (e) {
      alert('Нет доступа к микрофону: ' + e.message);
      return;
    }
  }

  refresh();
}

/* ================= показ экрана ================= */

async function startShare() {
  if (!call.active || !pc) return;
  if (sharing) return stopShare();

  let stream;

  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        frameRate: { ideal: 60, max: 60 },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        sampleRate: 48000,
        channelCount: 2,
      },
      systemAudio: 'include',
      windowAudio: 'system',
      selfBrowserSurface: 'exclude',
      surfaceSwitching: 'include',
    });
  } catch (e) {
    if (e.name !== 'NotAllowedError') {
      alert('Не удалось начать показ: ' + e.message);
    }

    return;
  }

  screenStream = stream;

  const track = stream.getVideoTracks()[0];

  track.contentHint = motionChk.checked
    ? 'motion'
    : 'detail';

  track.addEventListener('ended', stopShare, { once: true });

  const sysTrack = stream.getAudioTracks()[0] ?? null;

  if (sysTrack) {
    sysTrack.contentHint = 'music';

    sysTrack.addEventListener('ended', () => {
      sysChk.checked = false;
      applyLocalTracks();
    });
  } else if (sysChk.checked) {
    alert(
      'Звук экрана не захвачен.\n\n' +
      'При выборе источника включи «Поделиться звуком».\n' +
      'Windows: звук даёт вкладка или весь экран (не «окно»).\n' +
      'macOS: только вкладка Chrome.'
    );
  }

  localVideo.srcObject = stream;
  sharing = true;

  await applyLocalTracks();

  tuneSender();
  tuneAudioSenders();

  await requestWakeLock();

  refresh();
}

function stopScreenTracks() {
  sharing = false;

  if (screenStream) {
    screenStream.getTracks().forEach((t) => t.stop());
    screenStream = null;
  }

  localVideo.srcObject = null;
}

function stopShare() {
  if (!sharing) return;

  stopScreenTracks();
  applyLocalTracks();
  releaseWakeLock();
  refresh();
}

/* ================= фоновый режим ================= */

async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');

      wakeLock.addEventListener('release', () => {
        wakeLock = null;
      });
    }
  } catch (e) {
    console.warn('wakeLock', e);
  }
}

function releaseWakeLock() {
  try {
    wakeLock?.release();
  } catch {
    // ignore
  }

  wakeLock = null;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;

  if (sharing) requestWakeLock();

  remoteAudio.play().catch(() => {});
  remoteVideo.play().catch(() => {});
});

/* ================= звонок ================= */

function startCall(name) {
  if (call.active || pendingOutgoing) return;

  pendingOutgoing = name;

  refresh();

  socket.emit('call', name);
}

function localEnd(reason) {
  try {
    const nativeCall = window.Capacitor?.Plugins?.CallForeground;
    if (nativeCall?.stop) nativeCall.stop();
  } catch (serviceError) {
    console.warn('Не удалось остановить фоновую службу звонка:', serviceError);
  }

  teardownPc();

  remoteStream.getTracks().forEach((t) => {
    remoteStream.removeTrack(t);
  });

  remoteVideo.srcObject = null;
  remoteAudio.srcObject = null;

  stopScreenTracks();

  if (micStream) {
    micStream.getTracks().forEach((t) => t.stop());
    micStream = null;
  }

  micOutputStream = null;
  if (micAudioContext) {
    micAudioContext.close().catch(() => {});
    micAudioContext = null;
  }

  micOn = false;
  sharing = false;

  releaseWakeLock();

  call = {
    active: false,
    peer: null,
    initiator: false,
  };

  pendingOutgoing = null;

  setStatus(
    me ? 'онлайн' : 'не подключено',
    me ? 'ok' : ''
  );

  setRemoteScreen(false);

  refresh();

  if (reason) toast(reason);
}

/* ================= события звонка ================= */

socket.on('calling', ({ to }) => {
  pendingOutgoing = to;
  refresh();
});

socket.on('incoming-call', ({ callId, from }) => {
  showNotification('Входящий звонок', `${from} звонит тебе`, `call-${from}`);
  if (call.active) {
    socket.emit('call-decline', { callId });
    return;
  }

  pendingIncoming = callId;

  incomingTitle.textContent = `Звонит ${from}`;
  incomingBox.hidden = false;

  startRing();
});

socket.on('call-cancelled', () => {
  pendingIncoming = null;
  incomingBox.hidden = true;
  stopRing();
});

socket.on('call-declined', ({ by }) => {
  pendingOutgoing = null;
  refresh();

  toast(`${by} отклонил звонок`);
});

socket.on('call-failed', ({ to }) => {
  pendingOutgoing = null;
  refresh();

  toast(`${to} не отвечает`);
});

socket.on('call-started', async ({ peer, initiator }) => {
  pendingIncoming = null;
  pendingOutgoing = null;

  incomingBox.hidden = true;
  stopRing();

  call = {
    active: true,
    peer,
    initiator,
  };

  polite = !initiator;

  placeholder.hidden = true;

  setStatus('загружаем настройки соединения…', 'wait');
  refresh();

  // Ждём загрузки TURN до создания WebRTC-соединения.
  await iceConfigReady;

  // Пользователь мог завершить звонок, пока загружались настройки.
  if (!call.active) return;

  createPc();

  setStatus('соединяемся…', 'wait');

  // Обрабатываем сигналы, которые пришли до создания peer connection.
  const queued = pendingSignals.splice(0);

  for (const data of queued) {
    if (!call.active || !pc) break;
    await handleSignal(data);
  }
});

socket.on('chat-history', ({ peer, messages }) => {
  if (peer !== selectedChat || !Array.isArray(messages)) return;
  chatMessages = messages;
  renderChatMessages();
});

socket.on('chat-message', (message) => {
  if (!message || typeof message.text !== 'string') return;
  if (message.from === me) {
    if (selectedChat === message.to && !chatMessages.some((m) => m.id === message.id)) {
      chatMessages.push(message);
      renderChatMessages();
    }
    return;
  }

  if (selectedChat === message.from) {
    if (!chatMessages.some((m) => m.id === message.id)) {
      chatMessages.push(message);
      renderChatMessages();
    }
  } else {
    toast(`Новое сообщение от ${message.from}`);
    showNotification(`Сообщение от ${message.from}`, message.text, `message-${message.from}`);
  }
});

socket.on('call-ended', ({ reason }) => {
  localEnd(
    reason === 'peer-left'
      ? 'Друг завершил звонок'
      : 'Звонок завершён'
  );
});

socket.on('signal', async ({ data }) => {
  if (!call.active || !data) return;

  // Второй участник мог ещё загружать ICE-настройки.
  if (!pc) {
    pendingSignals.push(data);
    return;
  }

  await handleSignal(data);
});

/* ================= друзья и вход ================= */

function renderFriends() {
  if (!friends.length) {
    friendsEl.innerHTML =
      '<li class="empty">Пока никого — добавь друга по нику.</li>';

    return;
  }

  friendsEl.innerHTML = '';

  for (const f of friends) {
    const li = document.createElement('li');
    li.className = 'friend';

    const dot = document.createElement('span');

    dot.className = 'pdot' + (f.online ? ' on' : '');
    dot.title = f.online ? 'в сети' : 'не в сети';

    const name = document.createElement('span');

    name.className = 'fname';
    name.textContent = f.name;

    const chatB = document.createElement('button');

    chatB.className = 'mini ghost chat-open';
    chatB.textContent = 'Чат';
    chatB.onclick = () => openChat(f.name);

    const callB = document.createElement('button');

    callB.className = 'mini primary';
    callB.textContent = 'Позвонить';

    callB.disabled =
      !f.online ||
      call.active ||
      !!pendingOutgoing;

    callB.onclick = () => startCall(f.name);

    const delB = document.createElement('button');

    delB.className = 'mini ghost';
    delB.textContent = '✕';
    delB.title = 'Удалить из друзей';

    delB.onclick = () => {
      socket.emit('remove-friend', f.name);
    };

    li.append(dot, name, chatB, callB, delB);

    friendsEl.append(li);
  }
}

function updateUi() {
  const inCall = call.active;

  shareBtn.disabled = !inCall;
  micBtn.disabled = !inCall;

  shareBtn.textContent = sharing
    ? 'Остановить показ'
    : 'Показать экран';

  micBtn.textContent = micOn
    ? 'Микрофон вкл'
    : 'Микрофон выкл';

  micBtn.classList.toggle('off', !micOn);

  localVideo.hidden = !sharing;

  hangupBtn.disabled = !(inCall || pendingOutgoing);

  hangupBtn.textContent = inCall
    ? 'Завершить'
    : 'Отменить';

  if (inCall) {
    callStateEl.textContent = `в звонке с ${call.peer}`;
  } else if (pendingOutgoing) {
    callStateEl.textContent = `звоним ${pendingOutgoing}…`;
  } else {
    callStateEl.textContent = 'не в звонке';
  }
}

function refresh() {
  renderFriends();
  updateUi();
}

socket.on('registered', ({ nickname, friends: list, callRestored }) => {
  if (call.active && !callRestored) {
    localEnd('Не удалось восстановить звонок');
  }

  me = nickname;

  localStorage.setItem('sc-nick', me);

  meName.textContent = me;
  meInput.value = me;

  friends = list;

  overlay.hidden = true;
  loginError.hidden = true;

  setStatus('онлайн', 'ok');

  refresh();
});

socket.on('register-error', (msg) => {
  showAuthError(msg);
  if (String(msg).includes('уже занят')) {
    localStorage.removeItem('sc-nick');
    $('nick-field').hidden = false;
  }
  overlay.hidden = false;
});

socket.on('friends', (list) => {
  friends = list;
  refresh();
});

socket.on('friend-presence', ({ name, online }) => {
  const f = friends.find((x) => x.name === name);

  if (f) {
    f.online = online;
  } else {
    return;
  }

  refresh();
});

socket.on('toast', toast);

socket.on('kicked', () => {
  localEnd();

  overlay.hidden = false;

  loginError.textContent =
    'Этот ник открыт в другом окне. Войди под другим ником.';

  loginError.hidden = false;

  setStatus('отключено', 'bad');
});

/* ================= переподключение ================= */

socket.on('disconnect', () => {
  setStatus(call.active ? 'восстанавливаем звонок…' : 'переподключаюсь…', 'warn');
  // Не завершаем звонок из-за краткого обрыва Socket.IO.
  // Сервер удерживает комнату ограниченное время и восстановит участника.
});

socket.on('connect_error', (error) => {
  console.warn('Socket authentication failed:', error.message);
  setStatus('не удалось войти', 'bad');
  overlay.hidden = false;
  showAuthError(
    error.message === 'Сначала подтверди почту'
      ? 'Сначала подтверди почту по ссылке из письма.'
      : 'Не удалось подключиться к аккаунту. Проверь настройки Firebase и попробуй снова.'
  );
});

socket.on('connect', () => {
  if (me) {
    socket.emit('register', me);
    setStatus('восстанавливаю связь…', 'wait');
  }
});

/* ================= UI ================= */

function showAuthError(message) {
  loginError.textContent = message;
  loginError.hidden = !message;
}

function setAuthMode(mode) {
  authMode = mode;
  const registering = mode === 'register';
  $('auth-title').textContent = registering ? 'Создать аккаунт' : 'Вход в Screen Call';
  $('auth-submit').textContent = registering ? 'Зарегистрироваться' : 'Войти';
  $('auth-login-tab').classList.toggle('primary', !registering);
  $('auth-login-tab').classList.toggle('ghost', registering);
  $('auth-register-tab').classList.toggle('primary', registering);
  $('auth-register-tab').classList.toggle('ghost', !registering);
  $('nick-field').hidden = !registering && !!localStorage.getItem('sc-nick');
  passwordInput.autocomplete = registering ? 'new-password' : 'current-password';
  authHint.textContent = '';
  showAuthError('');
}

$('auth-login-tab').addEventListener('click', () => setAuthMode('login'));
$('auth-register-tab').addEventListener('click', () => setAuthMode('register'));

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  showAuthError('');
  authHint.textContent = '';
  authResend.hidden = true;
  authConfirmed.hidden = true;

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const nick = cleanNick(nickInput.value);

  if (authMode === 'register' && !nick) {
    return showAuthError('Введи ник: буквы, цифры, _ и -, до 20 символов.');
  }

  if (authMode === 'register' && nick.length < 3) {
    return showAuthError('Ник должен содержать минимум 3 символа.');
  }

  try {
    if (!window.ScreenCallAuth) throw new Error('Модуль авторизации ещё загружается. Обнови страницу.');
    if (authMode === 'register') {
      localStorage.setItem('sc-nick', nick);
      await window.ScreenCallAuth.register(email, password);
      authHint.textContent = 'Аккаунт создан. Открой письмо от Firebase и подтверди почту, затем нажми «Я подтвердил почту».';
      authResend.hidden = false;
      authConfirmed.hidden = false;
    } else {
      const credential = await window.ScreenCallAuth.login(email, password);
      await credential.user.reload();
      if (!credential.user.emailVerified) {
        authHint.textContent = 'Почта ещё не подтверждена. Проверь входящие и папку «Спам».';
        authResend.hidden = false;
        authConfirmed.hidden = false;
        return;
      }

      let savedNick = cleanNick(localStorage.getItem('sc-nick') || '');
      if (!savedNick) {
        if (!nick || nick.length < 3) {
          authHint.textContent = 'Для первого входа укажи ник, который будут видеть друзья.';
          $('nick-field').hidden = false;
          return;
        }
        savedNick = nick;
        localStorage.setItem('sc-nick', savedNick);
      }
      me = savedNick;
      if (!socket.connected) socket.connect();
      setStatus('подключаемся…', 'wait');
    }
  } catch (error) {
    const messages = {
      'auth/email-already-in-use': 'Этот адрес уже зарегистрирован. Переключись на «Войти».',
      'auth/invalid-email': 'Проверь адрес электронной почты.',
      'auth/weak-password': 'Пароль должен содержать минимум 6 символов.',
      'auth/invalid-credential': 'Неверная почта или пароль.',
      'auth/user-not-found': 'Аккаунт не найден.',
      'auth/wrong-password': 'Неверная почта или пароль.',
      'auth/too-many-requests': 'Слишком много попыток. Попробуй позже.',
      'auth/network-request-failed': 'Нет соединения с Firebase. Проверь интернет.',
    };
    showAuthError(messages[error.code] || error.message || 'Не удалось выполнить вход.');
  }
});

authResend.addEventListener('click', async () => {
  try {
    await window.ScreenCallAuth.resendVerification();
    authHint.textContent = 'Письмо отправлено повторно. Проверь также папку «Спам».';
  } catch (error) {
    showAuthError(error.message || 'Не удалось отправить письмо.');
  }
});

authConfirmed.addEventListener('click', async () => {
  try {
    const user = await window.ScreenCallAuth.reloadCurrentUser();
    if (!user?.emailVerified) {
      return showAuthError('Пока не вижу подтверждения. Открой ссылку из письма и попробуй снова.');
    }
    const savedNick = cleanNick(localStorage.getItem('sc-nick') || '');
    if (!savedNick) {
      $('nick-field').hidden = false;
      return showAuthError('Введи ник для друзей и нажми «Войти».');
    }
    me = savedNick;
    socket.auth = (callback) => user.getIdToken(true).then((token) => callback({ token })).catch(() => callback({}));
    if (!socket.connected) socket.connect();
    setStatus('подключаемся…', 'wait');
  } catch (error) {
    showAuthError(error.message || 'Не удалось проверить почту.');
  }
});

$('auth-reset').addEventListener('click', async () => {
  const email = emailInput.value.trim();
  if (!email) return showAuthError('Сначала введи свою почту.');
  try {
    await window.ScreenCallAuth.resetPassword(email);
    authHint.textContent = 'Письмо для смены пароля отправлено.';
    showAuthError('');
  } catch (error) {
    showAuthError(error.message || 'Не удалось отправить письмо.');
  }
});

$('add-form').addEventListener('submit', (e) => {
  e.preventDefault();

  const input = $('add-input');
  const nick = cleanNick(input.value);

  if (!nick) return;

  socket.emit('add-friend', nick);

  input.value = '';
});

$('change-nick').addEventListener('click', () => {
  if (!confirm('Выйти из аккаунта Screen Call?')) {
    return;
  }

  localEnd();
  socket.disconnect();
  window.ScreenCallAuth?.logout().finally(() => location.reload());
});

acceptBtn.addEventListener('click', () => {
  if (!pendingIncoming) return;

  socket.emit('call-accept', {
    callId: pendingIncoming,
  });

  incomingBox.hidden = true;

  stopRing();
});

declineBtn.addEventListener('click', () => {
  if (pendingIncoming) {
    socket.emit('call-decline', {
      callId: pendingIncoming,
    });
  }

  pendingIncoming = null;
  incomingBox.hidden = true;

  stopRing();
});

hangupBtn.addEventListener('click', () => {
  if (call.active) {
    socket.emit('hangup');
    localEnd('Звонок завершён');
  } else if (pendingOutgoing) {
    socket.emit('call-cancel');

    pendingOutgoing = null;

    refresh();
  }
});

shareBtn.addEventListener('click', startShare);
micBtn.addEventListener('click', toggleMic);

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!selectedChat || !text) return;
  socket.emit('chat-send', { to: selectedChat, text });
  chatInput.value = '';
});

chatCloseBtn.addEventListener('click', () => {
  selectedChat = null;
  chatPanel.hidden = true;
});

chatNotificationsBtn.addEventListener('click', enableNotifications);

sysChk.addEventListener('change', () => {
  applyLocalTracks();
});

motionChk.addEventListener('change', () => {
  if (screenStream) {
    screenStream.getVideoTracks()[0].contentHint =
      motionChk.checked ? 'motion' : 'detail';
  }

  tuneSender();
});

muteBtn.addEventListener('click', () => {
  remoteAudio.muted = !remoteAudio.muted;

  muteBtn.textContent = remoteAudio.muted
    ? '🔇'
    : '🔊';
});

volumeEl.addEventListener('input', () => {
  remoteAudio.volume = Number(volumeEl.value) / 100;

  if (remoteAudio.volume > 0 && remoteAudio.muted) {
    remoteAudio.muted = false;
    muteBtn.textContent = '🔊';
  }
});

document.addEventListener('keydown', (e) => {
  if (
    e.altKey &&
    e.shiftKey &&
    e.key.toLowerCase() === 's'
  ) {
    e.preventDefault();
    startShare();
  }
});

/* ================= статистика ================= */

let prev = {
  t: 0,
  sent: 0,
  recv: 0,
  audio: 0,
};

const prettyRate = (kbps) =>
  kbps >= 1000
    ? (kbps / 1000).toFixed(1) + ' Мбит/с'
    : Math.round(kbps) + ' кбит/с';

async function pollStats() {
  if (!pc || pc.connectionState !== 'connected') {
    statsEl.textContent = '';
    return;
  }

  let out;
  let inb;
  let outAudio;
  let rtt = null;

  try {
    const report = await pc.getStats();

    report.forEach((r) => {
      const kind = r.kind || r.mediaType;

      if (r.type === 'outbound-rtp' && kind === 'video') {
        out = r;
      } else if (r.type === 'outbound-rtp' && kind === 'audio') {
        outAudio = r;
      } else if (r.type === 'inbound-rtp' && kind === 'video') {
        inb = r;
      } else if (
        r.type === 'candidate-pair' &&
        r.nominated &&
        r.currentRoundTripTime != null
      ) {
        rtt = r.currentRoundTripTime * 1000;
      }
    });
  } catch {
    return;
  }

  const now = performance.now();
  const dt = (now - prev.t) / 1000;

  const bits = [];

  if (prev.t && dt > 0) {
    if (out) {
      const kbps =
        ((out.bytesSent - prev.sent) * 8) / dt / 1000;

      if (kbps > 1) {
        bits.push('⬆ ' + prettyRate(kbps));
      }

      if (out.framesPerSecond) {
        bits.push(out.framesPerSecond + ' fps');
      }

      if (out.frameWidth) {
        bits.push(out.frameWidth + '×' + out.frameHeight);
      }
    }

    if (outAudio) {
      const kbps =
        ((outAudio.bytesSent - prev.audio) * 8) / dt / 1000;

      if (kbps > 1) {
        bits.push('🔊 ' + prettyRate(kbps));
      }
    }

    if (inb) {
      const kbps =
        ((inb.bytesReceived - prev.recv) * 8) / dt / 1000;

      if (kbps > 1) {
        bits.push('⬇ ' + prettyRate(kbps));
      }
    }
  }

  if (rtt != null) {
    bits.push('RTT ' + Math.round(rtt) + ' мс');
  }

  statsEl.textContent = bits.join(' · ');

  prev = {
    t: now,
    sent: out?.bytesSent ?? 0,
    recv: inb?.bytesReceived ?? 0,
    audio: outAudio?.bytesSent ?? 0,
  };
}

setInterval(pollStats, 1000);

/* ================= старт ================= */

const saved = cleanNick(localStorage.getItem('sc-nick') || '');
if (saved) me = saved;
$('nick-field').hidden = !!saved;
refresh();
setStatus('ожидаем входа…', 'wait');

window.addEventListener('screen-call-auth-state', async (event) => {
  const user = event.detail;
  if (!user) {
    if (socket.connected) socket.disconnect();
    overlay.hidden = false;
    return;
  }

  try {
    await user.reload();
    if (!user.emailVerified) {
      if (socket.connected) socket.disconnect();
      overlay.hidden = false;
      authHint.textContent = 'Подтверди почту по ссылке из письма, затем нажми «Я подтвердил почту».';
      authResend.hidden = false;
      authConfirmed.hidden = false;
      return;
    }

    const nick = cleanNick(localStorage.getItem('sc-nick') || '');
    if (!nick) {
      overlay.hidden = false;
      $('nick-field').hidden = false;
      return;
    }

    me = nick;
    if (!socket.connected) socket.connect();
    setStatus('подключаемся…', 'wait');
  } catch (error) {
    console.warn('Firebase session refresh failed:', error);
    overlay.hidden = false;
  }
});
