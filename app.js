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
const callStateEl = $('call-state');
const overlay = $('overlay');
const loginError = $('login-error');
const nickInput = $('nick-input');
const incomingBox = $('incoming');
const incomingTitle = $('incoming-title');
const acceptBtn = $('accept-btn');
const declineBtn = $('decline-btn');
const meName = $('me-name');
const meInput = $('me-input');

const ICE_SERVERS = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  // { urls: 'turn:turn.example.com:3478?transport=udp', username: 'user', credential: 'pass' },
];

const socket = io({ transports: ['websocket', 'polling'], reconnectionDelayMax: 4000 });

const cleanNick = (s) => String(s ?? '').trim().replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 20);

let me = '';
let friends = [];
let call = { active: false, peer: null, initiator: false };
let pendingOutgoing = null;   // ник, которому звоним
let pendingIncoming = null;   // callId входящего

let pc = null;
let videoSender = null, micSender = null, sysSender = null;
let polite = true, makingOffer = false, ignoreOffer = false;

const remoteStream = new MediaStream();
let screenStream = null, micStream = null;
let micOn = false, sharing = false, wakeLock = null;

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

function setRemoteScreen(on) {
  placeholder.hidden = on;
  if (on) return;
  placeholderText.textContent = call.active
    ? `${call.peer} в звонке. Экран пока не передаётся.`
    : 'Добавь друга и нажми «Позвонить».';
}

/* ================= рингтон ================= */

let audioCtx = null, ringTimer = null;

function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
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
  } catch { /* без звука — не критично */ }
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

/* ================= звук: стерео Opus, высокий битрейт ================= */

function boostOpus(sdp) {
  if (!sdp) return sdp;
  try {
    const m = sdp.match(/a=rtpmap:(\d+) opus\/48000\/2/i);
    if (!m) return sdp;
    const pt = m[1];
    const re = new RegExp(`a=fmtp:${pt} ([^\\r\\n]*)`);
    const cur = sdp.match(re);
    if (!cur) return sdp;
    const drop = /^(stereo|sprop-stereo|maxaveragebitrate|maxplaybackrate|sprop-maxcapturerate|usedtx|cbr)$/i;
    const kept = cur[1].split(';').filter((p) => p && !drop.test(p.split('=')[0]));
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
  for (const s of [micSender, sysSender]) {
    if (!s) continue;
    try {
      const p = s.getParameters();
      if (!p.encodings?.length) continue;
      p.encodings[0].maxBitrate = 256_000;
      p.encodings[0].networkPriority = 'high';
      await s.setParameters(p);
    } catch (e) {
      console.warn('audio params', e);
    }
  }
}

/* ================= peer connection ================= */

function sendSignal(data) {
  if (call.active) socket.emit('signal', { data });
}

function createPc() {
  if (pc) return pc;

  pc = new RTCPeerConnection({ iceServers: ICE_SERVERS, bundlePolicy: 'max-bundle' });

  pc.onnegotiationneeded = async () => {
    if (!call.active) return;
    try {
      makingOffer = true;
      const offer = await pc.createOffer();
      await pc.setLocalDescription({ type: 'offer', sdp: boostOpus(offer.sdp) });
      sendSignal({ description: pc.localDescription });
    } catch (e) {
      console.error('negotiation failed', e);
    } finally {
      makingOffer = false;
    }
  };

  pc.onicecandidate = ({ candidate }) => {
    if (candidate) sendSignal({ candidate });
  };

  pc.ontrack = ({ track }) => {
    if (!remoteStream.getTracks().includes(track)) remoteStream.addTrack(track);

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

  pc.onconnectionstatechange = () => {
    const st = pc.connectionState;
    if (st === 'connected') { setStatus('на связи', 'ok'); tuneSender(); tuneAudioSenders(); }
    else if (st === 'connecting') setStatus('соединяемся…', 'wait');
    else if (st === 'disconnected') setStatus('связь прервалась…', 'warn');
    else if (st === 'failed') { setStatus('соединение не удалось', 'bad'); pc.restartIce(); }
  };

  // экран + микрофон + звук с экрана — три заранее созданных дорожки
  const vt = pc.addTransceiver('video', { direction: 'sendrecv' });
  const mt = pc.addTransceiver('audio', { direction: 'sendrecv' });
  const st = pc.addTransceiver('audio', { direction: 'sendrecv' });
  preferVideoCodecs(vt);
  videoSender = vt.sender;
  micSender = mt.sender;
  sysSender = st.sender;

  applyLocalTracks();
  return pc;
}

function teardownPc() {
  if (!pc) return;
  pc.onnegotiationneeded = pc.onicecandidate = pc.ontrack = pc.onconnectionstatechange = null;
  pc.close();
  pc = null;
  videoSender = micSender = sysSender = null;
}

function preferVideoCodecs(transceiver) {
  if (!transceiver?.setCodecPreferences || !window.RTCRtpSender?.getCapabilities) return;
  const caps = RTCRtpSender.getCapabilities('video');
  if (!caps?.codecs?.length) return;
  const order = ['video/vp9', 'video/h264', 'video/vp8', 'video/av1'];
  const rank = (c) => {
    const i = order.indexOf(String(c.mimeType).toLowerCase());
    return i === -1 ? 99 : i;
  };
  try {
    transceiver.setCodecPreferences([...caps.codecs].sort((a, b) => rank(a) - rank(b)));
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
      if (attempt < 8) setTimeout(() => tuneSender(attempt + 1), 500);
      return;
    }
    p.degradationPreference = motion ? 'maintain-framerate' : 'maintain-resolution';
    p.encodings[0].priority = 'high';
    p.encodings[0].maxBitrate = motion ? 6_000_000 : 12_000_000;
    await videoSender.setParameters(p);
  } catch (e) {
    console.warn('tuneSender', e);
  }
}

/* ================= локальные дорожки ================= */

async function applyLocalTracks() {
  if (!pc) return;
  const v = sharing ? (screenStream?.getVideoTracks()[0] ?? null) : null;
  const sys = sharing && sysChk.checked ? (screenStream?.getAudioTracks()[0] ?? null) : null;
  const mic = micOn ? (micStream?.getAudioTracks()[0] ?? null) : null;

  try { if (videoSender) await videoSender.replaceTrack(v); } catch (e) { console.warn(e); }
  try { if (sysSender) await sysSender.replaceTrack(sys); } catch (e) { console.warn(e); }
  try { if (micSender) await micSender.replaceTrack(mic); } catch (e) { console.warn(e); }
}

async function ensureMic() {
  if (!micStream) {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: 48000,
        channelCount: 1,
      },
    });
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
      video: { frameRate: { ideal: 60, max: 60 }, width: { ideal: 1920 }, height: { ideal: 1080 } },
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
    if (e.name !== 'NotAllowedError') alert('Не удалось начать показ: ' + e.message);
    return;
  }

  screenStream = stream;
  const track = stream.getVideoTracks()[0];
  track.contentHint = motionChk.checked ? 'motion' : 'detail';
  track.addEventListener('ended', stopShare, { once: true });

  const sysTrack = stream.getAudioTracks()[0] ?? null;
  if (sysTrack) {
    sysTrack.contentHint = 'music';
    sysTrack.addEventListener('ended', () => { sysChk.checked = false; applyLocalTracks(); });
  } else if (sysChk.checked) {
    alert(
      'Звук экрана не захвачен.\n\n' +
      'При выборе источника включи «Поделиться звуком».\n' +
      'Windows: звук даёт вкладка или весь экран (не «окно»).\n' +
      'macOS: только вкладка Chrome.',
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
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch (e) {
    console.warn('wakeLock', e);
  }
}

function releaseWakeLock() {
  try { wakeLock?.release(); } catch { /* ignore */ }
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
  teardownPc();
  remoteStream.getTracks().forEach((t) => remoteStream.removeTrack(t));
  remoteVideo.srcObject = null;
  remoteAudio.srcObject = null;
  stopScreenTracks();
  if (micStream) {
    micStream.getTracks().forEach((t) => t.stop());
    micStream = null;
  }
  micOn = false;
  sharing = false;
  releaseWakeLock();
  call = { active: false, peer: null, initiator: false };
  pendingOutgoing = null;
  setStatus(me ? 'онлайн' : 'не подключено', me ? 'ok' : '');
  setRemoteScreen(false);
  refresh();
  if (reason) toast(reason);
}

socket.on('calling', ({ to }) => {
  pendingOutgoing = to;
  refresh();
});

socket.on('incoming-call', ({ callId, from }) => {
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

socket.on('call-started', ({ peer, initiator }) => {
  pendingIncoming = null;
  pendingOutgoing = null;
  incomingBox.hidden = true;
  stopRing();

  call = { active: true, peer, initiator };
  polite = !initiator;
  placeholder.hidden = true;
  createPc();
  setStatus('соединяемся…', 'wait');
  refresh();
});

socket.on('call-ended', ({ reason }) => {
  localEnd(reason === 'peer-left' ? 'Друг завершил звонок' : 'Звонок завершён');
});

socket.on('signal', async ({ data }) => {
  if (!pc || !call.active) return;

  if (data.description) {
    const desc = data.description;
    const collision = desc.type === 'offer' && (makingOffer || pc.signalingState !== 'stable');
    ignoreOffer = !polite && collision;
    if (ignoreOffer) return;
    try {
      await pc.setRemoteDescription(desc);
      if (desc.type === 'offer') {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription({ type: 'answer', sdp: boostOpus(answer.sdp) });
        sendSignal({ description: pc.localDescription });
      }
    } catch (e) {
      console.error('setRemoteDescription', e);
    }
    return;
  }

  if (data.candidate) {
    try {
      await pc.addIceCandidate(data.candidate);
    } catch (e) {
      if (!ignoreOffer) console.warn('addIceCandidate', e);
    }
  }
});

/* ================= друзья и вход ================= */

function renderFriends() {
  if (!friends.length) {
    friendsEl.innerHTML = '<li class="empty">Пока никого — добавь друга по нику.</li>';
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

    const callB = document.createElement('button');
    callB.className = 'mini primary';
    callB.textContent = 'Позвонить';
    callB.disabled = !f.online || call.active || !!pendingOutgoing;
    callB.onclick = () => startCall(f.name);

    const delB = document.createElement('button');
    delB.className = 'mini ghost';
    delB.textContent = '✕';
    delB.title = 'Удалить из друзей';
    delB.onclick = () => socket.emit('remove-friend', f.name);

    li.append(dot, name, callB, delB);
    friendsEl.append(li);
  }
}

function updateUi() {
  const inCall = call.active;
  shareBtn.disabled = !inCall;
  micBtn.disabled = !inCall;
  shareBtn.textContent = sharing ? 'Остановить показ' : 'Показать экран';
  micBtn.textContent = micOn ? 'Микрофон вкл' : 'Микрофон выкл';
  micBtn.classList.toggle('off', !micOn);
  localVideo.hidden = !sharing;

  hangupBtn.disabled = !(inCall || pendingOutgoing);
  hangupBtn.textContent = inCall ? 'Завершить' : 'Отменить';

  if (inCall) callStateEl.textContent = `в звонке с ${call.peer}`;
  else if (pendingOutgoing) callStateEl.textContent = `звоним ${pendingOutgoing}…`;
  else callStateEl.textContent = 'не в звонке';
}

function refresh() {
  renderFriends();
  updateUi();
}

socket.on('registered', ({ nickname, friends: list }) => {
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
  loginError.textContent = msg;
  loginError.hidden = false;
});

socket.on('friends', (list) => {
  friends = list;
  refresh();
});

socket.on('friend-presence', ({ name, online }) => {
  const f = friends.find((x) => x.name === name);
  if (f) f.online = online;
  else return;
  refresh();
});

socket.on('toast', toast);

socket.on('kicked', () => {
  localEnd();
  overlay.hidden = false;
  loginError.textContent = 'Этот ник открыт в другом окне. Войди под другим ником.';
  loginError.hidden = false;
  setStatus('отключено', 'bad');
});

/* ================= переподключение ================= */

socket.on('disconnect', () => {
  setStatus('переподключаюсь…', 'warn');
  if (call.active) localEnd('Связь потеряна');
});

socket.on('connect', () => {
  if (me) {
    socket.emit('register', me);
    setStatus('восстанавливаю связь…', 'wait');
  }
});

/* ================= UI ================= */

$('login-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const nick = cleanNick(nickInput.value);
  if (!nick) {
    loginError.textContent = 'Ник: буквы, цифры, «_» и «-», до 20 символов';
    loginError.hidden = false;
    return;
  }
  socket.emit('register', nick);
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
  if (!confirm('Сменить ник? Друзьям придётся добавить тебя заново.')) return;
  localEnd();
  me = '';
  localStorage.removeItem('sc-nick');
  location.reload();
});

acceptBtn.addEventListener('click', () => {
  if (!pendingIncoming) return;
  socket.emit('call-accept', { callId: pendingIncoming });
  incomingBox.hidden = true;
  stopRing();
});

declineBtn.addEventListener('click', () => {
  if (pendingIncoming) socket.emit('call-decline', { callId: pendingIncoming });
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
sysChk.addEventListener('change', () => applyLocalTracks());

motionChk.addEventListener('change', () => {
  if (screenStream) {
    screenStream.getVideoTracks()[0].contentHint = motionChk.checked ? 'motion' : 'detail';
  }
  tuneSender();
});

muteBtn.addEventListener('click', () => {
  remoteAudio.muted = !remoteAudio.muted;
  muteBtn.textContent = remoteAudio.muted ? '🔇' : '🔊';
});

volumeEl.addEventListener('input', () => {
  remoteAudio.volume = Number(volumeEl.value) / 100;
  if (remoteAudio.volume > 0 && remoteAudio.muted) {
    remoteAudio.muted = false;
    muteBtn.textContent = '🔊';
  }
});

document.addEventListener('keydown', (e) => {
  if (e.altKey && e.shiftKey && e.key.toLowerCase() === 's') {
    e.preventDefault();
    startShare();
  }
});

/* ================= статистика ================= */

let prev = { t: 0, sent: 0, recv: 0, audio: 0 };
const prettyRate = (kbps) => (kbps >= 1000 ? (kbps / 1000).toFixed(1) + ' Мбит/с' : Math.round(kbps) + ' кбит/с');

async function pollStats() {
  if (!pc || pc.connectionState !== 'connected') { statsEl.textContent = ''; return; }
  let out, inb, outAudio, rtt = null;
  try {
    const report = await pc.getStats();
    report.forEach((r) => {
      const kind = r.kind || r.mediaType;
      if (r.type === 'outbound-rtp' && kind === 'video') out = r;
      else if (r.type === 'outbound-rtp' && kind === 'audio') outAudio = r;
      else if (r.type === 'inbound-rtp' && kind === 'video') inb = r;
      else if (r.type === 'candidate-pair' && r.nominated && r.currentRoundTripTime != null) {
        rtt = r.currentRoundTripTime * 1000;
      }
    });
  } catch { return; }

  const now = performance.now();
  const dt = (now - prev.t) / 1000;
  const bits = [];
  if (prev.t && dt > 0) {
    if (out) {
      const kbps = ((out.bytesSent - prev.sent) * 8) / dt / 1000;
      if (kbps > 1) bits.push('⬆ ' + prettyRate(kbps));
      if (out.framesPerSecond) bits.push(out.framesPerSecond + ' fps');
      if (out.frameWidth) bits.push(out.frameWidth + '×' + out.frameHeight);
    }
    if (outAudio) {
      const kbps = ((outAudio.bytesSent - prev.audio) * 8) / dt / 1000;
      if (kbps > 1) bits.push('🔊 ' + prettyRate(kbps));
    }
    if (inb) {
      const kbps = ((inb.bytesReceived - prev.recv) * 8) / dt / 1000;
      if (kbps > 1) bits.push('⬇ ' + prettyRate(kbps));
    }
  }
  if (rtt != null) bits.push('RTT ' + Math.round(rtt) + ' мс');
  statsEl.textContent = bits.join(' · ');
  prev = { t: now, sent: out?.bytesSent ?? 0, recv: inb?.bytesReceived ?? 0, audio: outAudio?.bytesSent ?? 0 };
}
setInterval(pollStats, 1000);

/* ================= старт ================= */

const saved = cleanNick(localStorage.getItem('sc-nick') || '');
if (saved) {
  me = saved;
  nickInput.value = saved;
  socket.emit('register', saved);
  setStatus('подключаюсь…', 'wait');
} else {
  refresh();
  nickInput.focus();
}