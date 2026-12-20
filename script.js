const events = [
  ['GENESIS', 'Where Legacies Find Their First Chapter', 'posters/1.png'],
  ['FUTURE FORGE', 'Build what the future needs.', 'posters/2.png'],
  ['PITCH PERFECT', 'Ideas deserve a stage.', 'posters/3.png'],
  ['WHAT IF?', 'A question can change everything.', 'posters/4.png'],
  ['IDEA CAFE', 'Where conversations become concepts.', 'posters/5.png'],
  ['BIT N BUILD', 'Learn by making, together.', 'posters/6.png'],
  ['UNPLUG', 'Pause. Connect. Come back inspired.', 'posters/7.png']
];

const members = [
  ['Role 01', 'Vice Chairperson · Senior Council', ''],
  ['Role 02', 'Head of Operations · Senior Council', ''],
  ['Role 03', 'Joint Lead · Senior Council', ''],
  ['Role 04', 'Management Lead · Senior Council', ''],
  ['Role 05', 'Technical Lead · Senior Council', ''],
  ['Role 06', 'Marketing Lead · Senior Council', ''],
  ['Role 07', 'PR & Media Lead · Senior Council', ''],
  ['Role 08', 'Design Lead · Senior Council', ''],
  ['Role 09', 'Technical Associate · Junior Council', ''],
  ['Role 10', 'Events Coordinator · Junior Council', ''],
  ['Role 11', 'Design Associate · Junior Council', ''],
  ['Role 12', 'Outreach Associate · Junior Council', '']
];

const asset = (p) => `https://ik.imagekit.io/9yzb99hnu/gdg-crce/${p}`;

/* --- Part 1: Smooth Scrolling (Lenis) --- */
let lenis = null;
let scrollBoost = 0;
let lastScrollY = window.scrollY;

if (typeof Lenis !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  lenis = new Lenis({
    lerp: 0.085,
    smoothWheel: true,
    wheelMultiplier: 0.95
  });
  lenis.on('scroll', (e) => {
    scrollBoost = Math.min(18, Math.abs(e.velocity || 0) * 0.45);
  });
  function raf(time) {
    lenis.raf(time);
    requestAnimationFrame(raf);
  }
  requestAnimationFrame(raf);
} else {
  window.addEventListener('scroll', () => {
    const dy = Math.abs(window.scrollY - lastScrollY);
    lastScrollY = window.scrollY;
    scrollBoost = Math.min(18, dy * 0.35);
  }, { passive: true });
}

/* --- Sound Design Engine (Web Audio API · OFF by default) --- */
const soundEngine = (() => {
  const toggleBtn = document.querySelector('#sound-toggle');
  const labelEl = document.querySelector('#sound-label');
  let ctx = null;
  let master = null;
  let vinylGain = null;
  let alleyGain = null;
  let noiseBuf = null;
  let pinkBuf = null;
  let enabled = false;
  let initialized = false;
  let lastPaperAt = 0;
  let lastBeepAt = 0;
  let needleDown = false;
  let shutdownPlayed = false;

  function makeBuffers(ac) {
    // White noise buffer (1.5s) for paper rustle & needle click
    const wLen = Math.floor(ac.sampleRate * 1.5);
    const wb = ac.createBuffer(1, wLen, ac.sampleRate);
    const wd = wb.getChannelData(0);
    for (let i = 0; i < wLen; i += 1) wd[i] = Math.random() * 2 - 1;
    noiseBuf = wb;

    // Warm pink/brown-ish noise loop (4s) for vinyl bed & distant city breeze
    const pLen = Math.floor(ac.sampleRate * 4);
    const pb = ac.createBuffer(1, pLen, ac.sampleRate);
    const pd = pb.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pLen; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
    pinkBuf = pb;
  }

  function makeVinylCrackleBuffer(ac) {
    const len = Math.floor(ac.sampleRate * 6);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i += 1) {
      // Soft hiss + very subtle rumble
      const w = (Math.random() * 2 - 1) * 0.016;
      last = (last + 0.03 * w) / 1.03;
      let sample = last * 3.2 + w * 0.45;
      // Sparse gentle dust crackles/pops
      const r = Math.random();
      if (r > 0.99935) sample += (Math.random() * 2 - 1) * (0.28 + Math.random() * 0.25);
      else if (r > 0.9978) sample += (Math.random() * 2 - 1) * 0.06;
      d[i] = Math.max(-0.8, Math.min(0.8, sample));
    }
    return buf;
  }

  function init() {
    if (initialized) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    makeBuffers(ctx);

    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // 1. Continuous soft vinyl crackle layer
    vinylGain = ctx.createGain();
    vinylGain.gain.value = 0;
    const vinylSrc = ctx.createBufferSource();
    vinylSrc.buffer = makeVinylCrackleBuffer(ctx);
    vinylSrc.loop = true;
    const vinylHP = ctx.createBiquadFilter();
    vinylHP.type = 'highpass';
    vinylHP.frequency.value = 320;
    const vinylLP = ctx.createBiquadFilter();
    vinylLP.type = 'lowpass';
    vinylLP.frequency.value = 5400;
    vinylSrc.connect(vinylHP).connect(vinylLP).connect(vinylGain).connect(master);
    vinylSrc.start();

    // 2. Continuous distant city / breeze ambience for the brick alleyway
    alleyGain = ctx.createGain();
    alleyGain.gain.value = 0;
    const alleySrc = ctx.createBufferSource();
    alleySrc.buffer = pinkBuf;
    alleySrc.loop = true;
    const alleyLP = ctx.createBiquadFilter();
    alleyLP.type = 'lowpass';
    alleyLP.frequency.value = 460;
    const alleyBreeze = ctx.createBiquadFilter();
    alleyBreeze.type = 'bandpass';
    alleyBreeze.frequency.value = 260;
    alleyBreeze.Q.value = 0.7;
    // Gentle slow air swell LFO
    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.frequency.value = 0.085;
    lfoDepth.gain.value = 110;
    lfo.connect(lfoDepth).connect(alleyBreeze.frequency);
    alleySrc.connect(alleyLP).connect(alleyBreeze).connect(alleyGain).connect(master);
    alleySrc.start();
    lfo.start();

    initialized = true;
  }

  function updateToggleUI() {
    if (!toggleBtn) return;
    toggleBtn.setAttribute('aria-pressed', String(enabled));
    toggleBtn.setAttribute('aria-label', enabled ? 'Mute sound effects (M)' : 'Enable sound effects (M)');
    if (labelEl) labelEl.textContent = enabled ? 'ON' : 'OFF';
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    if (enabled) {
      init();
      if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
      if (master && ctx) master.gain.setTargetAtTime(0.85, ctx.currentTime, 0.08);
      // Soft confirmation chime
      xpClick();
    } else if (master && ctx) {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    }
    updateToggleUI();
  }

  function setVinylLevel(level) {
    if (!vinylGain || !ctx) return;
    const target = enabled && !document.hidden ? level * 0.42 : 0;
    vinylGain.gain.setTargetAtTime(target, ctx.currentTime, 0.25);
  }

  function setAlleyLevel(level) {
    if (!alleyGain || !ctx) return;
    const target = enabled && !document.hidden ? level * 0.55 : 0;
    alleyGain.gain.setTargetAtTime(target, ctx.currentTime, 0.35);
  }

  function needleDrop(active) {
    if (active && !needleDown) {
      needleDown = true;
      if (!enabled || !ctx || !master || !noiseBuf) return;
      const t = ctx.currentTime;
      // Warm low thump
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      g.gain.setValueAtTime(0.26, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.18);
      // Subtle stylus contact tick
      const tick = ctx.createBufferSource();
      tick.buffer = noiseBuf;
      const tf = ctx.createBiquadFilter();
      tf.type = 'bandpass';
      tf.frequency.value = 1850;
      tf.Q.value = 2.4;
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.16, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
      tick.connect(tf).connect(tg).connect(master);
      tick.start(t);
      tick.stop(t + 0.03);
    } else if (!active && needleDown) {
      needleDown = false;
    }
  }

  function paperFlip() {
    if (!enabled || !ctx || !master || !noiseBuf) return;
    const now = performance.now();
    if (now - lastPaperAt < 180) return;
    lastPaperAt = now;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(950, t);
    bp.frequency.exponentialRampToValueAtTime(2400, t + 0.09);
    bp.frequency.exponentialRampToValueAtTime(1150, t + 0.22);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.045);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    src.connect(bp).connect(g).connect(master);
    src.start(t, Math.random() * 0.4, 0.26);
  }

  function xpClick() {
    if (!enabled || !ctx || !master) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1250, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.028);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  function xpTone(startFreq, endFreq, dur = 0.14, peak = 0.11) {
    if (!enabled || !ctx || !master) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.03);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  function xpOpen() { xpTone(340, 620, 0.12, 0.09); }
  function xpMinimize() { xpTone(560, 260, 0.13, 0.09); }
  function xpClose() { xpTone(410, 195, 0.15, 0.10); }

  function xpShutdown(active) {
    if (active && !shutdownPlayed) {
      shutdownPlayed = true;
      if (!enabled || !ctx || !master) return;
      const t = ctx.currentTime;
      // Gentle original descending 4-note nostalgic shutdown chime
      const notes = [
        [830.61, 0.00, 0.42], // G#5
        [622.25, 0.24, 0.42], // D#5
        [415.30, 0.48, 0.56], // G#4
        [466.16, 0.72, 0.90]  // A#4
      ];
      notes.forEach(([freq, offset, dur]) => {
        const osc = ctx.createOscillator();
        const over = ctx.createOscillator();
        const g = ctx.createGain();
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1800;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + offset);
        over.type = 'triangle';
        over.frequency.setValueAtTime(freq * 2, t + offset);
        g.gain.setValueAtTime(0.001, t + offset);
        g.gain.linearRampToValueAtTime(0.075, t + offset + 0.035);
        g.gain.exponentialRampToValueAtTime(0.0008, t + offset + dur);
        const og = ctx.createGain();
        og.gain.value = 0.2;
        osc.connect(lp);
        over.connect(og).connect(lp);
        lp.connect(g).connect(master);
        osc.start(t + offset);
        over.start(t + offset);
        osc.stop(t + offset + dur + 0.04);
        over.stop(t + offset + dur + 0.04);
      });
    } else if (!active && shutdownPlayed) {
      shutdownPlayed = false;
    }
  }

  function biosBeep(freq = 860, dur = 0.032, peak = 0.055) {
    if (!enabled || !ctx || !master) return;
    const now = performance.now();
    if (now - lastBeepAt < 45) return;
    lastBeepAt = now;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.004);
    g.gain.setValueAtTime(peak, t + dur - 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(lp).connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  let lastScratchAt = 0;
  function vinylScratch(speed = 1) {
    if (!enabled || !ctx || !master || !noiseBuf) return;
    const now = performance.now();
    if (now - lastScratchAt < 42) return;
    lastScratchAt = now;
    const clamped = Math.min(1, Math.max(0.15, speed / 8));
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420 + clamped * 1650, t);
    bp.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.12 * clamped, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    src.connect(bp).connect(g).connect(master);
    src.start(t, Math.random() * 0.6, 0.07);
  }

  function playMotif(notes) {
    if (!enabled) setEnabled(true);
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    notes.forEach(([freq, offset, dur, type = 'triangle']) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t + offset);
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(0.11, t + offset + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + dur);
      osc.connect(g).connect(master);
      osc.start(t + offset);
      osc.stop(t + offset + dur + 0.03);
    });
  }

  function wrenchClang() {
    if (!enabled || !ctx || !master) return;
    playMotif([[1480, 0, 0.09, 'square'], [980, 0.05, 0.14, 'triangle']]);
  }

  toggleBtn?.addEventListener('click', () => setEnabled(!enabled));
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'm' || e.key === 'M') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      setEnabled(!enabled);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && master && ctx) {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    } else if (!document.hidden && enabled && master && ctx) {
      master.gain.setTargetAtTime(0.85, ctx.currentTime, 0.12);
    }
  });

  // Wire authentic PC speaker beep to BIOS Contact Us rows
  document.querySelectorAll('.bios-page a.bios-row').forEach((row) => {
    row.addEventListener('mouseenter', () => biosBeep(920, 0.026, 0.045));
    row.addEventListener('focus', () => biosBeep(920, 0.026, 0.045));
    row.addEventListener('click', () => biosBeep(1120, 0.045, 0.06));
  });

  return {
    setEnabled,
    isEnabled: () => enabled,
    setVinylLevel,
    setAlleyLevel,
    needleDrop,
    vinylScratch,
    playMotif,
    wrenchClang,
    paperFlip,
    xpClick,
    xpOpen,
    xpMinimize,
    xpClose,
    xpShutdown,
    biosBeep
  };
})();

/* --- Shared Easter Egg Toast & Secret Discovery Tracker --- */
const eggToastEl = document.querySelector('#egg-toast');
const foundSecrets = new Set();
let eggToastTimer = null;

function showEggToast(msg, secretId = null) {
  if (secretId) {
    foundSecrets.add(secretId);
    const count = String(foundSecrets.size);
    const overlayLine = document.querySelector('#bios-secrets-line');
    const overlayCount = document.querySelector('#bios-secrets-count');
    const pageRow = document.querySelector('#bios-page-secrets-row');
    const pageCount = document.querySelector('#bios-page-secrets-count');
    if (overlayLine) overlayLine.hidden = false;
    if (overlayCount) overlayCount.textContent = count;
    if (pageRow) pageRow.hidden = false;
    if (pageCount) pageCount.textContent = count;
  }
  if (!eggToastEl) return;
  eggToastEl.textContent = msg;
  eggToastEl.hidden = false;
  clearTimeout(eggToastTimer);
  eggToastTimer = setTimeout(() => {
    eggToastEl.hidden = true;
  }, 3600);
}

/* --- Home -> About: KITE Knockout Zoom & Interactive Spinning Turntable --- */
const storyStage = document.querySelector('#home');
const kiteSvg = document.querySelector('#kite-svg');
const kiteLayer = document.querySelector('#kite-mask-layer');
const scrollCue = document.querySelector('#scroll-cue');
const vinylDisc = document.querySelector('#vinyl-disc');
const turntableAudio = document.querySelector('#turntable-audio');
const trackTimeEl = document.querySelector('#track-time');
const platterStrobe = document.querySelector('#platter-strobe');
const strobeLamp = document.querySelector('#strobe-lamp');
const tonearmEl = document.querySelector('#tonearm');
const tonearmPivot = document.querySelector('#tonearm-pivot');
const cueLever = document.querySelector('#cue-lever');
const stylusPulse = document.querySelector('#stylus-pulse');
const rpmBadge = document.querySelector('#rpm-badge');
const rpmText = document.querySelector('#rpm-text');
const label2 = document.querySelector('#vinyl-label-2');
const label3 = document.querySelector('#vinyl-label-3');
const chapters = [...document.querySelectorAll('.v-chapter')];
const navEl = document.querySelector('.nav');

// Disable pitch correction so DJ scratching & cue spin-up/down bend pitch like real vinyl
if (turntableAudio) {
  turntableAudio.preservesPitch = false;
  turntableAudio.mozPreservesPitch = false;
  turntableAudio.webkitPreservesPitch = false;
  turntableAudio.volume = 0;
}

const fmtTime = (sec) => {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const s = Math.floor(sec);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

// Chapter groove jump positions mapped to the song's 3 natural musical movements
const chapterTracks = {
  1: { p: 0.44, time: 0.0 },
  2: { p: 0.66, time: 42.0 },
  3: { p: 0.88, time: 100.0 }
};

let vinylAngle = 0;
let curArmAngle = 14;
let turntablePaused = false;
let platterSpeed = 1;
let isScratching = false;
let scratchInertia = 0;
let scratchRateBoost = 0;
let lastPointerAngle = 0;
let dragDist = 0;
let dropPulseTimer = 0;
let curTrackVol = 0;
let scrubTime = 0;
let lastSeekWriteAt = 0;
let userHasScrubbed = false;
let bSideUnlocked = false;

// Real Turntable Speed Switch (33⅓ / 45 / 78 / 16 RPM)
const rpmModes = [
  { label: '33⅓ RPM', rate: 1.0, spin: 0.28 },
  { label: '45 RPM', rate: 1.35, spin: 0.44 },
  { label: '78 RPM', rate: 2.0, spin: 0.72 },
  { label: '16 RPM', rate: 0.68, spin: 0.16 }
];
let rpmModeIdx = 0;

rpmBadge?.addEventListener('click', (e) => {
  e.stopPropagation();
  ensureSoundReady();
  rpmModeIdx = (rpmModeIdx + 1) % rpmModes.length;
  const mode = rpmModes[rpmModeIdx];
  if (!turntablePaused && rpmText) rpmText.textContent = mode.label;
  soundEngine.xpClick();
  showEggToast(`Turntable speed set to ${mode.label} (${mode.rate.toFixed(2)}×)`, 'rpm-switch');
});

// 3× Click on Amber Strobe Lamp -> Midnight Club Mode (amber / cyan / magenta)
const strobeModes = ['amber', 'cyan', 'magenta'];
let strobeModeIdx = 0;
let strobeClickCount = 0;
let strobeClickTimer = null;
strobeLamp?.addEventListener('click', (e) => {
  e.stopPropagation();
  strobeClickCount += 1;
  clearTimeout(strobeClickTimer);
  strobeClickTimer = setTimeout(() => { strobeClickCount = 0; }, 900);
  if (strobeClickCount >= 3) {
    strobeClickCount = 0;
    strobeModeIdx = (strobeModeIdx + 1) % strobeModes.length;
    const mode = strobeModes[strobeModeIdx];
    strobeLamp.classList.remove('mode-cyan', 'mode-magenta');
    platterStrobe?.classList.remove('mode-cyan', 'mode-magenta');
    if (mode !== 'amber') {
      strobeLamp.classList.add(`mode-${mode}`);
      platterStrobe?.classList.add(`mode-${mode}`);
    }
    soundEngine.xpClick();
    showEggToast(`Midnight Club Mode: ${mode.toUpperCase()} strobe`, 'club-strobe');
  }
});

// 5× Click on Floating Top Logo Badge -> Dr. Strange Golden Sling-Ring Portal
let brandClickCount = 0;
let brandClickTimer = null;
document.querySelector('.nav .brand')?.addEventListener('click', () => {
  brandClickCount += 1;
  clearTimeout(brandClickTimer);
  brandClickTimer = setTimeout(() => { brandClickCount = 0; }, 1100);
  if (brandClickCount >= 5) {
    brandClickCount = 0;
    const portal = document.querySelector('#sling-portal');
    if (portal) {
      portal.classList.add('is-open');
      setTimeout(() => portal.classList.remove('is-open'), 4200);
    }
    soundEngine.playMotif([[392, 0, 0.22], [523.25, 0.08, 0.28], [659.25, 0.16, 0.45]]);
    showEggToast('Sling-ring portal opened — Dormammu, I\'ve come to build.', 'sling-ring');
  }
});

function ensureSoundReady() {
  if (!soundEngine.isEnabled()) {
    soundEngine.setEnabled(true);
  }
}

function triggerStylusDrop() {
  dropPulseTimer = 1;
  if (stylusPulse) {
    stylusPulse.classList.remove('is-dropping');
    void stylusPulse.getBoundingClientRect();
    stylusPulse.classList.add('is-dropping');
  }
  soundEngine.needleDrop(false);
  soundEngine.needleDrop(true);
}

function toggleTurntablePause(autoUnmute = true) {
  turntablePaused = !turntablePaused;
  cueLever?.classList.toggle('is-paused', turntablePaused);
  cueLever?.setAttribute('aria-pressed', String(turntablePaused));
  tonearmEl?.classList.toggle('is-lifted', turntablePaused);
  strobeLamp?.classList.toggle('is-paused', turntablePaused);
  rpmBadge?.classList.toggle('is-paused', turntablePaused);
  if (rpmText) rpmText.textContent = turntablePaused ? 'PAUSED' : rpmModes[rpmModeIdx].label;
  if (!turntablePaused) {
    if (autoUnmute) ensureSoundReady();
    triggerStylusDrop();
    turntableAudio?.play().catch(() => {});
  } else {
    soundEngine.xpClick();
  }
}

cueLever?.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleTurntablePause(true);
});
cueLever?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    toggleTurntablePause(true);
  }
});

// DJ Scrub / Scratch + Groove Click Chapter Jump (controls actual song!)
if (vinylDisc) {
  const getPointerPolar = (e) => {
    const r = vinylDisc.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    return {
      angle: Math.atan2(dy, dx),
      ratio: Math.hypot(dx, dy) / (r.width / 2)
    };
  };

  let lastClientX = 0;
  let lastClientY = 0;

  vinylDisc.addEventListener('pointerdown', (e) => {
    const polar = getPointerPolar(e);
    if (polar.ratio > 1.02) return;
    isScratching = true;
    dragDist = 0;
    scratchInertia = 0;
    lastPointerAngle = polar.angle;
    lastClientX = e.clientX;
    lastClientY = e.clientY;
    scrubTime = turntableAudio ? turntableAudio.currentTime || 0 : 0;
    vinylDisc.classList.add('is-scratching');
    vinylDisc.setPointerCapture(e.pointerId);
  });

  vinylDisc.addEventListener('pointermove', (e) => {
    if (!isScratching) return;
    const polar = getPointerPolar(e);
    dragDist += Math.hypot(e.clientX - lastClientX, e.clientY - lastClientY);
    lastClientX = e.clientX;
    lastClientY = e.clientY;

    let delta = polar.angle - lastPointerAngle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    lastPointerAngle = polar.angle;

    const degDelta = (delta * 180) / Math.PI;
    vinylAngle = (vinylAngle + degDelta + 360) % 360;
    scratchInertia = degDelta * 0.55;

    // Move directly through the song as you rotate the vinyl (360° = 36 seconds)
    if (dragDist >= 6 && turntableAudio) {
      userHasScrubbed = true;
      ensureSoundReady();
      const dur = Number.isFinite(turntableAudio.duration) && turntableAudio.duration > 0
        ? turntableAudio.duration
        : 162.9;
      const secDelta = (degDelta / 360) * 36;
      // Secret Reverse-Scratch B-Side unlock when spinning counterclockwise past 0:00
      if (scrubTime + secDelta < 0 && degDelta < -1.5 && !bSideUnlocked) {
        bSideUnlocked = true;
        soundEngine.playMotif([[523.25, 0, 0.18], [659.25, 0.12, 0.18], [783.99, 0.24, 0.32]]);
        showEggToast('Hidden B-side unlocked — true crate digger detected.', 'b-side');
      }
      scrubTime = Math.max(0, Math.min(dur - 0.1, scrubTime + secDelta));

      // Instant HUD feedback so the timestamp glides smoothly with rotation
      if (trackTimeEl) {
        trackTimeEl.classList.add('is-scrubbing');
        trackTimeEl.textContent = `SEEK ${fmtTime(scrubTime)} / ${fmtTime(dur)}`;
      }

      // Throttle HTMLAudio seek writes so the browser doesn't cancel/reset mid-seek
      const now = performance.now();
      if (now - lastSeekWriteAt >= 45) {
        lastSeekWriteAt = now;
        try { turntableAudio.currentTime = scrubTime; } catch (_) {}
      }

      if (degDelta > 0.3) {
        scratchRateBoost = Math.min(1.5, degDelta * 0.08);
        if (!turntablePaused && turntableAudio.paused) turntableAudio.play().catch(() => {});
      } else if (degDelta < -0.3) {
        scratchRateBoost = -0.65;
      }
    }

    if (Math.abs(degDelta) > 0.8) {
      soundEngine.vinylScratch(Math.abs(degDelta));
    }
  });

  const endVinylPointer = (e) => {
    if (!isScratching) return;
    isScratching = false;
    vinylDisc.classList.remove('is-scratching');
    trackTimeEl?.classList.remove('is-scrubbing');

    // Commit final exact scrub position when drag finishes so audio never snaps back
    if (dragDist >= 6 && turntableAudio) {
      try { turntableAudio.currentTime = scrubTime; } catch (_) {}
      if (!turntablePaused && soundEngine.isEnabled()) {
        turntableAudio.play().catch(() => {});
      }
      return;
    }

    // Short tap/click on grooves jumps straight to Chapter 1, 2, or 3 AND seeks song!
    if (dragDist < 6 && storyStage) {
      const { ratio } = getPointerPolar(e);
      let chapterNum = null;
      if (ratio >= 0.77 && ratio <= 1.0) chapterNum = 1;      // Outer grooves -> Chapter 1 (0:00)
      else if (ratio >= 0.56 && ratio < 0.77) chapterNum = 2; // Middle grooves -> Chapter 2 (0:42)
      else if (ratio >= 0.34 && ratio < 0.56) chapterNum = 3; // Inner grooves -> Chapter 3 (1:40)

      if (chapterNum !== null) {
        ensureSoundReady();
        const ch = chapterTracks[chapterNum];
        scrubTime = ch.time;
        userHasScrubbed = true;
        if (turntableAudio) {
          try { turntableAudio.currentTime = ch.time; } catch (_) {}
        }
        if (turntablePaused) toggleTurntablePause(true);
        else {
          triggerStylusDrop();
          turntableAudio?.play().catch(() => {});
        }
        const maxScroll = Math.max(1, storyStage.offsetHeight - window.innerHeight);
        const targetY = storyStage.offsetTop + maxScroll * ch.p;
        if (lenis) lenis.scrollTo(targetY, { duration: 0.9 });
        else window.scrollTo({ top: targetY, behavior: 'smooth' });
      }
    }
  };

  vinylDisc.addEventListener('pointerup', endVinylPointer);
  vinylDisc.addEventListener('pointercancel', endVinylPointer);
}

function animateTurntable() {
  // Smooth inertial ramp for cue pause/resume + RPM mode + scratch inertia + scroll velocity boost
  const activeMode = rpmModes[rpmModeIdx];
  const targetSpeed = turntablePaused ? 0 : activeMode.rate;
  platterSpeed += (targetSpeed - platterSpeed) * 0.06;
  scratchRateBoost *= 0.88;

  if (!isScratching) {
    vinylAngle = (vinylAngle + (activeMode.spin * (platterSpeed / Math.max(0.01, activeMode.rate))) + (scrollBoost * Math.min(1, platterSpeed)) + scratchInertia + 360) % 360;
    scratchInertia *= 0.90;
  }
  scrollBoost *= 0.92;

  if (vinylDisc) {
    vinylDisc.style.transform = `rotate(${vinylAngle.toFixed(2)}deg)`;
  }
  if (platterStrobe) {
    platterStrobe.style.transform = `rotate(${vinylAngle.toFixed(2)}deg)`;
  }

  // Scroll progress through .story-stage
  if (storyStage && kiteSvg) {
    const rect = storyStage.getBoundingClientRect();
    const maxScroll = Math.max(1, storyStage.offsetHeight - window.innerHeight);
    const p = Math.max(0, Math.min(1, -rect.top / maxScroll));

    // Smooth animated S-shaped tonearm: drops onto outer groove, lifts when paused, bounces on groove jump
    if (tonearmPivot) {
      let targetArmAngle = 2; // Poised just at the record edge before reveal
      if (p >= 0.30 && p < 0.42) {
        const t = (p - 0.30) / 0.12;
        const eased = 1 - Math.pow(1 - t, 3);
        targetArmAngle = 2 + eased * 13; // Swings cleanly onto outer vinyl groove
      } else if (p >= 0.42) {
        const dur = turntableAudio && Number.isFinite(turntableAudio.duration) && turntableAudio.duration > 0
          ? turntableAudio.duration
          : 162.9;
        const activeSongTime = isScratching ? scrubTime : (turntableAudio ? turntableAudio.currentTime : 0);
        const trackP = (isScratching || userHasScrubbed)
          ? Math.max(0, Math.min(1, activeSongTime / dur))
          : Math.min(1, (p - 0.42) / 0.58);
        targetArmAngle = 15 + trackP * 11; // Tonearm tracks inward/outward with actual song position
      }
      if (turntablePaused && p >= 0.30) {
        targetArmAngle -= 3.2;
      }
      let dropLiftOffset = 0;
      if (dropPulseTimer > 0.01) {
        dropLiftOffset = -Math.sin(dropPulseTimer * Math.PI) * 5.2;
        dropPulseTimer *= 0.88;
      } else {
        dropPulseTimer = 0;
      }
      const microWobble = p >= 0.36 && !turntablePaused ? Math.sin(vinylAngle * (Math.PI / 180) * 2) * 0.16 : 0;
      curArmAngle += (targetArmAngle - curArmAngle) * 0.09;
      tonearmPivot.style.transform = `rotate(${(curArmAngle + dropLiftOffset + microWobble).toFixed(2)}deg)`;
    }

    // Nav collapses into circular logo pill when scrolling
    if (navEl) navEl.classList.toggle('collapsed', window.scrollY > 40);
    if (scrollCue) scrollCue.style.opacity = p > 0.04 ? '0' : '1';

    // KITE knockout zoom (0 -> 0.36)
    const zoomP = Math.min(1, p / 0.36);
    const scale = 1 + Math.pow(zoomP, 2.3) * 32;
    kiteSvg.style.transform = `scale(${scale})`;
    const fade = p > 0.3 ? Math.max(0, 1 - (p - 0.3) / 0.08) : 1;
    kiteLayer.style.opacity = String(fade);
    kiteLayer.style.visibility = fade <= 0.01 ? 'hidden' : 'visible';

    // 3-Chapter Vinyl Label Transitions
    const ch = p < 0.56 ? 1 : p < 0.78 ? 2 : 3;
    if (label2) label2.classList.toggle('is-active', ch >= 2);
    if (label3) label3.classList.toggle('is-active', ch >= 3);
    chapters.forEach((c) => c.classList.toggle('active', Number(c.dataset.ch) === ch));

    // Real song playback + pitch-bent speed + vinyl crackle + needle-drop cue
    const homeVisible = rect.top < window.innerHeight * 0.65 && rect.bottom > window.innerHeight * 0.35;
    const shouldPlaySong = soundEngine.isEnabled() && !document.hidden && homeVisible && p >= 0.32 && !turntablePaused;

    if (homeVisible && p >= 0.34 && !turntablePaused) soundEngine.needleDrop(true);
    else if (p < 0.28 || !homeVisible) soundEngine.needleDrop(false);
    soundEngine.setVinylLevel(shouldPlaySong ? 0.65 : 0);

    if (turntableAudio) {
      const targetVol = shouldPlaySong ? Math.min(0.82, 0.82 * Math.max(0.15, platterSpeed)) : 0;
      curTrackVol += (targetVol - curTrackVol) * 0.1;
      turntableAudio.volume = Math.max(0, Math.min(1, curTrackVol));

      // Smooth pitch-bend speed matching platter inertia + scratch velocity boost
      const desiredRate = Math.max(0.28, Math.min(2.4, platterSpeed + scratchRateBoost));
      if (Math.abs(turntableAudio.playbackRate - desiredRate) > 0.015) {
        try { turntableAudio.playbackRate = desiredRate; } catch (_) {}
      }

      if (shouldPlaySong) {
        if (turntableAudio.paused) turntableAudio.play().catch(() => {});
      } else if (!isScratching && curTrackVol < 0.015 && !turntableAudio.paused) {
        turntableAudio.pause();
      }

      if (trackTimeEl && !isScratching) {
        const dur = Number.isFinite(turntableAudio.duration) ? turntableAudio.duration : 162.9;
        trackTimeEl.textContent = `${fmtTime(turntableAudio.currentTime)} / ${fmtTime(dur)}`;
      }
    }
  }

  requestAnimationFrame(animateTurntable);
}
requestAnimationFrame(animateTurntable);

/* --- Part 1: Cinematic Intro Loader --- */
const loader = document.querySelector('#loader');
const bootLog = document.querySelector('#boot-log');
const loadPct = document.querySelector('#load-pct');
const bootSteps = [
  'INITIALIZING KERNEL...',
  'MOUNTING ARCHIVE VOLUMES...',
  'LOADING SYNÉCHEIA XP...',
  'READY.'
];
let pct = 0;
const pctTimer = setInterval(() => {
  pct = Math.min(100, pct + 5);
  if (loadPct) loadPct.textContent = `${pct}%`;
  if (bootLog) {
    const idx = Math.min(bootSteps.length - 1, Math.floor((pct / 100) * bootSteps.length));
    bootLog.textContent = bootSteps[idx];
  }
  if (pct >= 100) clearInterval(pctTimer);
}, 95);

function finishLoader() {
  clearInterval(pctTimer);
  if (loadPct) loadPct.textContent = '100%';
  loader.classList.add('done');
}
document.querySelector('#skip').onclick = finishLoader;
window.addEventListener('load', () => setTimeout(finishLoader, 2200));

/* --- Part 1: Scroll-Based Storytelling & Active Nav --- */
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('[data-reveal]').forEach((el) => revealObserver.observe(el));

const navLinks = [...document.querySelectorAll('.nav nav a')];
/* Scroll-scrubbed spiral scrapbook diary page turns (About -> What We Do) */
const diaryStage = document.querySelector('#what-we-do');
const diaryPagesList = [...document.querySelectorAll('.diary-page')];
const diaryIndicator = document.querySelector('#diary-indicator');

let lastDiaryPage = 1;
function updateSpiralDiary() {
  if (!diaryStage || !diaryPagesList.length) return;
  const rect = diaryStage.getBoundingClientRect();
  const maxScroll = Math.max(1, diaryStage.offsetHeight - window.innerHeight);
  const p = Math.max(0, Math.min(1, -rect.top / maxScroll));

  // 3 transitions across 4 pages (0->1, 1->2, 2->3)
  const totalFlips = diaryPagesList.length - 1;
  const scaled = p * totalFlips;
  const activePage = Math.min(diaryPagesList.length, Math.floor(scaled) + 1);
  if (diaryIndicator) {
    diaryIndicator.textContent = `PAGE ${String(activePage).padStart(2, '0')} / 0${diaryPagesList.length} · SCROLL TO FLIP`;
  }
  const diaryVisible = rect.top < window.innerHeight * 0.65 && rect.bottom > window.innerHeight * 0.35;
  if (diaryVisible && activePage !== lastDiaryPage) {
    soundEngine.paperFlip();
  }
  lastDiaryPage = activePage;

  diaryPagesList.forEach((page, i) => {
    if (i === diaryPagesList.length - 1) return; // Last page stays flat
    const localP = Math.max(0, Math.min(1, scaled - i));
    const angle = localP * 96;
    const opacity = localP > 0.85 ? Math.max(0, 1 - (localP - 0.85) / 0.15) : 1;
    page.style.transform = `rotateX(${angle}deg)`;
    page.style.opacity = String(opacity);
    page.style.pointerEvents = localP > 0.5 ? 'none' : 'auto';
  });
}

window.addEventListener('scroll', updateSpiralDiary, { passive: true });
if (lenis) lenis.on('scroll', updateSpiralDiary);
updateSpiralDiary();
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      const id = `#${entry.target.id}`;
      navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === id));
    }
  });
}, { rootMargin: '-40% 0px -50% 0px' });

document.querySelectorAll('main > section[id]').forEach((sec) => sectionObserver.observe(sec));

document.querySelector('.menu-toggle').onclick = () => document.querySelector('.nav').classList.toggle('open');
navLinks.forEach((a) => {
  a.addEventListener('click', (e) => {
    document.querySelector('.nav').classList.remove('open');
    const target = document.querySelector(a.getAttribute('href'));
    if (target && lenis) {
      e.preventDefault();
      lenis.scrollTo(target, { offset: -70 });
    }
  });
});

/* --- Part 1: BIOS-Style Information Page --- */
const biosOverlay = document.querySelector('#bios-overlay');
function toggleBios(force) {
  const open = typeof force === 'boolean' ? force : biosOverlay.hidden;
  biosOverlay.hidden = !open;
  soundEngine.biosBeep(open ? 820 : 540, 0.055, 0.06);
}
document.querySelector('#bios-open').onclick = () => toggleBios(true);
document.querySelector('#bios-close').onclick = () => toggleBios(false);
window.addEventListener('keydown', (e) => {
  if (e.key === 'F2') {
    e.preventDefault();
    toggleBios();
  } else if (e.key === 'Escape' && !biosOverlay.hidden) {
    toggleBios(false);
  }
});

/* --- Part 1: Fullscreen / Device Guidance --- */
const fsToggle = document.querySelector('#fs-toggle');
const guidance = document.querySelector('#device-guidance');
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}
fsToggle.onclick = toggleFullscreen;
if (window.innerWidth < 1024 && !document.fullscreenElement) {
  guidance.hidden = false;
}
document.querySelector('#guidance-fs').onclick = () => {
  toggleFullscreen();
  guidance.hidden = true;
};
document.querySelector('#guidance-dismiss').onclick = () => {
  guidance.hidden = true;
};

/* --- Part 2: Retro Computer Desktop & Interactive Project Windows --- */
const desktopApps = [
  {
    id: 'media-player',
    title: 'Windows Media Player · [GDG CRCE 70s Street Archive.avi]',
    icon: '🎞️',
    width: 560,
    x: 240,
    y: 96,
    className: 'media-player-window',
    body: `<div class="alley-player"><img src="${asset('posters/7.png')}" alt="Unplug, the final event on the alley wall"><div class="player-hud mono"><span>● CAM-01 // ALLEYWAY WALL</span><b>07&nbsp; UNPLUG</b></div></div><div class="player-controls"><span>▶</span><span>▰━━━━━━━━━━━━━━━━━━</span><span>🔊</span></div>`
  },
  {
    id: 'gdgbook',
    title: 'GDG on Campus · CRCE — Microsoft Internet Explorer',
    icon: '🌐',
    width: 720,
    x: 260,
    y: 48,
    className: 'browser-window',
    body: `<div class="ie-toolbar"><span>File&nbsp;&nbsp; Edit&nbsp;&nbsp; View&nbsp;&nbsp; Favorites&nbsp;&nbsp; Tools&nbsp;&nbsp; Help</span><div>Address&nbsp; <b>http://www.GDGCRCE.com/council/archive_2026</b>　↻</div></div><div class="gdgbook-bar"><b>the gdgbook</b><span>online now&nbsp; Welcome, GDG CRCE&nbsp; [Logout]</span></div><div class="gdgbook-layout"><aside><strong>GDG · CRCE</strong><a>my profile</a><a>members</a><a>groups</a><a>my account</a><p>HOT EVENT CHANNEL</p><small>See the latest events and meet the people who build them.</small></aside><main><div class="gdg-cover"><img src="${asset('posters/2.png')}" alt="GDG CRCE community cover"><strong>Fr. Conceicao Rodrigues College of Engineering</strong></div><h3>GDG on Campus · CRCE</h3><p class="ie-subtitle">Google Developer Groups · Bandra, Mumbai</p><div class="ie-account"><b>Account Info</b><span>Members: 24 · 8 teams</span><span>Since: January 2026</span></div><section class="ie-section"><b>Photos <small>4 albums · updated 2026</small></b><div class="ie-photo-grid">${[1,2,3,4].map((n)=>`<figure><img src="${asset(`posters/${n}.png`)}" alt="GDG CRCE community album ${n}"><figcaption>${['the council, assembled','session day','behind the scenes','after the event'][n-1]}</figcaption></figure>`).join('')}</div></section><section class="ie-section"><b>The Wall <small>3 posts</small></b><article><strong>GDG on Campus · CRCE</strong><p>all of us together</p><img src="${asset('posters/6.png')}" alt="GDG CRCE community gathering"></article><article><strong>GDG on Campus · CRCE</strong><p>council, off the clock</p><img src="${asset('posters/5.png')}" alt="GDG CRCE event moments"></article></section><section class="ie-section"><b>Videos <small>2 videos</small></b>${[1,2].map((n)=>`<article class="ie-video"><img src="${asset(`posters/${n+4}.png`)}" alt="GDG CRCE video ${n}"><span>▶<small>click to play · no sound</small></span></article>`).join('')}</section></main></div><div class="ie-status">Done <span>◉ Internet</span></div>`
  },
  {
    id: 'council',
    title: 'Council 2026-27',
    icon: '📁',
    width: 780,
    x: 180,
    y: 30,
    className: 'photo-viewer-window',
    body: `<div class="explorer-toolbar">◀ Back　▶ Forward　↑ Up　 🔍 Search　 📁 Folders</div><p class="gallery-title">Senior Council</p><div class="council-thumbnails">${Array.from({length:12},(_,i)=>`<button class="council-thumb" data-photo="${i}"><img src="${asset(`posters/${i%7+1}.png`)}" alt="GDG CRCE council album photo ${i+1}"></button>`).join('')}</div><p class="gallery-title">Junior Council</p><div class="council-thumbnails">${Array.from({length:12},(_,i)=>`<button class="council-thumb" data-photo="${i+12}"><img src="${asset(`posters/${(i+3)%7+1}.png`)}" alt="GDG CRCE junior council album photo ${i+1}"></button>`).join('')}</div><div class="photo-details" hidden></div><footer>24 objects <span>My Computer</span></footer>`
  },
  {
    id: 'readme', title: 'ReadMe.txt', icon: '📝', width: 340, x: 32, y: 120,
    body: `<p>GDG CRCE · Synécheia XP</p><p>Double-click an icon to open its archive. Scroll the gdgbook window to browse the council profile, photo wall and videos.</p>`
  },
  {
    id: 'terminal', title: 'Terminal.cmd', icon: '⌘', width: 320, x: 42, y: 190,
    body: `<div class="xp-terminal">C:\\GDG_CRCE&gt; whoami<br>gdg_on_campus_crce<br>C:\\GDG_CRCE&gt; members --count<br>24 active builders (8 teams)<br>C:\\GDG_CRCE&gt; _</div>`
  }
];

const crtScreen = document.querySelector('#crt-screen');
const iconsWrap = document.querySelector('#desktop-icons');
const windowsWrap = document.querySelector('#desktop-windows');
const tasksWrap = document.querySelector('#xp-tasks');
const startBtn = document.querySelector('#xp-start');
let topZ = 10;

// Build Start Menu
const startMenu = document.createElement('div');
startMenu.className = 'xp-start-menu';
startMenu.hidden = true;
startMenu.innerHTML = `<div class="xp-start-head">GDG CRCE · Synécheia XP</div><div class="xp-start-list"></div>`;
if (crtScreen && iconsWrap && windowsWrap && tasksWrap && startBtn) {
  crtScreen.appendChild(startMenu);
const startList = startMenu.querySelector('.xp-start-list');

startBtn.onclick = (e) => {
  e.stopPropagation();
  startMenu.hidden = !startMenu.hidden;
};
crtScreen.addEventListener('click', () => { startMenu.hidden = true; });

function focusWindow(win) {
  topZ += 1;
  win.style.zIndex = topZ;
  document.querySelectorAll('.xp-task-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.win === win.dataset.id);
  });
}

function openApp(app) {
  startMenu.hidden = true;
  let win = windowsWrap.querySelector(`.xp-window[data-id="${app.id}"]`);
  if (win) {
    win.classList.remove('minimized');
    focusWindow(win);
    return;
  }
  win = document.createElement('div');
  win.className = 'xp-window';
  if (app.className) win.classList.add(app.className);
  win.dataset.id = app.id;
  win.style.width = `${app.width}px`;
  win.style.left = `${Math.min(app.x, Math.max(10, crtScreen.clientWidth - app.width - 10))}px`;
  win.style.top = `${app.y}px`;
  win.innerHTML = `
    <div class="xp-titlebar">
      <span>${app.icon} ${app.title}</span>
      <div class="xp-controls">
        <button class="xp-min" title="Minimize">_</button>
        <button class="xp-max" title="Maximize">□</button>
        <button class="xp-close" title="Close">✕</button>
      </div>
    </div>
    <div class="xp-body">${app.body}</div>
  `;
  windowsWrap.appendChild(win);

  win.querySelectorAll('.council-thumb').forEach((thumb) => {
    thumb.onclick = () => {
      const img = thumb.querySelector('img');
      const details = win.querySelector('.photo-details');
      details.hidden = false;
      details.innerHTML = `<button type="button" aria-label="Close photo details">×</button><img src="${img.src}" alt="${img.alt}"><b>${Number(thumb.dataset.photo) < 12 ? 'Senior Council' : 'Junior Council'}</b><span>${img.alt}</span>`;
      details.querySelector('button').onclick = () => { details.hidden = true; };
    };
  });

  const taskBtn = document.createElement('button');
  taskBtn.className = 'xp-task-btn';
  taskBtn.dataset.win = app.id;
  taskBtn.textContent = `${app.icon} ${app.title}`;
  taskBtn.onclick = () => {
    if (win.classList.contains('minimized')) {
      win.classList.remove('minimized');
      focusWindow(win);
    } else if (Number(win.style.zIndex) === topZ) {
      win.classList.add('minimized');
      taskBtn.classList.remove('active');
    } else {
      focusWindow(win);
    }
  };
  tasksWrap.appendChild(taskBtn);

  win.addEventListener('mousedown', () => focusWindow(win));
  win.querySelector('.xp-min').onclick = (e) => {
    e.stopPropagation();
    win.classList.add('minimized');
    taskBtn.classList.remove('active');
  };
  win.querySelector('.xp-max').onclick = (e) => {
    e.stopPropagation();
    win.classList.toggle('maximized');
    focusWindow(win);
  };
  win.querySelector('.xp-close').onclick = (e) => {
    e.stopPropagation();
    win.remove();
    taskBtn.remove();
  };

  // Dragging
  const bar = win.querySelector('.xp-titlebar');
  bar.addEventListener('mousedown', (e) => {
    if (e.target.closest('button') || win.classList.contains('maximized')) return;
    focusWindow(win);
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = win.offsetLeft;
    const origY = win.offsetTop;
    function onMove(ev) {
      const nx = Math.max(0, Math.min(crtScreen.clientWidth - win.offsetWidth, origX + (ev.clientX - startX)));
      const ny = Math.max(0, Math.min(crtScreen.clientHeight - 68, origY + (ev.clientY - startY)));
      win.style.left = `${nx}px`;
      win.style.top = `${ny}px`;
    }
    function onUp() {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    }
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  });

  focusWindow(win);
}

desktopApps.forEach((app) => {
  const icon = document.createElement('button');
  icon.className = 'desktop-icon';
  icon.innerHTML = `<span class="icon-glyph">${app.icon}</span><span>${app.title}</span>`;
  icon.onclick = () => {
    document.querySelectorAll('.desktop-icon').forEach((i) => i.classList.remove('selected'));
    icon.classList.add('selected');
  };
  icon.ondblclick = () => openApp(app);
  iconsWrap.appendChild(icon);

  const sBtn = document.createElement('button');
  sBtn.textContent = `${app.icon} ${app.title}`;
  sBtn.onclick = () => openApp(app);
  startList.appendChild(sBtn);
});

// Match the first numbered desktop frame: the alley archive remains open in Media Player.
openApp(desktopApps[0]);
}

// Live XP tray clock
function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const el = document.querySelector('#xp-clock');
  if (el) el.textContent = `${hh}:${mm}`;
}
updateClock();
setInterval(updateClock, 30000);

/* --- Part 3: 3D Scrollable Alleyway Wall (CAM-01) --- */
const alleyStage = document.querySelector('#events');
const alleyWorld = document.querySelector('#alley-world');
const alleyWall = document.querySelector('#alley-wall');
const alleyCamera = document.querySelector('#alley-camera');
const alleyMinimap = document.querySelector('#alley-minimap');

if (alleyWall) {
  events.forEach((e, i) => {
    const poster = document.createElement('div');
    poster.className = 'alley-poster';
    poster.style.left = `${22 + i * 74}vw`;
    poster.style.backgroundImage = `url('${asset(e[2])}')`;
    alleyWall.appendChild(poster);

    if (i % 2 === 0) {
      const pipe = document.createElement('div');
      pipe.className = 'alley-pipe';
      pipe.style.left = `${16 + i * 74}vw`;
      alleyWall.appendChild(pipe);
    }
    if (i === 0 || i === 3 || i === 6) {
      const bin = document.createElement('div');
      bin.className = 'alley-bin';
      bin.style.left = `${12 + i * 74}vw`;
      alleyWall.appendChild(bin);
    }
    const beam = document.createElement('div');
    beam.className = 'alley-beam';
    beam.style.left = `${34 + i * 74}vw`;
    alleyWall.appendChild(beam);

    const grass = document.createElement('div');
    grass.className = 'alley-grass';
    grass.style.left = `${44 + i * 74}vw`;
    alleyWall.appendChild(grass);

    if (i % 2 === 1) {
      const win = document.createElement('div');
      win.className = 'alley-window';
      win.style.left = `${56 + i * 74}vw`;
      win.innerHTML = `
        <div class="win-lintel" aria-hidden="true"></div>
        <div class="win-frame" aria-hidden="true">
          <div class="win-pane"></div>
          <div class="win-pane"></div>
          <div class="win-pane"></div>
          <div class="win-pane"></div>
        </div>
        <div class="win-sill" aria-hidden="true"></div>
      `;
      alleyWall.appendChild(win);

      const ray = document.createElement('div');
      ray.className = 'alley-sunray';
      ray.style.left = `${45 + i * 74}vw`;
      let motesHtml = '';
      for (let m = 0; m < 10; m += 1) {
        const mx = 28 + ((m * 37 + i * 19) % 46);
        const my = 16 + ((m * 29 + i * 13) % 52);
        const ms = 3 + (m % 3) * 2;
        const dur = 5 + (m % 4) * 1.6;
        const delay = -((m * 1.3) % dur);
        motesHtml += `<span class="ray-mote" style="left:${mx}%;top:${my}%;width:${ms}px;height:${ms}px;animation-duration:${dur.toFixed(1)}s;animation-delay:${delay.toFixed(1)}s"></span>`;
      }
      ray.innerHTML = `
        <div class="ray-bloom"></div>
        <div class="ray-shaft s1"></div>
        <div class="ray-shaft s2"></div>
        <div class="ray-shaft s3"></div>
        ${motesHtml}
      `;
      alleyWall.appendChild(ray);

      const sidewalk = document.querySelector('.alley-sidewalk');
      if (sidewalk) {
        const pool = document.createElement('div');
        pool.className = 'alley-floor-light';
        pool.style.left = `${64 + i * 74}vw`;
        sidewalk.appendChild(pool);
      }
    }
  });

  const sidewalk = document.querySelector('.alley-sidewalk');
  if (sidewalk) {
    // Deterministic PRNG for consistent, natural stone placement
    let seed = 42079;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const frag = document.createDocumentFragment();

    // Concrete curb along wall seam
    const curb = document.createElement('div');
    curb.className = 'alley-curb';
    frag.appendChild(curb);

    // Realistic weathered 3D pavement stones (irregular flagstone / granite slabs)
    const paverCount = 46;
    for (let s = 0; s < paverCount; s += 1) {
      const slab = document.createElement('div');
      slab.className = 'alley-stepping-slab';
      const w = Math.round(126 + rand() * 88);
      const h = Math.round(74 + rand() * 34);
      const leftVw = 12 + s * 12.1 + (rand() - 0.5) * 2.2;
      const topPct = 9 + (s % 2) * 7 + (rand() - 0.5) * 5;
      const rot = (rand() - 0.5) * 6;
      const tz = (5 + rand() * 3.5).toFixed(1);
      const bright = (0.72 + rand() * 0.42).toFixed(2);
      const rad = `${Math.round(6 + rand() * 14)}px ${Math.round(4 + rand() * 12)}px ${Math.round(8 + rand() * 14)}px ${Math.round(5 + rand() * 12)}px`;
      slab.style.left = `${leftVw.toFixed(2)}vw`;
      slab.style.top = `${topPct.toFixed(1)}%`;
      slab.style.width = `${w}px`;
      slab.style.height = `${h}px`;
      slab.style.borderRadius = rad;
      slab.style.backgroundPosition = `${Math.round(rand() * 100)}% ${Math.round(rand() * 100)}%`;
      slab.style.filter = `brightness(${bright})`;
      slab.style.transform = `translateZ(${tz}px) rotate(${rot.toFixed(1)}deg)`;
      frag.appendChild(slab);
    }

    // Authentic mineral stone palette (slate, granite, warm sandstone, basalt, quartz)
    const stoneColors = [
      ['#8d8478', '#564f46'],
      ['#73706c', '#42403d'],
      ['#9c8d79', '#615648'],
      ['#645f57', '#38342f'],
      ['#a99d8b', '#6d6356'],
      ['#55534e', '#2e2c29'],
      ['#7c7666', '#4a463b']
    ];
    const shapes = [
      '58% 42% 63% 37% / 48% 55% 45% 52%',
      '45% 55% 48% 52% / 60% 42% 58% 40%',
      '66% 34% 52% 48% / 44% 62% 38% 56%',
      '52% 48% 40% 60% / 55% 46% 54% 45%'
    ];

    // Medium 3D rocks clustered naturally near curb and along the visible pathway
    for (let r = 0; r < 110; r += 1) {
      const rock = document.createElement('div');
      rock.className = 'alley-rock';
      const w = Math.round(18 + rand() * 26);
      const h = Math.round(w * (0.62 + rand() * 0.28));
      const leftVw = 10 + rand() * 556;
      const bandPick = rand();
      const edgeBand = bandPick < 0.45 ? 4 + rand() * 9 : bandPick < 0.85 ? 25 + rand() * 18 : 45 + rand() * 25;
      const [cLight, cDark] = stoneColors[Math.floor(rand() * stoneColors.length)];
      const tz = (5 + rand() * 6).toFixed(1);
      const rot = (rand() - 0.5) * 48;
      rock.style.left = `${leftVw.toFixed(2)}vw`;
      rock.style.top = `${edgeBand.toFixed(1)}%`;
      rock.style.width = `${w}px`;
      rock.style.height = `${h}px`;
      rock.style.borderRadius = shapes[Math.floor(rand() * shapes.length)];
      rock.style.background = `radial-gradient(circle at 32% 28%, ${cLight} 0%, ${cDark} 88%)`;
      rock.style.transform = `translateZ(${tz}px) rotate(${rot.toFixed(1)}deg)`;
      frag.appendChild(rock);
    }

    // Small 3D pebbles scattered across the gravel bed and between pavers
    for (let pb = 0; pb < 280; pb += 1) {
      const pebble = document.createElement('div');
      pebble.className = 'alley-pebble';
      const w = Math.round(7 + rand() * 11);
      const h = Math.round(w * (0.68 + rand() * 0.3));
      const leftVw = 10 + rand() * 558;
      const topPct = 3 + rand() * 65;
      const [cLight, cDark] = stoneColors[Math.floor(rand() * stoneColors.length)];
      const tz = (2.5 + rand() * 3.5).toFixed(1);
      const rot = (rand() - 0.5) * 90;
      pebble.style.left = `${leftVw.toFixed(2)}vw`;
      pebble.style.top = `${topPct.toFixed(1)}%`;
      pebble.style.width = `${w}px`;
      pebble.style.height = `${h}px`;
      pebble.style.borderRadius = shapes[Math.floor(rand() * shapes.length)];
      pebble.style.background = `radial-gradient(circle at 35% 30%, ${cLight} 0%, ${cDark} 92%)`;
      pebble.style.transform = `translateZ(${tz}px) rotate(${rot.toFixed(1)}deg)`;
      frag.appendChild(pebble);
    }

    // Subtle hidden #10 Messi chalk mark tucked among the pathway pebbles
    const lm10Chalk = document.createElement('button');
    lm10Chalk.type = 'button';
    lm10Chalk.className = 'alley-chalk-tag pathway-tag';
    lm10Chalk.style.left = '138vw';
    lm10Chalk.style.top = '22%';
    lm10Chalk.textContent = '#10';
    lm10Chalk.setAttribute('aria-label', 'Hidden #10 chalk mark');
    lm10Chalk.addEventListener('click', () => {
      soundEngine.playMotif([[523.25, 0, 0.14], [659.25, 0.1, 0.14], [783.99, 0.2, 0.32]]);
      showEggToast('ENCARA MESSI! Ankara Messi, Messi, Messi... GOAL!', 'messi-chalk');
    });
    frag.appendChild(lm10Chalk);

    // Subtle hidden brick + Tamil cinema chalk tags on the 3D brick wall
    if (alleyWall) {
      const secretBrick = document.createElement('button');
      secretBrick.type = 'button';
      secretBrick.className = 'alley-secret-brick';
      secretBrick.style.left = '164vw';
      secretBrick.style.bottom = '20vh';
      secretBrick.setAttribute('aria-label', 'Loose brick on alleyway wall');
      secretBrick.addEventListener('click', () => {
        secretBrick.classList.toggle('is-pushed');
        soundEngine.wrenchClang();
        showEggToast('Contractor Nesamani: "Enna koduma sir idhu!"', 'nesamani-brick');
      });
      alleyWall.appendChild(secretBrick);

      [
        ['LEO', '88vw', 'Enna mass da! · LCU Confirmed.', 'lcu-leo'],
        ['L.C.U', '242vw', 'Once upon a time, there lived a ghost...', 'lcu-tag'],
        ['SUPERSTAR', '374vw', 'One & only Thalaivar!', 'superstar-tag']
      ].forEach(([text, left, msg, id]) => {
        const tag = document.createElement('button');
        tag.type = 'button';
        tag.className = 'alley-chalk-tag';
        tag.style.left = left;
        tag.style.bottom = '3vh';
        tag.textContent = text;
        tag.addEventListener('click', () => {
          soundEngine.biosBeep(780, 0.04, 0.05);
          showEggToast(msg, id);
        });
        alleyWall.appendChild(tag);
      });
    }

    sidewalk.appendChild(frag);
  }

  ['KITE', 'SYNÉCHEIA', 'ARCHIVE'].forEach((word, idx) => {
    const tag = document.createElement('div');
    tag.className = 'alley-graffiti';
    tag.textContent = word;
    tag.style.left = `${62 + idx * 148}vw`;
    alleyWall.appendChild(tag);
  });
}

let targetTiltX = 0;
let targetTiltY = 0;
let curTiltX = 0;
let curTiltY = 0;

window.addEventListener('mousemove', (e) => {
  const nx = (e.clientX / window.innerWidth) * 2 - 1;
  const ny = (e.clientY / window.innerHeight) * 2 - 1;
  targetTiltY = nx * 16;   // look left/right
  targetTiltX = -ny * 13;  // tilt head up/down
}, { passive: true });

function updateAlleyWall() {
  if (alleyStage && alleyWorld) {
    const rect = alleyStage.getBoundingClientRect();
    const maxScroll = Math.max(1, alleyStage.offsetHeight - window.innerHeight);
    const p = Math.max(0, Math.min(1, -rect.top / maxScroll));

    const maxPanVw = 460;
    alleyWorld.style.transform = `translate3d(${-p * maxPanVw}vw, 0, 0)`;

    const idx = Math.min(events.length - 1, Math.floor(p * events.length));
    const ev = events[idx];
    document.querySelector('#event-number').textContent = String(idx + 1).padStart(2, '0');
    document.querySelector('#event-title').textContent = ev[0];
    document.querySelector('#event-desc').textContent = ev[1].toUpperCase();
    if (alleyMinimap) {
      alleyMinimap.style.backgroundImage = `url('${asset(ev[2])}')`;
    }
    const alleyVisible = rect.top < window.innerHeight * 0.6 && rect.bottom > window.innerHeight * 0.4;
    soundEngine.setAlleyLevel(alleyVisible ? 1 : 0);
  }

  curTiltX += (targetTiltX - curTiltX) * 0.08;
  curTiltY += (targetTiltY - curTiltY) * 0.08;
  if (alleyWall) {
    // Keep brick wall background 100% static (no per-frame repaint flicker).
    // Animate only the compositor-friendly volumetric sunlight shafts & floor pools.
    const vw = Math.max(1, window.innerWidth);
    const rays = alleyWall.querySelectorAll('.alley-sunray');
    const pools = document.querySelectorAll('.alley-sidewalk .alley-floor-light');
    rays.forEach((ray, i) => {
      const rRect = ray.getBoundingClientRect();
      const relX = Math.max(-1.5, Math.min(1.5, (rRect.left + rRect.width * 0.5 - vw * 0.5) / (vw * 0.5)));
      const angle = -13 + curTiltY * 0.48 - relX * 3.8;
      const scaleY = Math.max(0.9, Math.min(1.12, 1 - curTiltX * 0.008));
      const sheen = Math.max(0.55, Math.min(1.0, 0.88 - Math.abs(relX) * 0.14 + curTiltX * 0.006));

      ray.style.transform = `translate3d(${(curTiltY * 1.4).toFixed(1)}px, 0, 46px) rotate(${angle.toFixed(2)}deg) scaleY(${scaleY.toFixed(3)})`;
      ray.style.opacity = sheen.toFixed(2);

      const pool = pools[i];
      if (pool) {
        const shiftX = curTiltY * 3.4 - relX * 20;
        const scalePool = Math.max(0.88, Math.min(1.2, 1 + Math.abs(curTiltY) * 0.01));
        pool.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${(curTiltX * 0.7).toFixed(1)}px, 9px) scaleX(${scalePool.toFixed(2)})`;
        pool.style.opacity = Math.max(0.45, Math.min(0.95, sheen * 0.9)).toFixed(2);
      }
    });
  }
  if (alleyCamera) {
    alleyCamera.style.transform = `translate3d(${-curTiltY * 1.4}px, ${curTiltX * 1.4}px, 0) rotateX(${curTiltX}deg) rotateY(${curTiltY}deg)`;
  }
  requestAnimationFrame(updateAlleyWall);
}
requestAnimationFrame(updateAlleyWall);

/* --- Part 4: Team Directory, Social Wall, Photo Archive & Video Showcase Player --- */
const mediaModal = document.createElement('div');
mediaModal.className = 'media-modal';
mediaModal.hidden = true;
mediaModal.innerHTML = `
  <div class="media-modal-box">
    <div class="media-modal-head mono">
      <span id="media-modal-title">MEDIA_VIEWER</span>
      <button id="media-modal-close">[ESC] CLOSE</button>
    </div>
    <div id="media-modal-body"></div>
  </div>
`;
document.body.appendChild(mediaModal);
document.querySelector('#media-modal-close').onclick = () => { mediaModal.hidden = true; };
mediaModal.onclick = (e) => { if (e.target === mediaModal) mediaModal.hidden = true; };

function openMediaModal(title, html) {
  document.querySelector('#media-modal-title').textContent = title;
  document.querySelector('#media-modal-body').innerHTML = html;
  mediaModal.hidden = false;
}

let teamFilter = 'All';
let likeCount = 142;
const panel = document.querySelector('#social-panel');

function renderMemberGrid() {
  const filtered = members.filter((m) => {
    if (teamFilter === 'Senior') return m[1].includes('Senior');
    if (teamFilter === 'Junior') return m[1].includes('Junior');
    return true;
  });
  return filtered.map((m) => `
    <article class="member-card">
      <div style="width:100%;aspect-ratio:1;background:#d2cfc7;display:grid;place-items:center;font-family:var(--mono);font-size:18px;color:#555">${m[0].replace('Role ', '#')}</div>
      <b>${m[0]}</b>
      <small>${m[1]}</small>
    </article>
  `).join('');
}

function renderTab(name) {
  if (!panel) return;
  document.querySelectorAll('.social-tabs button').forEach((b) => b.classList.toggle('selected', b.dataset.tab === name));
  if (name === 'Posts') {
    panel.innerHTML = `
      <article class="feed-post">
        <h3>GDG CRCE <small>✓ · Pinned post</small></h3>
        <small>Posted by GDG CRCE · before the year begins</small>
        <p>The team behind it all. GDG on Campus · GDG CRCE 25–26 & 26–27, together before the year begins. 🚀</p>
        <div class="post-image" style="background-image:url('${asset('posters/1.png')}')"></div>
        <div class="post-actions">
          <button id="like-btn" style="background:none;border:0;cursor:pointer;padding:0;color:inherit">👍 Like (${likeCount})</button>
          <span>♡ Comment</span>
          <span>↗ Share</span>
        </div>
      </article>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:16px">
        <h3 style="margin:0">Meet the council</h3>
        <div class="team-filters">
          ${['All', 'Senior', 'Junior'].map((f) => `<button class="${teamFilter === f ? 'active' : ''}" data-filter="${f}">${f}</button>`).join('')}
        </div>
      </div>
      <div class="member-grid" id="member-grid">${renderMemberGrid()}</div>
    `;
    document.querySelector('#like-btn').onclick = () => {
      likeCount += 1;
      document.querySelector('#like-btn').textContent = `👍 Like (${likeCount})`;
    };
    panel.querySelectorAll('.team-filters button').forEach((btn) => {
      btn.onclick = () => {
        teamFilter = btn.dataset.filter;
        renderTab('Posts');
      };
    });
  } else if (name === 'About') {
    panel.innerHTML = '<article class="feed-post"><h3>GDG CRCE · Verified Group ✓</h3><p>A student-led developer community at Fr. C. Rodrigues College of Engineering, Mumbai. We learn, build and share together.</p><p>24 members · 8 teams<br>11 senior council · 13 junior council<br>Member since January 2026</p></article>';
  } else if (name === 'Photos') {
    const albums = ['the council, assembled', 'session day', 'behind the scenes', 'after the event'];
    panel.innerHTML = `<h3>Photos · 4 albums</h3><div class="member-grid">${albums.map((x, i) => `<article class="member-card photo-album" data-idx="${i}" style="cursor:pointer"><img loading="lazy" src="${asset(`posters/${i + 1}.png`)}" alt="${x}"><b>${x}</b></article>`).join('')}</div>`;
    panel.querySelectorAll('.photo-album').forEach((card) => {
      card.onclick = () => {
        const idx = Number(card.dataset.idx);
        openMediaModal(`ALBUM // ${albums[idx].toUpperCase()}`, `<img src="${asset(`posters/${idx + 1}.png`)}" alt="${albums[idx]}">`);
      };
    });
  } else {
    panel.innerHTML = `
      <article class="feed-post">
        <h3>Videos · council, off the clock</h3>
        <div class="post-image video-trigger" data-title="COUNCIL OFF THE CLOCK" data-poster="posters/2.png" style="background-image:url('${asset('posters/2.png')}');cursor:pointer;display:grid;place-items:center;color:#fff;font-size:32px;text-shadow:0 2px 10px #000">▶</div>
        <p>▶ Click to open Video Showcase Player</p>
        <h3>Behind the scenes</h3>
        <div class="post-image video-trigger" data-title="BEHIND THE SCENES" data-poster="posters/3.png" style="background-image:url('${asset('posters/3.png')}');cursor:pointer;display:grid;place-items:center;color:#fff;font-size:32px;text-shadow:0 2px 10px #000">▶</div>
      </article>
    `;
    panel.querySelectorAll('.video-trigger').forEach((v) => {
      v.onclick = () => {
        openMediaModal(`PLAYER // ${v.dataset.title}`, `<img src="${asset(v.dataset.poster)}" alt="${v.dataset.title}"><p class="mono" style="margin-top:10px;color:#aaa">RETRO SHOWCASE PLAYER · STREAM READY</p>`);
      };
    });
  }
}
if (panel) {
  renderTab('Posts');
  document.querySelectorAll('.social-tabs button').forEach((b) => { b.onclick = () => renderTab(b.dataset.tab); });
}

/* --- CRT Power-Off Collapse when scrolling past #desktop --- */
const desktopSec = document.querySelector('#desktop');
if (desktopSec && crtScreen) {
  const powerObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting && entry.boundingClientRect.top < 0) {
        crtScreen.classList.add('powering-off');
      } else if (entry.isIntersecting) {
        crtScreen.classList.remove('powering-off');
      }
    });
  }, { threshold: 0.1 });
  powerObserver.observe(desktopSec);
}

/* --- XP Desktop Choreography Controller --- */
const xpStage = document.querySelector('#desktop');
const xpBg = document.querySelector('#xp-desktop-bg');
const winWmp = document.querySelector('#win-wmp');
const winKitebook = document.querySelector('#win-kitebook');
const winCouncil = document.querySelector('#win-council');
const winTerminal = document.querySelector('#win-terminal');
const winReadme = document.querySelector('#win-readme');
const winPaint = document.querySelector('#win-paint');
const winShutdown = document.querySelector('#win-shutdown');
const safeTurnoff = document.querySelector('#safe-turnoff');
const crtBeam = document.querySelector('#crt-beam');
const heavenLight = document.querySelector('#heaven-light');
const heavenCore = heavenLight?.querySelector('.heaven-core');
const heavenRays = heavenLight?.querySelector('.heaven-rays');
const biosPageSection = document.querySelector('#contact');
const xpCouncilGrid = document.querySelector('#xp-council-grid');

/* --- Rich Council 2026-27 Roster with Avatars, Domains & Social Badges --- */
const councilRoster = [
  { name: 'Aarav Mehta', post: 'Chairperson', council: 'Senior Council', domain: 'Leadership', campus: 'SRM Ramapuram', color: '#1d4ed8', about: 'Leading vision, partnerships, and cross-team builds across campus.', gh: 'aaravmehta', li: 'aaravmehta', ig: 'aarav.kite' },
  { name: 'Diya Nair', post: 'Vice Chairperson', council: 'Senior Council', domain: 'Leadership', campus: 'SRM Ramapuram', color: '#7c3aed', about: 'Turning community ideas into consistent shipping cycles.', gh: 'diyanair', li: 'diyanair', ig: 'diya.kite' },
  { name: 'Rohan Iyer', post: 'Head of Operations', council: 'Senior Council', domain: 'Events', campus: 'SRM Ramapuram', color: '#0f766e', about: 'Logistics, stage flow, and making every flagship event run like clockwork.', gh: 'rohaniyer', li: 'rohaniyer', ig: 'rohan.kite' },
  { name: 'Meera Krishnan', post: 'Technical Lead', council: 'Senior Council', domain: 'Technical', campus: 'SRM Ramapuram', color: '#0369a1', about: 'Full-stack, cloud native, and mentoring first-time open-source contributors.', gh: 'meerakrishnan', li: 'meerakrishnan', ig: 'meera.dev' },
  { name: 'Kabir Verma', post: 'Design Lead', council: 'Senior Council', domain: 'Design', campus: 'SRM Ramapuram', color: '#be185d', about: 'Crafting visual systems, posters, motion, and accessible interfaces.', gh: 'kabirverma', li: 'kabirverma', ig: 'kabir.design' },
  { name: 'Ananya Rao', post: 'Outreach Lead', council: 'Senior Council', domain: 'Outreach', campus: 'SRM Ramapuram', color: '#c2410c', about: 'Building bridges with alumni, founders, and partner tech communities.', gh: 'ananyarao', li: 'ananyarao', ig: 'ananya.kite' },
  { name: 'Siddharth Menon', post: 'Joint Technical Lead', council: 'Senior Council', domain: 'Technical', campus: 'SRM Ramapuram', color: '#15803d', about: 'Systems, AI prototypes, and late-night debugging sessions.', gh: 'siddharthmenon', li: 'siddharthmenon', ig: 'sid.builds' },
  { name: 'Priya Subramanian', post: 'PR & Media Lead', council: 'Senior Council', domain: 'Outreach', campus: 'SRM Ramapuram', color: '#a21caf', about: 'Storytelling, reels, and documenting every chapter of Synécheia.', gh: 'priyasub', li: 'priyasub', ig: 'priya.media' },
  { name: 'Vikram Deshmukh', post: 'Technical Associate', council: 'Junior Council', domain: 'Technical', campus: 'SRM Ramapuram', color: '#2563eb', about: 'Frontend animations, WebGL experiments, and hackathon prototyping.', gh: 'vikramd', li: 'vikramd', ig: 'vikram.kite' },
  { name: 'Neha Kapoor', post: 'Events Coordinator', council: 'Junior Council', domain: 'Events', campus: 'SRM Ramapuram', color: '#0d9488', about: 'Coordinating speaker tracks, registrations, and jam nights.', gh: 'nehakapoor', li: 'nehakapoor', ig: 'neha.events' },
  { name: 'Ishaan Kulkarni', post: 'Design Associate', council: 'Junior Council', domain: 'Design', campus: 'SRM Ramapuram', color: '#db2777', about: 'Typography, brand assets, and retro-inspired UI art.', gh: 'ishaank', li: 'ishaank', ig: 'ishaan.ui' },
  { name: 'Tanvi Sharma', post: 'Outreach Associate', council: 'Junior Council', domain: 'Outreach', campus: 'SRM Ramapuram', color: '#ea580c', about: 'Campus engagement, social walls, and welcoming every new batch.', gh: 'tanvisharma', li: 'tanvisharma', ig: 'tanvi.kite' }
];

const initialsOf = (name) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
let activeCouncilDomain = 'All';

function renderCouncilGrid(domain = activeCouncilDomain) {
  if (!xpCouncilGrid) return;
  activeCouncilDomain = domain;
  const filtered = domain === 'All' ? councilRoster : councilRoster.filter((m) => m.domain === domain);
  const senior = filtered.filter((m) => m.council === 'Senior Council');
  const junior = filtered.filter((m) => m.council === 'Junior Council');
  const makeSection = (list, label) => {
    if (!list.length) return '';
    return `
      <h3>${label} (${list.length})</h3>
      <div class="xp-c-grid">
        ${list.map((m) => {
          const idx = councilRoster.indexOf(m);
          return `<button type="button" class="xp-c-tile" data-idx="${idx}">
            <span class="xp-c-avatar" style="background:${m.color}">${initialsOf(m.name)}</span>
            <b>${m.name}</b>
            <small>${m.post}</small>
          </button>`;
        }).join('')}
      </div>
    `;
  };
  xpCouncilGrid.innerHTML = makeSection(senior, 'Senior Council') + makeSection(junior, 'Junior Council') || '<p style="font-size:12px;color:#666">No members in this filter.</p>';

  const tiles = [...xpCouncilGrid.querySelectorAll('.xp-c-tile')];
  const selectMember = (tile, fromUser = false) => {
    const m = councilRoster[Number(tile.dataset.idx)];
    if (!m) return;
    if (fromUser) soundEngine.xpClick();
    tiles.forEach((t) => t.classList.remove('active'));
    tile.classList.add('active');
    const av = document.querySelector('#detail-avatar');
    if (av) {
      av.textContent = initialsOf(m.name);
      av.style.background = m.color;
    }
    document.querySelector('#detail-name').textContent = m.name;
    document.querySelector('#detail-post').textContent = m.post;
    document.querySelector('#d-name').textContent = m.name;
    document.querySelector('#d-post').textContent = m.post;
    document.querySelector('#d-council').textContent = m.council;
    document.querySelector('#d-domain').textContent = m.domain;
    document.querySelector('#d-class').textContent = m.campus;
    document.querySelector('#d-about').textContent = m.about;
    const gh = document.querySelector('#d-github');
    const li = document.querySelector('#d-linkedin');
    const ig = document.querySelector('#d-instagram');
    if (gh) gh.href = `https://github.com/${m.gh}`;
    if (li) li.href = `https://linkedin.com/in/${m.li}`;
    if (ig) ig.href = `https://instagram.com/${m.ig}`;
  };
  tiles.forEach((tile) => {
    tile.addEventListener('click', (e) => selectMember(tile, Boolean(e?.isTrusted)));
  });
  if (tiles[0]) selectMember(tiles[0], false);
}

renderCouncilGrid('All');
document.querySelectorAll('#council-filters .c-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    soundEngine.xpClick();
    document.querySelectorAll('#council-filters .c-pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    renderCouncilGrid(pill.dataset.domain);
  });
});
document.querySelector('#council-refresh-btn')?.addEventListener('click', () => {
  soundEngine.xpClick();
  renderCouncilGrid(activeCouncilDomain);
});

function setWinState(el, visible, scaleVal = 1) {
  if (!el) return;
  el.style.opacity = visible ? '1' : '0';
  el.style.pointerEvents = visible ? 'auto' : 'none';
  el.style.transform = `scale(${scaleVal}) translateY(${(1 - scaleVal) * 45}vh)`;
}

/* --- Events Section WMP Window Controls --- */
const eventsWmpFrame = document.querySelector('#events .wmp-frame');
if (eventsWmpFrame) {
  const scrollToTarget = (selector) => {
    const target = document.querySelector(selector);
    if (!target) return;
    if (lenis) lenis.scrollTo(target);
    else target.scrollIntoView({ behavior: 'smooth' });
  };
  eventsWmpFrame.querySelector('.xp-min')?.addEventListener('click', () => scrollToTarget('#desktop'));
  eventsWmpFrame.querySelector('.xp-close')?.addEventListener('click', () => scrollToTarget('#contact'));
  const eventsMaxBtn = eventsWmpFrame.querySelector('.xp-max');
  eventsMaxBtn?.addEventListener('click', () => {
    const isMax = eventsWmpFrame.classList.toggle('maximized');
    eventsMaxBtn.setAttribute('aria-label', isMax ? 'Restore' : 'Maximize');
  });
}

/* --- Interactive XP Desktop Windows, Taskbar Tabs, Draggable Titlebars & Desktop Icons --- */
const xpWins = {
  wmp: { el: winWmp, tab: document.querySelector('#tb-wmp'), manualState: null, maximized: false, dynamicTab: false },
  kitebook: { el: winKitebook, tab: document.querySelector('#tb-kitebook'), manualState: null, maximized: false, dynamicTab: false },
  council: { el: winCouncil, tab: document.querySelector('#tb-council'), manualState: null, maximized: false, dynamicTab: false },
  terminal: { el: winTerminal, tab: document.querySelector('#tb-terminal'), manualState: 'closed', maximized: false, dynamicTab: true },
  readme: { el: winReadme, tab: document.querySelector('#tb-readme'), manualState: 'closed', maximized: false, dynamicTab: true },
  paint: { el: winPaint, tab: document.querySelector('#tb-paint'), manualState: 'closed', maximized: false, dynamicTab: true }
};
const xpDesktopIcons = [...document.querySelectorAll('.xp-d-icon[data-win]')];
const xpStartBtn = document.querySelector('#xp-start-btn');
const xpStartMenu = document.querySelector('#xp-start-menu');
const xpClockBtn = document.querySelector('#xp-clock');
const xpCalendar = document.querySelector('#xp-calendar');
const xpBalloon = document.querySelector('#xp-balloon');
let xpWinTopZ = 10;
let activeXpWinKey = null;
let manualOverrideP = null;
let currentXpP = 0;
let balloonShown = false;

function toggleXpStartMenu(force) {
  if (!xpStartMenu || !xpStartBtn) return;
  const open = typeof force === 'boolean' ? force : xpStartMenu.hidden;
  xpStartMenu.hidden = !open;
  xpStartBtn.setAttribute('aria-expanded', String(open));
  if (open && xpCalendar) {
    xpCalendar.hidden = true;
    xpClockBtn?.setAttribute('aria-expanded', 'false');
  }
}

function toggleXpCalendar(force) {
  if (!xpCalendar || !xpClockBtn) return;
  const open = typeof force === 'boolean' ? force : xpCalendar.hidden;
  xpCalendar.hidden = !open;
  xpClockBtn.setAttribute('aria-expanded', String(open));
  if (open) {
    renderXpCalendar();
    toggleXpStartMenu(false);
    if (xpBalloon) xpBalloon.hidden = true;
  }
}

function isXpWinVisible(key) {
  const w = xpWins[key];
  return Boolean(w?.el && w.el.style.opacity === '1');
}

function syncTaskbarActive(activeKey) {
  activeXpWinKey = activeKey;
  Object.entries(xpWins).forEach(([key, w]) => {
    if (!w.tab) return;
    const isActive = key === activeKey && isXpWinVisible(key);
    w.tab.classList.toggle('active', isActive);
    w.tab.setAttribute('aria-pressed', String(isActive));
  });
}

function focusXpWin(key) {
  const w = xpWins[key];
  if (!w?.el) return;
  xpWinTopZ += 1;
  w.el.style.zIndex = String(xpWinTopZ);
  syncTaskbarActive(key);
  if (key === 'terminal') {
    setTimeout(() => document.querySelector('#term-input')?.focus({ preventScroll: true }), 40);
  }
}

function focusTopVisibleXpWin() {
  let bestKey = null;
  let bestZ = -Infinity;
  Object.entries(xpWins).forEach(([key, w]) => {
    if (!isXpWinVisible(key)) return;
    const z = Number(w.el.style.zIndex) || 6;
    if (z >= bestZ) {
      bestZ = z;
      bestKey = key;
    }
  });
  syncTaskbarActive(bestKey);
}

function openXpWin(key) {
  const w = xpWins[key];
  if (!w?.el) return;
  toggleXpStartMenu(false);
  const wasVisible = isXpWinVisible(key);
  w.manualState = 'open';
  if (w.dynamicTab && w.tab) w.tab.hidden = false;
  manualOverrideP = currentXpP;
  setWinState(w.el, true, 1);
  focusXpWin(key);
  if (!wasVisible) soundEngine.xpOpen();
  else soundEngine.xpClick();
}

function minimizeXpWin(key) {
  const w = xpWins[key];
  if (!w?.el) return;
  w.manualState = 'minimized';
  manualOverrideP = currentXpP;
  setWinState(w.el, false, 0.08);
  focusTopVisibleXpWin();
  soundEngine.xpMinimize();
}

function closeXpWin(key) {
  const w = xpWins[key];
  if (!w?.el) return;
  w.manualState = 'closed';
  w.maximized = false;
  w.el.classList.remove('maximized');
  w.el.querySelector('.xp-max')?.setAttribute('aria-label', 'Maximize');
  if (w.dynamicTab && w.tab) w.tab.hidden = true;
  manualOverrideP = currentXpP;
  setWinState(w.el, false, 0.88);
  focusTopVisibleXpWin();
  soundEngine.xpClose();
}

function toggleMaximizeXpWin(key) {
  const w = xpWins[key];
  if (!w?.el) return;
  if (!isXpWinVisible(key)) openXpWin(key);
  w.maximized = !w.maximized;
  w.el.classList.toggle('maximized', w.maximized);
  w.el.querySelector('.xp-max')?.setAttribute('aria-label', w.maximized ? 'Restore' : 'Maximize');
  focusXpWin(key);
  soundEngine.xpClick();
}

function triggerXpShutdown() {
  toggleXpStartMenu(false);
  toggleXpCalendar(false);
  if (xpBalloon) xpBalloon.hidden = true;
  manualOverrideP = null;
  Object.values(xpWins).forEach((w) => {
    w.manualState = w.dynamicTab ? 'closed' : null;
    if (w.dynamicTab && w.tab) w.tab.hidden = true;
  });
  if (!xpStage) return;
  const maxScroll = Math.max(1, xpStage.offsetHeight - window.innerHeight);
  const targetY = xpStage.offsetTop + maxScroll * 0.86;
  soundEngine.xpShutdown(false);
  if (lenis) lenis.scrollTo(targetY, { duration: 1.4 });
  else window.scrollTo({ top: targetY, behavior: 'smooth' });
}

Object.entries(xpWins).forEach(([key, w]) => {
  if (!w.el) return;
  w.el.addEventListener('mousedown', () => focusXpWin(key));
  w.el.querySelector('.xp-min')?.addEventListener('click', (e) => {
    e.stopPropagation();
    minimizeXpWin(key);
  });
  w.el.querySelector('.xp-max')?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMaximizeXpWin(key);
  });
  w.el.querySelector('.xp-close')?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeXpWin(key);
  });
  w.tab?.addEventListener('click', () => {
    if (isXpWinVisible(key) && activeXpWinKey === key) {
      minimizeXpWin(key);
    } else {
      openXpWin(key);
    }
  });

  // Draggable window titlebar
  const titlebar = w.el.querySelector('.wmp-titlebar');
  if (titlebar) {
    titlebar.addEventListener('mousedown', (e) => {
      if (e.target.closest('button') || w.maximized || !xpBg) return;
      focusXpWin(key);
      const startX = e.clientX;
      const startY = e.clientY;
      const bgRect = xpBg.getBoundingClientRect();
      const winRect = w.el.getBoundingClientRect();
      const origLeft = winRect.left - bgRect.left;
      const origTop = winRect.top - bgRect.top;
      const origW = winRect.width;
      const origH = winRect.height;

      w.el.classList.add('is-dragging');
      w.el.style.width = `${origW}px`;
      w.el.style.height = `${origH}px`;
      w.el.style.right = 'auto';
      w.el.style.bottom = 'auto';
      w.el.style.left = `${origLeft}px`;
      w.el.style.top = `${origTop}px`;

      function onMove(ev) {
        const nx = Math.max(-origW + 120, Math.min(bgRect.width - 80, origLeft + (ev.clientX - startX)));
        const ny = Math.max(0, Math.min(bgRect.height - 68, origTop + (ev.clientY - startY)));
        w.el.style.left = `${nx}px`;
        w.el.style.top = `${ny}px`;
      }
      function onUp() {
        w.el.classList.remove('is-dragging');
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }
});

// Desktop Icons
xpDesktopIcons.forEach((icon) => {
  icon.addEventListener('click', (e) => {
    e.stopPropagation();
    xpDesktopIcons.forEach((item) => item.classList.remove('selected'));
    icon.classList.add('selected');
    openXpWin(icon.dataset.win);
  });
});

// Start Menu Wiring
xpStartBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  soundEngine.xpClick();
  toggleXpStartMenu();
});
xpStartMenu?.querySelectorAll('[data-open]').forEach((btn) => {
  btn.addEventListener('click', () => openXpWin(btn.dataset.open));
});
xpStartMenu?.querySelectorAll('[data-jump]').forEach((btn) => {
  btn.addEventListener('click', () => {
    soundEngine.xpClick();
    toggleXpStartMenu(false);
    const target = document.querySelector(btn.dataset.jump);
    if (!target) return;
    if (lenis) lenis.scrollTo(target, { offset: -20 });
    else target.scrollIntoView({ behavior: 'smooth' });
  });
});
document.querySelector('#sm-bios')?.addEventListener('click', () => {
  toggleXpStartMenu(false);
  toggleBios(true);
});
document.querySelector('#sm-shutdown')?.addEventListener('click', triggerXpShutdown);

// System Tray Clock, Calendar Popup & Welcome Balloon
xpClockBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  soundEngine.xpClick();
  toggleXpCalendar();
});
document.querySelector('#balloon-close')?.addEventListener('click', () => {
  if (xpBalloon) xpBalloon.hidden = true;
  soundEngine.xpClick();
});

function renderXpCalendar() {
  const calGrid = document.querySelector('#cal-grid');
  const calMY = document.querySelector('#cal-month-year');
  const calToday = document.querySelector('#cal-today');
  const calTime = document.querySelector('#cal-live-time');
  const calFlavor = document.querySelector('#cal-flavor');
  if (!calGrid) return;
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = now.getDate();
  const hr = now.getHours();
  const min = now.getMinutes();
  if (calMY) calMY.textContent = now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  if (calToday) calToday.textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
  if (calTime) calTime.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

  if (calFlavor) {
    let flavorMsg = '';
    if (hr === 10 && min === 10) flavorMsg = 'ENCARA MESSI · 10:10';
    else if (hr === 13 && min === 37) flavorMsg = 'LEET TIME · 13:37';
    else if (hr >= 1 && hr <= 4) flavorMsg = 'Peak debugging hours ☕';
    calFlavor.textContent = flavorMsg;
    calFlavor.hidden = !flavorMsg;
    if (flavorMsg === 'ENCARA MESSI · 10:10') showEggToast('ENCARA MESSI! It is 10:10.', 'clock-1010');
  }

  const firstDay = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  let html = '';
  for (let i = 0; i < firstDay; i += 1) html += '<span></span>';
  for (let d = 1; d <= daysInMonth; d += 1) {
    html += `<span class="${d === today ? 'today' : ''}">${d}</span>`;
  }
  calGrid.innerHTML = html;
}
setInterval(() => {
  if (xpCalendar && !xpCalendar.hidden) {
    const calTime = document.querySelector('#cal-live-time');
    if (calTime) calTime.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  }
}, 1000);

xpBg?.addEventListener('click', (e) => {
  if (!e.target.closest('.xp-d-icon')) {
    xpDesktopIcons.forEach((item) => item.classList.remove('selected'));
  }
  if (!e.target.closest('#xp-start-menu') && !e.target.closest('#xp-start-btn')) {
    toggleXpStartMenu(false);
  }
  if (!e.target.closest('#xp-calendar') && !e.target.closest('#xp-clock')) {
    toggleXpCalendar(false);
  }
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    toggleXpStartMenu(false);
    toggleXpCalendar(false);
  }
});

/* --- Live IE Browser (the kitebook / events / archive / 404) --- */
const ieInput = document.querySelector('#ie-url-input');
const ieGoBtn = document.querySelector('#ie-go-btn');
const ieViewport = document.querySelector('#ie-viewport');
let kitebookPosts = [
  { author: 'KITE · SRM Ramapuram', action: 'wrote on the wall', text: 'all of us together · building Synécheia XP for 2026–27 🚀', img: asset('posters/1.png'), likes: 42 },
  { author: 'KITE · SRM Ramapuram', action: 'posted a video', text: 'council, off the clock — highlights from our latest sprint.', img: asset('posters/2.png'), likes: 29 }
];

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function navigateIe(rawRoute) {
  if (!ieViewport) return;
  const cleaned = String(rawRoute || '').trim().toLowerCase().replace(/^https?:\/\/(www\.)?kite-srm\.com\/?/, '').replace(/^\/+|\/+$/g, '');
  let route = cleaned;
  if (!route || route === 'home' || route.includes('kitebook')) route = 'kitebook';
  else if (route.includes('event')) route = 'events';
  else if (route.includes('archive')) route = 'archive';
  else if (route.includes('shield')) route = 'shield';
  else if (route.includes('lm10') || route.includes('worldcup')) route = 'lm10';
  else route = '404';

  if (ieInput) {
    ieInput.value = route === '404'
      ? (String(rawRoute || '').trim() || 'http://www.kite-srm.com/404')
      : `http://www.kite-srm.com/${route}`;
  }

  if (route === 'kitebook') {
    ieViewport.innerHTML = `
      <div class="gdgbook-nav">
        <strong>the<b>kitebook</b></strong>
        <span>online now · Welcome, KITE [ SRM Ramapuram ]</span>
      </div>
      <form class="ie-composer" id="ie-wall-form">
        <input type="text" id="ie-wall-input" placeholder="Write something on the kitebook wall..." maxlength="140" autocomplete="off">
        <button type="submit">Post</button>
      </form>
      <div class="gdgbook-wall-head">▾ The Wall <span>${kitebookPosts.length} posts</span></div>
      ${kitebookPosts.map((post, idx) => `
        <div class="gdgbook-post">
          <p><b>${escapeHtml(post.author)}</b> ${escapeHtml(post.action)}</p>
          <p>${escapeHtml(post.text)}</p>
          ${post.img ? `<div class="gdgbook-photo" style="background-image:url('${post.img}')"></div>` : ''}
          <button type="button" class="ie-like-btn" data-like-idx="${idx}">👍 Like (${post.likes})</button>
        </div>
      `).join('')}
    `;
    ieViewport.querySelector('#ie-wall-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = ieViewport.querySelector('#ie-wall-input');
      const txt = inp?.value.trim();
      if (!txt) return;
      soundEngine.xpClick();
      kitebookPosts.unshift({ author: 'Guest Visitor', action: 'wrote on the wall', text: txt, img: '', likes: 1 });
      navigateIe('kitebook');
    });
    ieViewport.querySelectorAll('.ie-like-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.likeIdx);
        kitebookPosts[idx].likes += 1;
        btn.textContent = `👍 Like (${kitebookPosts[idx].likes})`;
        soundEngine.xpClick();
      });
    });
  } else if (route === 'events') {
    ieViewport.innerHTML = `
      <div class="gdgbook-nav">
        <strong>kite<b>events</b></strong>
        <span>${events.length} archived chapters · SRM Ramapuram</span>
      </div>
      <div class="ie-events-grid">
        ${events.map((ev, i) => `
          <div class="ie-event-card">
            <img src="${asset(ev[2])}" alt="${escapeHtml(ev[0])}">
            <b>${String(i + 1).padStart(2, '0')} · ${escapeHtml(ev[0])}</b>
            <p style="margin:3px 0 0;color:#555">${escapeHtml(ev[1])}</p>
          </div>
        `).join('')}
      </div>
    `;
  } else if (route === 'archive') {
    ieViewport.innerHTML = `
      <div class="gdgbook-nav">
        <strong>kite<b>archive</b></strong>
        <span>Synécheia Timeline · 2020–2026</span>
      </div>
      <div style="padding:18px 24px;display:grid;gap:10px">
        ${[
          ['2020', 'GENESIS', 'First campus builder circle and inaugural demo night.'],
          ['2022', 'PITCH PERFECT', 'Student startup showcase connects founders & builders.'],
          ['2024', 'IDEA CAFE', 'Evening salons bridging code, design, and storytelling.'],
          ['2025', 'BIT N BUILD', 'Flagship 24-hour collaborative hackathon across campus.'],
          ['2026', 'SYNÉCHEIA XP', '24-member council, 8 teams, living retro archive OS.']
        ].map(([yr, title, desc]) => `
          <div style="background:#fff;border:1px solid #d4dfee;padding:12px 14px">
            <b style="color:#3b5998">${yr} — ${title}</b>
            <p style="margin:4px 0 0;font-size:12px;color:#333">${desc}</p>
          </div>
        `).join('')}
      </div>
    `;
  } else if (route === 'shield') {
    showEggToast('S.H.I.E.L.D. Level 7 dossier unlocked.', 'ie-shield');
    ieViewport.innerHTML = `
      <div class="ie-secret-shield">
        <h3>// S.H.I.E.L.D. · STARK INDUSTRIES ARCHIVE</h3>
        <p>CLEARANCE: <b>LEVEL 7 — AVENGERS INITIATIVE</b></p>
        <p>FILE: <b>PROJECT_KITE_SYNÉCHEIA_2026</b></p>
        <hr style="border:0;border-top:1px solid #1e3a5f;margin:12px 0">
        <p>STATUS: Active campus hub at SRM IST Ramapuram.</p>
        <p>DIRECTIVE: Assemble builders, designers, and founders. Keep shipping.</p>
        <p style="margin-top:14px;color:#7dd3fc">&gt; "Sometimes you gotta run before you can walk." — Tony Stark</p>
        <button type="button" data-ie-go="kitebook" style="margin-top:16px;padding:5px 12px;cursor:pointer">← Return to the kitebook</button>
      </div>
    `;
    ieViewport.querySelectorAll('[data-ie-go]').forEach((b) => {
      b.addEventListener('click', () => { soundEngine.xpClick(); navigateIe(b.dataset.ieGo); });
    });
  } else if (route === 'lm10') {
    showEggToast('ENCARA MESSI! LM10 archive opened.', 'ie-lm10');
    ieViewport.innerHTML = `
      <div class="ie-secret-lm10">
        <h3>#10 · LIONEL ANDRÉS MESSI</h3>
        <p style="margin:0 0 12px;font-size:12px;color:#334155">Nostalgic 2006-era tribute page · kite-srm.com/lm10</p>
        <div style="background:#fff;border:1px solid #93c5fd;padding:12px 14px;font-size:12px;line-height:1.7">
          <b>Final Score — 18 Dec 2022, Lusail Stadium:</b><br>
          Argentina 3 (4) – (2) 3 France · <i>World Champion</i><br>
          <b>Ballon d'Ors:</b> 8 (2009, 2010, 2011, 2012, 2015, 2019, 2021, 2023)<br>
          <b>Iconic Quote:</b> "You have to fight to reach your dream."
        </div>
        <button type="button" data-ie-go="kitebook" style="margin-top:14px;padding:5px 12px;cursor:pointer;border:1px solid #0284c7;background:#fff;color:#0284c7">← Return to the kitebook</button>
      </div>
    `;
    ieViewport.querySelectorAll('[data-ie-go]').forEach((b) => {
      b.addEventListener('click', () => { soundEngine.xpClick(); navigateIe(b.dataset.ieGo); });
    });
  } else {
    showEggToast('Vadivelu 404 mode activated!', 'ie-404-vadivelu');
    ieViewport.innerHTML = `
      <div class="ie-404">
        <h3>HTTP 404 — The page cannot be found</h3>
        <p style="font-style:italic;color:#7c2d12;background:#fef3c7;border:1px solid #f59e0b;padding:8px 10px;border-radius:3px">
          "Aiyo, risk edukkama intha page-a kandupidikka mudiyala!" — Vadivelu
        </p>
        <p>Internet Explorer could not locate <b>${escapeHtml(rawRoute)}</b> on <code>kite-srm.com</code>.</p>
        <p>Try a verified route (or secrets like <code>shield</code> or <code>lm10</code>):</p>
        <button type="button" data-ie-go="kitebook">the kitebook</button>
        <button type="button" data-ie-go="events">events</button>
        <button type="button" data-ie-go="archive">archive</button>
        <button type="button" data-ie-go="shield">shield</button>
        <button type="button" data-ie-go="lm10">lm10</button>
      </div>
    `;
    ieViewport.querySelectorAll('[data-ie-go]').forEach((b) => {
      b.addEventListener('click', () => {
        soundEngine.xpClick();
        navigateIe(b.dataset.ieGo);
      });
    });
  }
}

navigateIe('kitebook');
ieGoBtn?.addEventListener('click', () => { soundEngine.xpClick(); navigateIe(ieInput?.value); });
ieInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    soundEngine.xpClick();
    navigateIe(ieInput.value);
  }
});
document.querySelectorAll('[data-ie-route]').forEach((btn) => {
  btn.addEventListener('click', () => {
    soundEngine.xpClick();
    navigateIe(btn.dataset.ieRoute);
  });
});

/* --- Terminal.cmd Interactive Mini CLI --- */
const termBody = document.querySelector('#term-body');
const termOut = document.querySelector('#term-output');
const termForm = document.querySelector('#term-form');
const termInput = document.querySelector('#term-input');
const termHistory = [];
let termHistIdx = 0;

function printTerm(text, className = '') {
  if (!termOut) return;
  const line = document.createElement('div');
  if (className) line.className = className;
  line.textContent = text;
  termOut.appendChild(line);
  if (termBody) termBody.scrollTop = termBody.scrollHeight;
}

printTerm('Synécheia XP [Version 2.6.2026]');
printTerm('(c) KITE · SRM Institute of Science and Technology, Ramapuram.');
printTerm('Type "help" for available commands.\n');

termForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const raw = termInput?.value.trim() || '';
  if (!raw) return;
  termHistory.push(raw);
  termHistIdx = termHistory.length;
  printTerm(`C:\\KITE_SRM> ${raw}`, 'term-cmd-echo');
  soundEngine.xpClick();
  termInput.value = '';

  const cmd = raw.toLowerCase();
  if (cmd === 'help') {
    printTerm([
      'Available commands:',
      '  help            Show this command list',
      '  events          List all 7 archive events',
      '  council         Display Council 2026-27 roster',
      '  about           Read the Synécheia manifesto',
      '  contact         Show contact info & SRM Ramapuram address',
      '  open <app>      Open kitebook | council | readme | paint',
      '  theme matrix    Enable Matrix green CRT mode',
      '  theme default   Restore standard console theme',
      '  whoami          Show current OS user',
      '  date            Print system date & time',
      '  clear / cls     Clear terminal output',
      '  shutdown        Trigger Synécheia XP CRT shutdown sequence'
    ].join('\n'));
  } else if (cmd === 'events') {
    printTerm(events.map((ev, i) => `  [${String(i + 1).padStart(2, '0')}] ${ev[0]} — ${ev[1]}`).join('\n'));
  } else if (cmd === 'council') {
    printTerm(councilRoster.map((m) => `  ${m.name.padEnd(20)} ${m.post} (${m.domain})`).join('\n'));
  } else if (cmd === 'about') {
    printTerm('Synécheia: What continues, becomes greater.\nKITE at SRM IST Ramapuram builds in the open, teaches what we learn, and passes momentum to every next batch.');
  } else if (cmd === 'contact') {
    printTerm([
      'Email     : kite.srmrmp@gmail.com',
      'Instagram : instagram.com/kite_srmrmp',
      'LinkedIn  : linkedin.com/company/kite-srmrmp',
      'Address   : Bharathi Salai, Ramapuram, Chennai - 600 089, TN'
    ].join('\n'));
  } else if (cmd === 'theme matrix') {
    termBody?.classList.add('matrix-theme');
    printTerm('Wake up, builder... Matrix theme enabled.');
  } else if (cmd === 'theme default') {
    termBody?.classList.remove('matrix-theme', 'vikram-theme');
    printTerm('Standard console theme restored.');
  } else if (cmd === 'chitti' || cmd === 'thalaivar' || cmd === 'speed') {
    soundEngine.playMotif([[880, 0, 0.05, 'square'], [1174, 0.06, 0.08, 'square'], [1396, 0.14, 0.12, 'square']]);
    printTerm([
      'CHITTI THE ROBOT — DIAGNOSTICS ONLINE',
      '  SPEED  : 1 THz',
      '  MEMORY : 1 ZB',
      '  MODE   : VANNNAKKAM SRM RAMAPURAM',
      '  STATUS : "Happy Diwali folks!"'
    ].join('\n'));
    showEggToast('Chitti booted: Speed 1 THz, Memory 1 ZB!', 'cmd-chitti');
  } else if (cmd === 'vikram' || cmd === 'rolex') {
    termBody?.classList.remove('matrix-theme');
    termBody?.classList.add('vikram-theme');
    if (cmd === 'rolex') {
      soundEngine.playMotif([[146.8, 0, 0.25, 'sawtooth'], [138.6, 0.22, 0.35, 'sawtooth']]);
      printTerm('ROLEX: "Sir! Just Sir! ... Ok va?"');
    } else {
      soundEngine.playMotif([[196, 0, 0.22, 'sawtooth'], [233.1, 0.2, 0.28, 'sawtooth']]);
      printTerm('VIKRAM: "Once upon a time, there lived a ghost..."');
    }
    showEggToast(`LCU console activated: ${cmd.toUpperCase()}`, `cmd-${cmd}`);
  } else if (cmd === 'thanos') {
    const targets = [...document.querySelectorAll('.xp-d-icon, .xp-c-tile')];
    targets.forEach((el, idx) => {
      if (idx % 2 === 1) el.classList.add('is-snapped');
    });
    soundEngine.playMotif([[110, 0, 0.4, 'sawtooth'], [82.4, 0.18, 0.6, 'sine']]);
    printTerm('*SNAP* — "Perfectly balanced, as all things should be."\nType "avengers" or "undo" to bring them back.');
    showEggToast('Mr. Stark, I don\'t feel so good... (type undo)', 'cmd-thanos');
  } else if (cmd === 'avengers' || cmd === 'undo') {
    document.querySelectorAll('.is-snapped').forEach((el) => el.classList.remove('is-snapped'));
    soundEngine.playMotif([[261.6, 0, 0.18], [329.6, 0.12, 0.22], [392, 0.24, 0.36]]);
    printTerm('Avengers... assemble. Everyone is back!');
    showEggToast('Everyone is back!', 'cmd-avengers');
  } else if (cmd === 'jarvis' || cmd === '3000' || cmd === 'i love you 3000') {
    xpBg?.classList.add('stark-cyan');
    setTimeout(() => xpBg?.classList.remove('stark-cyan'), 6000);
    soundEngine.playMotif([[523.25, 0, 0.15], [659.25, 0.1, 0.2], [1046.5, 0.2, 0.38]]);
    printTerm([
      '       .---.       ',
      '     /  (o)  \\     J.A.R.V.I.S. ONLINE',
      '    |  --*--  |    Arc Reactor Output: 3000%',
      '     \\  (_)  /     "I love you 3000."',
      '       \'---\'       '
    ].join('\n'));
    showEggToast('J.A.R.V.I.S. online — I love you 3000.', 'cmd-jarvis');
  } else if (cmd === 'raaja' || cmd === 'arr' || cmd === 'anirudh') {
    const tributes = {
      raaja: { msg: 'Maestro Ilaiyaraaja — timeless flute warmth.', notes: [[523.25, 0, 0.22], [587.33, 0.18, 0.22], [659.25, 0.36, 0.28], [783.99, 0.6, 0.48]] },
      arr: { msg: 'A.R. Rahman — Mozart of Madras.', notes: [[440, 0, 0.26], [523.25, 0.22, 0.26], [659.25, 0.44, 0.34], [587.33, 0.72, 0.52]] },
      anirudh: { msg: 'Anirudh — full mass energy mode!', notes: [[220, 0, 0.12, 'sawtooth'], [261.63, 0.12, 0.12, 'sawtooth'], [293.66, 0.24, 0.12, 'sawtooth'], [329.63, 0.36, 0.24, 'sawtooth']] }
    };
    const tr = tributes[cmd];
    soundEngine.playMotif(tr.notes);
    printTerm(`♪ Tribute: ${tr.msg}`);
    showEggToast(`♪ ${tr.msg}`, `cmd-${cmd}`);
  } else if (cmd === 'messi' || cmd === 'lm10' || cmd === 'goat') {
    soundEngine.playMotif([[523.25, 0, 0.16], [659.25, 0.12, 0.16], [783.99, 0.24, 0.24], [1046.5, 0.42, 0.48]]);
    printTerm([
      '      ___________      ',
      '     \'._==_==_=_.\'     ',
      '     .-\\:      /-.     ARG 3 (4) - (2) 3 FRA',
      '    | (|:.  10 |) |    18 Dec 2022 · Lusail',
      '     \'-|:.     |-\'     Immortality achieved.',
      '       \\::.    /       ',
      '        \'::. .\'        ',
      '          ) (          ',
      '        _.\' \'._        '
    ].join('\n'));
    const conf = document.querySelector('#xp-confetti');
    if (conf) {
      conf.innerHTML = '';
      const cols = ['#74acdf', '#ffffff', '#38bdf8', '#facc15'];
      for (let i = 0; i < 42; i += 1) {
        const piece = document.createElement('span');
        piece.className = 'confetti-piece';
        piece.style.left = `${Math.random() * 100}%`;
        piece.style.background = cols[i % cols.length];
        piece.style.animationDuration = `${2.0 + Math.random() * 1.4}s`;
        piece.style.animationDelay = `${Math.random() * 0.4}s`;
        conf.appendChild(piece);
      }
      setTimeout(() => { conf.innerHTML = ''; }, 3800);
    }
    showEggToast('GOAT unlocked: ARG 3 (4) – (2) 3 FRA', 'cmd-messi');
  } else if (cmd === 'bsod' || cmd === 'rm -rf /' || cmd === 'sudo rm -rf /') {
    const bsod = document.querySelector('#xp-bsod');
    if (bsod) {
      bsod.hidden = false;
      soundEngine.biosBeep(420, 0.25, 0.08);
      showEggToast('STOP: 0x0000KITE — TOO_MUCH_AURA', 'cmd-bsod');
    }
  } else if (cmd === 'whoami') {
    printTerm('kite_srm\\builder_2026');
  } else if (cmd === 'date') {
    printTerm(new Date().toString());
  } else if (cmd === 'ls' || cmd === 'dir') {
    printTerm('the_kitebook.url   Council_2026-27/   ReadMe.txt   XP_Paint.exe   Terminal.cmd');
  } else if (cmd === 'clear' || cmd === 'cls') {
    if (termOut) termOut.innerHTML = '';
  } else if (cmd.startsWith('open ')) {
    const app = cmd.replace('open ', '').trim();
    if (['kitebook', 'council', 'readme', 'paint', 'wmp'].includes(app)) {
      printTerm(`Launching ${app}...`);
      openXpWin(app);
    } else {
      printTerm(`App not found: "${app}". Try kitebook, council, readme, or paint.`);
    }
  } else if (cmd === 'shutdown') {
    printTerm('Initiating Synécheia XP shutdown sequence...');
    setTimeout(triggerXpShutdown, 350);
  } else {
    printTerm(`'${raw}' is not recognized as an internal command. Type "help".`);
  }
});

termInput?.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' && termHistIdx > 0) {
    e.preventDefault();
    termHistIdx -= 1;
    termInput.value = termHistory[termHistIdx] || '';
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    termHistIdx = Math.min(termHistory.length, termHistIdx + 1);
    termInput.value = termHistory[termHistIdx] || '';
  }
});

/* --- XP Paint Canvas App --- */
const paintCanvas = document.querySelector('#paint-canvas');
const paintSwatchesWrap = document.querySelector('#paint-swatches');
if (paintCanvas) {
  const pCtx = paintCanvas.getContext('2d');
  pCtx.fillStyle = '#ffffff';
  pCtx.fillRect(0, 0, paintCanvas.width, paintCanvas.height);

  const colors = ['#000000', '#e11d48', '#f97316', '#facc15', '#16a34a', '#2563eb', '#7c3aed', '#ffffff'];
  let paintColor = '#000000';
  let paintTool = 'brush';
  let paintSize = 7;
  let drawing = false;
  let lastPt = null;

  if (paintSwatchesWrap) {
    paintSwatchesWrap.innerHTML = colors.map((c, i) => `<button type="button" class="paint-swatch ${i === 0 ? 'active' : ''}" data-color="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('');
    paintSwatchesWrap.querySelectorAll('.paint-swatch').forEach((sw) => {
      sw.addEventListener('click', () => {
        soundEngine.xpClick();
        paintColor = sw.dataset.color;
        paintSwatchesWrap.querySelectorAll('.paint-swatch').forEach((b) => b.classList.remove('active'));
        sw.classList.add('active');
      });
    });
  }

  document.querySelectorAll('.p-tool').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundEngine.xpClick();
      paintTool = btn.dataset.tool;
      document.querySelectorAll('.p-tool').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
  document.querySelectorAll('.p-size').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundEngine.xpClick();
      paintSize = Number(btn.dataset.size);
      document.querySelectorAll('.p-size').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
  let paintClearCount = 0;
  const clippyToast = document.querySelector('#clippy-toast');
  document.querySelector('#clippy-close')?.addEventListener('click', () => {
    if (clippyToast) clippyToast.hidden = true;
  });
  document.querySelector('#paint-clear')?.addEventListener('click', () => {
    soundEngine.xpClick();
    pCtx.fillStyle = '#ffffff';
    pCtx.fillRect(0, 0, paintCanvas.width, paintCanvas.height);
    paintClearCount += 1;
    if (paintClearCount === 3 && clippyToast) {
      clippyToast.hidden = false;
      soundEngine.biosBeep(980, 0.06, 0.05);
      showEggToast('Clippy has entered the chat.', 'paint-clippy');
    }
  });
  document.querySelector('#paint-save')?.addEventListener('click', () => {
    soundEngine.xpClick();
    const link = document.createElement('a');
    link.download = 'kite-xp-paint.png';
    link.href = paintCanvas.toDataURL('image/png');
    link.click();
  });

  const getPt = (e) => {
    const rect = paintCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * paintCanvas.width,
      y: ((e.clientY - rect.top) / rect.height) * paintCanvas.height
    };
  };
  const stroke = (pt) => {
    if (paintTool === 'spray') {
      pCtx.fillStyle = paintColor;
      for (let i = 0; i < 18; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.random() * paintSize * 2.2;
        pCtx.fillRect(pt.x + Math.cos(ang) * rad, pt.y + Math.sin(ang) * rad, 2, 2);
      }
      return;
    }
    pCtx.strokeStyle = paintTool === 'eraser' ? '#ffffff' : paintColor;
    pCtx.lineWidth = paintTool === 'eraser' ? paintSize * 2.4 : paintSize;
    pCtx.lineCap = 'round';
    pCtx.lineJoin = 'round';
    pCtx.beginPath();
    pCtx.moveTo(lastPt ? lastPt.x : pt.x, lastPt ? lastPt.y : pt.y);
    pCtx.lineTo(pt.x, pt.y);
    pCtx.stroke();
    lastPt = pt;
  };
  paintCanvas.addEventListener('pointerdown', (e) => {
    drawing = true;
    lastPt = getPt(e);
    paintCanvas.setPointerCapture(e.pointerId);
    stroke(lastPt);
  });
  paintCanvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    stroke(getPt(e));
  });
  const endDraw = () => { drawing = false; lastPt = null; };
  paintCanvas.addEventListener('pointerup', endDraw);
  paintCanvas.addEventListener('pointercancel', endDraw);
}

function updateXpChoreography() {
  if (!xpStage || !xpBg) return;
  const rect = xpStage.getBoundingClientRect();
  const maxScroll = Math.max(1, xpStage.offsetHeight - window.innerHeight);
  const p = Math.max(0, Math.min(1, -rect.top / maxScroll));
  currentXpP = p;

  // Show subtle welcome balloon once when #desktop enters view
  const desktopInView = rect.top < window.innerHeight * 0.45 && rect.bottom > window.innerHeight * 0.55;
  if (desktopInView && !balloonShown && xpBalloon && p < 0.72) {
    balloonShown = true;
    xpBalloon.hidden = false;
  }

  if (manualOverrideP !== null && (Math.abs(p - manualOverrideP) > 0.08 || p >= 0.80)) {
    manualOverrideP = null;
    ['wmp', 'kitebook', 'council'].forEach((k) => { xpWins[k].manualState = null; });
    if (p >= 0.80) {
      ['terminal', 'readme', 'paint'].forEach((k) => {
        xpWins[k].manualState = 'closed';
        if (xpWins[k].tab) xpWins[k].tab.hidden = true;
      });
    }
  }

  // Keep dynamic app windows (Terminal / ReadMe / Paint) in sync
  ['terminal', 'readme', 'paint'].forEach((k) => {
    const w = xpWins[k];
    if (w.manualState === 'open' && p < 0.80) setWinState(w.el, true, 1);
    else setWinState(w.el, false, 0.9);
  });

  // 1. WMP minimizes into taskbar (0.00 -> 0.16)
  if (xpWins.wmp.manualState === 'open') {
    setWinState(winWmp, true, 1);
  } else if (xpWins.wmp.manualState === 'minimized' || xpWins.wmp.manualState === 'closed') {
    setWinState(winWmp, false, 0.05);
  } else if (p < 0.16) {
    const t = p / 0.16;
    setWinState(winWmp, true, Math.max(0.05, 1 - t * 0.95));
  } else {
    setWinState(winWmp, false, 0.05);
  }

  // 2. the kitebook pops out from taskbar (0.16 -> 0.24), stays, minimizes (0.42 -> 0.50)
  if (xpWins.kitebook.manualState === 'open') {
    setWinState(winKitebook, true, 1);
  } else if (xpWins.kitebook.manualState === 'minimized' || xpWins.kitebook.manualState === 'closed') {
    setWinState(winKitebook, false, 0.08);
  } else if (p >= 0.16 && p < 0.50) {
    let s = 1;
    if (p < 0.24) s = 0.08 + ((p - 0.16) / 0.08) * 0.92;
    else if (p > 0.42) s = Math.max(0.08, 1 - ((p - 0.42) / 0.08) * 0.92);
    setWinState(winKitebook, true, s);
  } else {
    setWinState(winKitebook, false, 0.08);
  }

  // 3. Council 2026-27 pops out from taskbar (0.50 -> 0.58), stays, minimizes (0.74 -> 0.80)
  if (xpWins.council.manualState === 'open') {
    setWinState(winCouncil, true, 1);
  } else if (xpWins.council.manualState === 'minimized' || xpWins.council.manualState === 'closed') {
    setWinState(winCouncil, false, 0.08);
  } else if (p >= 0.50 && p < 0.80) {
    let s = 1;
    if (p < 0.58) s = 0.08 + ((p - 0.50) / 0.08) * 0.92;
    else if (p > 0.74) s = Math.max(0.08, 1 - ((p - 0.74) / 0.06) * 0.92);
    setWinState(winCouncil, true, s);
  } else {
    setWinState(winCouncil, false, 0.08);
  }

  if (manualOverrideP === null) {
    if (p < 0.16) syncTaskbarActive('wmp');
    else if (p < 0.50) syncTaskbarActive('kitebook');
    else if (p < 0.80) syncTaskbarActive('council');
    else syncTaskbarActive(null);
  }

  // 4. Shutdown -> Steel Blue "Safe to turn off" -> Cyan Band Collapse -> Glowing White-Cyan Line -> Dot
  if (winShutdown) winShutdown.style.opacity = p >= 0.80 ? '1' : '0';
  if (safeTurnoff) safeTurnoff.style.opacity = p >= 0.85 ? '1' : '0';
  const desktopVisible = rect.top < window.innerHeight * 0.7 && rect.bottom > window.innerHeight * 0.3;
  if (desktopVisible && p >= 0.80 && p < 0.94) soundEngine.xpShutdown(true);
  else if (p < 0.72) soundEngine.xpShutdown(false);

  if (p < 0.90) {
    xpBg.style.opacity = '1';
    xpBg.style.transform = 'scale(1, 1)';
    xpBg.style.filter = 'brightness(1) saturate(1)';
    xpBg.style.borderRadius = '0';
    if (crtBeam) crtBeam.style.opacity = '0';
  } else if (p < 0.955) {
    // Steel blue screen squishes vertically and intensifies into bright cyan band
    const t = (p - 0.90) / 0.055;
    const eased = Math.pow(t, 1.35);
    const sy = Math.max(0.012, 1 - eased * 0.988);
    const brightness = 1 + t * 1.45;
    const saturate = 1 + t * 1.9;
    const hueShift = -t * 24;
    xpBg.style.transform = `scale(1, ${sy})`;
    xpBg.style.filter = `brightness(${brightness}) saturate(${saturate}) hue-rotate(${hueShift}deg)`;
    xpBg.style.opacity = t > 0.85 ? String(Math.max(0, 1 - (t - 0.85) / 0.15)) : '1';
    xpBg.style.borderRadius = '0';

    if (crtBeam) {
      // Bright white-cyan line emerges down the center as the cyan band gets thin
      const beamAlpha = Math.min(1, Math.max(0, (t - 0.58) / 0.34));
      crtBeam.style.opacity = String(beamAlpha);
      crtBeam.style.width = '100%';
      crtBeam.style.height = `${Math.max(2, 6 - Math.max(0, t - 0.58) * 9)}px`;
      crtBeam.style.borderRadius = '999px';
      crtBeam.style.boxShadow =
        '0 0 8px 2px rgba(220, 255, 255, 0.98), 0 0 22px 7px rgba(135, 240, 255, 0.8), 0 0 50px 16px rgba(120, 225, 255, 0.36)';
    }
  } else {
    // Pure black background: full-width glowing line shrinks horizontally into centered glowing dot
    const t = Math.min(1, (p - 0.955) / 0.045);
    const eased = 1 - Math.pow(1 - t, 1.8);
    xpBg.style.opacity = '0';
    if (crtBeam) {
      crtBeam.style.opacity = '1';
      if (t < 0.92) {
        const wPct = Math.max(1.2, 100 - eased * 98.8);
        const hPx = 4 - eased * 1.5;
        crtBeam.style.width = `max(6px, ${wPct}%)`;
        crtBeam.style.height = `${Math.max(2.5, hPx)}px`;
        crtBeam.style.borderRadius = '999px';
        crtBeam.style.boxShadow =
          '0 0 8px 2px rgba(225, 255, 255, 0.98), 0 0 24px 8px rgba(135, 240, 255, 0.78), 0 0 54px 18px rgba(120, 225, 255, 0.34)';
      } else {
        crtBeam.style.width = '6px';
        crtBeam.style.height = '6px';
        crtBeam.style.borderRadius = '50%';
        crtBeam.style.boxShadow =
          '0 0 8px 3px rgba(235, 255, 255, 0.98), 0 0 24px 9px rgba(165, 232, 255, 0.55), 0 0 52px 20px rgba(130, 210, 255, 0.22)';
        crtBeam.classList.add('is-clickable');
      }
    }
  }
  if (crtBeam && p < 0.98) crtBeam.classList.remove('is-clickable');

  // 5. Heavenly White Light Burst -> BIOS Page Pops Out Smoothly from Center
  if (heavenLight && biosPageSection) {
    // Use xpStage bottom (untransformed) so translateY on #contact never feeds back into measurement
    const contactTop = xpStage.getBoundingClientRect().bottom;
    const vh = Math.max(1, window.innerHeight);
    // b goes 0 -> 1 smoothly as #contact enters from bottom of viewport to top
    const rawB = (vh * 1.05 - contactTop) / (vh * 1.05);
    const b = Math.max(0, Math.min(1, rawB));
    const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
    const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

    if (b <= 0.001) {
      heavenLight.style.opacity = '0';
      biosPageSection.style.opacity = '0';
      biosPageSection.style.transform = '';
      biosPageSection.style.filter = '';
      biosPageSection.style.borderRadius = '';
      biosPageSection.style.boxShadow = '';
    } else if (b >= 0.999) {
      if (crtBeam) crtBeam.style.opacity = '0';
      heavenLight.style.opacity = '0';
      biosPageSection.style.opacity = '1';
      biosPageSection.style.transform = '';
      biosPageSection.style.filter = '';
      biosPageSection.style.borderRadius = '';
      biosPageSection.style.boxShadow = '';
    } else {
      // Fade out the tiny CRT dot right as the heavenly light burst takes over
      if (crtBeam) {
        const dotFade = Math.max(0, 1 - b / 0.12);
        crtBeam.style.opacity = String(dotFade);
      }

      // Phase A (0 -> 0.42): Small white dot blooms into radiant heavenly light & god-rays
      const lightIn = Math.min(1, b / 0.36);
      const lightOut = b > 0.50 ? Math.min(1, (b - 0.50) / 0.48) : 0;
      const lightAlpha = easeOutCubic(lightIn) * (1 - easeInOutCubic(lightOut));
      const lightScale = 0.02 + easeOutCubic(Math.min(1, b / 0.55)) * 1.38 + lightOut * 0.25;

      heavenLight.style.opacity = String(Math.max(0, lightAlpha));
      if (heavenCore) {
        heavenCore.style.transform = `translate(-50%, -50%) scale(${lightScale})`;
        heavenCore.style.opacity = String(Math.max(0, lightAlpha));
      }
      if (heavenRays) {
        heavenRays.style.transform = `translate(-50%, -50%) scale(${0.12 + lightScale * 0.92}) rotate(${b * 48}deg)`;
        heavenRays.style.opacity = String(Math.max(0, lightAlpha * 0.92));
      }

      // Phase B (0.28 -> 0.96): BIOS page pops smoothly out from the center of the white light
      const popRaw = Math.max(0, Math.min(1, (b - 0.28) / 0.68));
      const pop = easeOutCubic(popRaw);
      const scale = 0.14 + pop * 0.86;
      const translateY = -contactTop * (1 - pop);
      const blurPx = (1 - pop) * 14;
      const brightness = 1 + (1 - pop) * 1.35;
      const radiusPx = (1 - pop) * 36;
      const haloAlpha = Math.sin(popRaw * Math.PI) * 0.85;

      biosPageSection.style.opacity = String(Math.min(1, popRaw * 1.8));
      biosPageSection.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
      biosPageSection.style.filter = `brightness(${brightness.toFixed(2)}) blur(${blurPx.toFixed(1)}px)`;
      biosPageSection.style.borderRadius = `${radiusPx.toFixed(1)}px`;
      biosPageSection.style.boxShadow =
        haloAlpha > 0.02
          ? `0 0 ${Math.round(60 + haloAlpha * 80)}px ${Math.round(20 + haloAlpha * 40)}px rgba(255, 255, 255, ${haloAlpha.toFixed(2)})`
          : '';
    }
  }
}

window.addEventListener('scroll', updateXpChoreography, { passive: true });
if (lenis) lenis.on('scroll', updateXpChoreography);
updateXpChoreography();

/* --- BIOS Page: Interactive Map (Google Maps Tiles via Leaflet) --- */
const biosMapEl = document.querySelector('#bios-map');
const biosMapToggle = document.querySelector('#bios-map-toggle');
const biosMapToggleLabel = document.querySelector('#bios-map-toggle-label');
if (biosMapEl && typeof L !== 'undefined') {
  const srmCoords = [13.0328, 80.1790];
  const map = L.map(biosMapEl, {
    center: srmCoords,
    zoom: 16,
    zoomControl: false,
    scrollWheelZoom: true
  });

  L.control.zoom({ position: 'bottomright' }).addTo(map);

  const roadLayer = L.tileLayer('https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    attribution: 'Map data © Google'
  });

  const satelliteLayer = L.tileLayer('https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    attribution: 'Imagery © Google'
  });

  roadLayer.addTo(map);

  const pinIcon = L.divIcon({
    className: 'bios-map-pin',
    html: `<svg width="32" height="42" viewBox="0 0 32 42" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M16 0C7.163 0 0 7.163 0 16c0 11.2 16 26 16 26s16-14.8 16-26C32 7.163 24.837 0 16 0z" fill="#EA4335" stroke="#ffffff" stroke-width="1.5"/>
      <circle cx="16" cy="15.5" r="6" fill="#B31412"/>
    </svg>`,
    iconSize: [32, 42],
    iconAnchor: [16, 42],
    popupAnchor: [0, -38]
  });

  let mapPinClicks = 0;
  let mapPinTimer = null;
  const srmMarker = L.marker(srmCoords, { icon: pinIcon })
    .addTo(map)
    .bindPopup('<strong>SRM Institute of Science and Technology</strong><br>Ramapuram Campus, Bharathi Salai<br>Chennai – 600 089, Tamil Nadu');

  srmMarker.on('click', () => {
    mapPinClicks += 1;
    clearTimeout(mapPinTimer);
    mapPinTimer = setTimeout(() => { mapPinClicks = 0; }, 1600);
    if (mapPinClicks >= 3) {
      mapPinClicks = 0;
      soundEngine.biosBeep(740, 0.05, 0.05);
      showEggToast('Attendance check: 74.9% — better attend the next KITE session.', 'map-attendance');
    }
  });

  let isSatellite = false;
  biosMapToggle?.addEventListener('click', () => {
    isSatellite = !isSatellite;
    if (isSatellite) {
      map.removeLayer(roadLayer);
      satelliteLayer.addTo(map);
    } else {
      map.removeLayer(satelliteLayer);
      roadLayer.addTo(map);
    }
    biosMapToggle.setAttribute('aria-pressed', String(isSatellite));
    biosMapToggle.setAttribute('aria-label', isSatellite ? 'Switch to map view' : 'Switch to satellite imagery');
    if (biosMapToggleLabel) {
      biosMapToggleLabel.textContent = isSatellite ? 'Map' : 'Satellite';
    }
  });
}

/* --- Global Easter Eggs: BSOD Dismiss, CRT Dot Rainbow Burst, Konami Code & BIOS "10" --- */
const xpBsod = document.querySelector('#xp-bsod');
xpBsod?.addEventListener('click', () => { xpBsod.hidden = true; });
window.addEventListener('keydown', () => {
  if (xpBsod && !xpBsod.hidden) xpBsod.hidden = true;
});

crtBeam?.addEventListener('click', () => {
  if (!crtBeam.classList.contains('is-clickable')) return;
  heavenLight?.classList.toggle('rainbow-burst');
  soundEngine.playMotif([[523.25, 0, 0.16], [659.25, 0.08, 0.18], [783.99, 0.16, 0.22], [1046.5, 0.24, 0.36]]);
  showEggToast('Prism burst unlocked — scroll down for heavenly rainbow rays!', 'crt-rainbow');
});

const konamiSeq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let konamiPos = 0;
let biosDigitBuf = '';

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  // Konami Code anywhere on the site
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (key === konamiSeq[konamiPos]) {
    konamiPos += 1;
    if (konamiPos === konamiSeq.length) {
      konamiPos = 0;
      document.body.classList.add('konami-unlocked');
      termBody?.classList.remove('vikram-theme');
      termBody?.classList.add('matrix-theme');
      soundEngine.playMotif([[523.25, 0, 0.1], [659.25, 0.08, 0.1], [783.99, 0.16, 0.1], [1046.5, 0.24, 0.35]]);
      showEggToast('KONAMI CODE UNLOCKED — Matrix + CRT Phosphor Mode active!', 'konami');
    }
  } else {
    konamiPos = key === konamiSeq[0] ? 1 : 0;
  }

  // BIOS Secret Key: type "10" while viewing the KITE BIOS page
  if (biosPageSection) {
    const r = biosPageSection.getBoundingClientRect();
    const onBios = r.top < window.innerHeight * 0.6 && r.bottom > window.innerHeight * 0.2;
    if (onBios && (e.key === '1' || e.key === '0')) {
      biosDigitBuf = (biosDigitBuf + e.key).slice(-2);
      if (biosDigitBuf === '10') {
        biosDigitBuf = '';
        const goatRow = document.querySelector('#bios-goat-row');
        if (goatRow) goatRow.hidden = false;
        soundEngine.biosBeep(1040, 0.08, 0.06);
        showEggToast('GOAT_MODE: ENABLED [8× BALLON D\'OR]', 'bios-goat-10');
      }
    }
  }
});
