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
  let mediaSrc = null;
  let analyser = null;
  let lpLowPass = null;
  let lpBass = null;
  let lpMid = null;
  let lpHigh = null;
  let lpDelay = null;
  let lpWet = null;
  let connectedAudioEl = null;
  let userEq = { bass: 2, mid: 0, treble: 0 };
  let curLpProfileKey = 'classic';
  let crackleMult = 1;
  let lastPuffAt = 0;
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
    const target = enabled && !document.hidden ? level * 0.42 * crackleMult : 0;
    vinylGain.gain.setTargetAtTime(target, ctx.currentTime, 0.25);
  }

  function connectTurntableMedia(audioEl) {
    if (!audioEl || connectedAudioEl === audioEl || !initialized || !ctx) return false;
    try {
      mediaSrc = ctx.createMediaElementSource(audioEl);
      lpLowPass = ctx.createBiquadFilter();
      lpLowPass.type = 'lowpass';
      lpLowPass.frequency.value = 18000;
      lpLowPass.Q.value = 0.7;

      lpBass = ctx.createBiquadFilter();
      lpBass.type = 'lowshelf';
      lpBass.frequency.value = 180;
      lpBass.gain.value = 1.5;

      lpMid = ctx.createBiquadFilter();
      lpMid.type = 'peaking';
      lpMid.frequency.value = 1000;
      lpMid.Q.value = 1.1;
      lpMid.gain.value = 0;

      lpHigh = ctx.createBiquadFilter();
      lpHigh.type = 'highshelf';
      lpHigh.frequency.value = 3400;
      lpHigh.gain.value = 0;

      // Subtle room-echo delay for Demo Day Live
      lpDelay = ctx.createDelay(0.5);
      lpDelay.delayTime.value = 0.14;
      lpWet = ctx.createGain();
      lpWet.gain.value = 0;

      analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;

      mediaSrc.connect(lpLowPass);
      lpLowPass.connect(lpBass);
      lpBass.connect(lpMid);
      lpMid.connect(lpHigh);
      lpHigh.connect(analyser);
      lpHigh.connect(lpDelay);
      lpDelay.connect(lpWet);
      lpWet.connect(analyser);
      analyser.connect(ctx.destination);
      connectedAudioEl = audioEl;
      return true;
    } catch (_) {
      return false;
    }
  }

  function applyCombinedEq() {
    if (!ctx || !lpLowPass || !lpBass || !lpHigh || !lpWet) return;
    const t = ctx.currentTime;
    const base = curLpProfileKey === 'lofi'
      ? { lp: 1950, bass: 4.0, high: -3.5, wet: 0.06 }
      : curLpProfileKey === 'demo'
        ? { lp: 19000, bass: 4.5, high: 4.0, wet: 0.18 }
        : { lp: 18000, bass: 1.5, high: 0, wet: 0 };
    lpLowPass.frequency.setTargetAtTime(base.lp, t, 0.14);
    lpBass.gain.setTargetAtTime(base.bass + userEq.bass, t, 0.08);
    if (lpMid) lpMid.gain.setTargetAtTime(userEq.mid, t, 0.08);
    lpHigh.gain.setTargetAtTime(base.high + userEq.treble, t, 0.08);
    lpWet.gain.setTargetAtTime(base.wet, t, 0.14);
  }

  function setLpProfile(lpKey) {
    curLpProfileKey = lpKey || 'classic';
    crackleMult = curLpProfileKey === 'lofi' ? 1.85 : curLpProfileKey === 'demo' ? 0.85 : 1.0;
    applyCombinedEq();
  }

  function setUserEq(bassDb = 0, midDb = 0, trebleDb = 0) {
    userEq = {
      bass: Math.max(-10, Math.min(12, Number(bassDb) || 0)),
      mid: Math.max(-10, Math.min(12, Number(midDb) || 0)),
      treble: Math.max(-10, Math.min(12, Number(trebleDb) || 0))
    };
    applyCombinedEq();
  }

  function nudgeBuzz() {
    if (!enabled || !ctx || !master) return;
    const t = ctx.currentTime;
    [0, 0.12, 0.24].forEach((offset) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, t + offset);
      osc.frequency.linearRampToValueAtTime(118, t + offset + 0.08);
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(0.11, t + offset + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.09);
      osc.connect(g).connect(master);
      osc.start(t + offset);
      osc.stop(t + offset + 0.1);
    });
  }

  function getAnalyserData(target) {
    if (!analyser || !enabled || !ctx || ctx.state !== 'running') return false;
    analyser.getByteFrequencyData(target);
    let sum = 0;
    for (let i = 0; i < target.length; i += 1) sum += target[i];
    return sum > 16;
  }

  function dustPuff() {
    if (!enabled || !ctx || !master || !noiseBuf) return;
    const now = performance.now();
    if (now - lastPuffAt < 180) return;
    lastPuffAt = now;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, t);
    bp.frequency.exponentialRampToValueAtTime(620, t + 0.24);
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    src.connect(bp).connect(g).connect(master);
    src.start(t, Math.random() * 0.5, 0.3);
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

  // --- Late-Night Rain + Keyboard Clack Layer ---
  let rainGain = null;
  let rainActive = false;
  let clackTimer = null;

  function ensureRainLayer() {
    if (!ctx || !master || rainGain) return;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    const src = ctx.createBufferSource();
    src.buffer = pinkBuf;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 950;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;
    src.connect(hp).connect(lp).connect(rainGain).connect(master);
    src.start();
  }

  function playKeyClack() {
    if (!enabled || !rainActive || document.hidden || !ctx || !master || !noiseBuf) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800 + Math.random() * 900;
    bp.Q.value = 2.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.028 + Math.random() * 0.014, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
    src.connect(bp).connect(g).connect(master);
    src.start(now, Math.random() * 0.5, 0.05);
  }

  function scheduleClackBurst() {
    clearTimeout(clackTimer);
    if (!rainActive) return;
    const delay = 2200 + Math.random() * 3800;
    clackTimer = setTimeout(() => {
      if (rainActive && enabled && !document.hidden) {
        const clicks = 3 + Math.floor(Math.random() * 5);
        for (let i = 0; i < clicks; i += 1) {
          setTimeout(playKeyClack, i * (68 + Math.random() * 82));
        }
      }
      scheduleClackBurst();
    }, delay);
  }

  function setRainAmbience(active) {
    rainActive = Boolean(active);
    if (rainActive && enabled) {
      init();
      ensureRainLayer();
      if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
    }
    if (rainGain && ctx) {
      rainGain.gain.setTargetAtTime(rainActive && enabled ? 0.34 : 0, ctx.currentTime, 0.45);
    }
    if (rainActive) scheduleClackBurst();
    else clearTimeout(clackTimer);
  }

  // --- Radio Static Noise Layer ---
  let radioGain = null;
  function ensureRadioLayer() {
    if (!ctx || !master || radioGain || !noiseBuf) return;
    radioGain = ctx.createGain();
    radioGain.gain.value = 0;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2100;
    bp.Q.value = 0.9;
    src.connect(bp).connect(radioGain).connect(master);
    src.start();
  }

  function setRadioStatic(level) {
    if (!enabled) return;
    init();
    ensureRadioLayer();
    if (!radioGain || !ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const clamped = Math.max(0, Math.min(1, level));
    radioGain.gain.setTargetAtTime(clamped * 0.09, ctx.currentTime, 0.05);
  }

  function playMorse(pattern, freq = 660) {
    if (!enabled) return;
    init();
    if (!ctx || !master) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    let t = ctx.currentTime + 0.04;
    const unit = 0.085;
    for (const ch of pattern) {
      if (ch === '.' || ch === '-') {
        const dur = ch === '.' ? unit : unit * 3;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.008);
        g.gain.setValueAtTime(0.09, t + dur - 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g).connect(master);
        osc.start(t);
        osc.stop(t + dur + 0.01);
        t += dur + unit;
      } else {
        t += unit * 2.2;
      }
    }
  }

  function usbChime() {
    if (!enabled) return;
    init();
    if (!ctx || !master) return;
    playMotif([
      [523.25, 0, 0.11, 'triangle'],
      [659.25, 0.1, 0.14, 'triangle'],
      [783.99, 0.2, 0.24, 'triangle'],
      [1046.5, 0.3, 0.34, 'sine']
    ]);
  }

  function clippyPop() {
    if (!enabled) return;
    xpTone(480, 820, 0.09, 0.07);
  }

  return {
    setEnabled,
    isEnabled: () => enabled,
    setVinylLevel,
    setAlleyLevel,
    setRainAmbience,
    setRadioStatic,
    playMorse,
    usbChime,
    clippyPop,
    connectTurntableMedia,
    setLpProfile,
    setUserEq,
    nudgeBuzz,
    getAnalyserData,
    dustPuff,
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
    const lbMine = document.querySelector('#lb-my-secrets');
    if (lbMine) lbMine.textContent = `${count} / 23`;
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
const kiteCanvas = document.querySelector('#kite-mask-layer');
const kiteCtx = kiteCanvas?.getContext ? kiteCanvas.getContext('2d') : null;
let lastKiteDrawKey = '';

function drawKiteKnockout(scale, alpha) {
  if (!kiteCanvas || !kiteCtx) return;
  if (alpha <= 0.01) {
    kiteCanvas.style.visibility = 'hidden';
    kiteCanvas.style.opacity = '0';
    return;
  }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const targetW = Math.round(w * dpr);
  const targetH = Math.round(h * dpr);
  if (kiteCanvas.width !== targetW || kiteCanvas.height !== targetH) {
    kiteCanvas.width = targetW;
    kiteCanvas.height = targetH;
    lastKiteDrawKey = '';
  }
  const drawKey = `${targetW}x${targetH}:${scale.toFixed(2)}`;
  if (drawKey !== lastKiteDrawKey) {
    lastKiteDrawKey = drawKey;
    kiteCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    kiteCtx.globalCompositeOperation = 'source-over';
    kiteCtx.fillStyle = '#050505';
    kiteCtx.fillRect(0, 0, w, h);

    // Punch crisp KITE knockout directly out of black layer (zero GPU mask/tile limits)
    const baseSize = Math.max(120, Math.min(340, w * 0.24));
    const fontSize = baseSize * scale;
    kiteCtx.globalCompositeOperation = 'destination-out';
    kiteCtx.font = `800 ${fontSize}px "DM Sans", sans-serif`;
    kiteCtx.textAlign = 'center';
    kiteCtx.textBaseline = 'middle';
    kiteCtx.fillStyle = '#000000';
    kiteCtx.fillText('KITE', w * 0.5, h * 0.52);
  }
  kiteCanvas.style.visibility = 'visible';
  kiteCanvas.style.opacity = String(alpha);
}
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

const turntableEl = document.querySelector('.turntable');
const vinylWrapEl = document.querySelector('#vinyl-wrap');
const vinylVizCanvas = document.querySelector('#vinyl-viz');
const vinylDustCanvas = document.querySelector('#vinyl-dust');
const lpNowEl = document.querySelector('#lp-now');
const dustBtn = document.querySelector('#dust-btn');
const dustPctEl = document.querySelector('#dust-pct');
const labelRing1 = document.querySelector('#label-ring-1');
const labelRing2 = document.querySelector('#label-ring-2');
const labelRing3 = document.querySelector('#label-ring-3');
const lpSleeves = [...document.querySelectorAll('.lp-sleeve')];
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Physical Record Crate (3 distinct vinyl pressings + Web Audio filter profiles)
const lpProfiles = {
  classic: {
    label: 'SYNÉCHEIA OST',
    rate: 1.0,
    vizColor: '245, 198, 108',
    ring1: 'SYNÉCHEIA OST · SIDE A · ABOUT US · KITE ·',
    ring2: '33⅓ RPM · WE BUILD · ANDROID · WEB · CLOUD ·',
    ring3: 'BUILD IN THE OPEN · TEACH WHAT WE LEARN · GIVE BACK ·'
  },
  lofi: {
    label: 'LO-FI CODING NIGHT',
    rate: 0.86,
    vizColor: '56, 189, 248',
    ring1: 'LO-FI CODING NIGHT · 0.86× · LATE HOURS ·',
    ring2: 'LOW-PASS WARMTH · RAIN & KEYBOARDS · KITE ·',
    ring3: 'COMMIT · PUSH · SIP CHAI · REPEAT ·'
  },
  demo: {
    label: 'DEMO DAY LIVE',
    rate: 1.04,
    vizColor: '52, 211, 153',
    ring1: 'DEMO DAY LIVE · AUDITORIUM MIX · KITE ·',
    ring2: 'BRIGHT EQ · SHIPPED LIVE ON STAGE · 2026 ·',
    ring3: 'MAKE IT WORK · MAKE IT FAST · SHARE IT ·'
  }
};
let activeLpKey = 'classic';
const fftBins = new Uint8Array(64);
let fallbackPhase = 0;

function selectLp(lpKey) {
  const profile = lpProfiles[lpKey];
  if (!profile || lpKey === activeLpKey) return;
  activeLpKey = lpKey;
  ensureSoundReady();
  soundEngine.connectTurntableMedia(turntableAudio);
  soundEngine.setLpProfile(lpKey);

  turntableEl?.setAttribute('data-lp', lpKey);
  lpSleeves.forEach((s) => {
    const active = s.dataset.lp === lpKey;
    s.classList.toggle('is-loaded', active);
    s.setAttribute('aria-checked', String(active));
  });
  if (vinylDisc) {
    vinylDisc.classList.remove('lp-classic', 'lp-lofi', 'lp-demo', 'is-swapping');
    void vinylDisc.getBoundingClientRect();
    vinylDisc.classList.add(`lp-${lpKey}`, 'is-swapping');
    setTimeout(() => vinylDisc.classList.remove('is-swapping'), 600);
  }
  if (lpNowEl) lpNowEl.textContent = profile.label;
  if (labelRing1) labelRing1.textContent = profile.ring1;
  if (labelRing2) labelRing2.textContent = profile.ring2;
  if (labelRing3) labelRing3.textContent = profile.ring3;

  // Freshly pulled record starts slightly dusty!
  seedVinylDust(0.75);
  triggerStylusDrop();
  showEggToast(`Now spinning: ${profile.label}`, 'record-crate');
}

lpSleeves.forEach((sleeve) => {
  sleeve.addEventListener('click', () => selectLp(sleeve.dataset.lp));
});

/* --- "Blow Off the Dust" Vinyl Surface Micro-Interaction --- */
const dustParticles = [];
const DUST_COUNT = 52;
let lastDustCleanToast = false;
let lastDustPointer = null;
let lastDustAt = 0;

function seedVinylDust(density = 1) {
  dustParticles.length = 0;
  for (let i = 0; i < DUST_COUNT; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 0.34 + Math.random() * 0.62;
    dustParticles.push({
      x: 0.5 + Math.cos(angle) * radius * 0.48,
      y: 0.5 + Math.sin(angle) * radius * 0.48,
      vx: 0,
      vy: 0,
      size: 1.1 + Math.random() * 2.1,
      isFiber: i % 5 === 0,
      fiberAngle: Math.random() * Math.PI,
      alpha: Math.random() < density ? 0.35 + Math.random() * 0.45 : 0,
      cleared: Math.random() >= density,
      clearedAt: 0
    });
  }
  lastDustCleanToast = false;
  updateDustHud();
}

function updateDustHud() {
  const remaining = dustParticles.filter((p) => !p.cleared && p.alpha > 0.1).length;
  const pct = Math.round((remaining / DUST_COUNT) * 100);
  if (dustPctEl) dustPctEl.textContent = `${pct}%`;
  dustBtn?.classList.toggle('is-clean', pct <= 15);
  if (pct <= 15 && !lastDustCleanToast) {
    lastDustCleanToast = true;
    showEggToast('Vinyl sparkling clean — enjoy crisp grooves!', 'vinyl-dusted');
  }
}

function puffDustAround(nx, ny, radius, force = 0.025) {
  let disturbed = 0;
  const now = performance.now();
  dustParticles.forEach((p) => {
    if (p.cleared) return;
    const dx = p.x - nx;
    const dy = p.y - ny;
    const dist = Math.hypot(dx, dy);
    if (dist < radius) {
      disturbed += 1;
      const strength = (1 - dist / radius) * force;
      const ux = dist > 0.001 ? dx / dist : (Math.random() - 0.5);
      const uy = dist > 0.001 ? dy / dist : (Math.random() - 0.5);
      p.vx += ux * strength + (Math.random() - 0.5) * 0.008;
      p.vy += uy * strength + (Math.random() - 0.5) * 0.008;
      if (prefersReducedMotion) p.alpha = Math.max(0, p.alpha - 0.55);
      if (dist < radius * 0.72 || prefersReducedMotion) {
        p.cleared = true;
        p.clearedAt = now;
      }
    }
  });
  if (disturbed > 0) {
    soundEngine.dustPuff();
    updateDustHud();
  }
}

seedVinylDust(1);

dustBtn?.addEventListener('click', () => {
  ensureSoundReady();
  puffDustAround(0.5, 0.5, 0.72, 0.045);
});

vinylDisc?.addEventListener('pointermove', (e) => {
  if (isScratching) return;
  const rect = vinylDisc.getBoundingClientRect();
  const now = performance.now();
  const dx = lastDustPointer ? e.clientX - lastDustPointer.x : 0;
  const dy = lastDustPointer ? e.clientY - lastDustPointer.y : 0;
  const speed = Math.hypot(dx, dy);
  lastDustPointer = { x: e.clientX, y: e.clientY };
  if (speed < 12 || now - lastDustAt < 28) return;
  lastDustAt = now;

  // Map screen coordinates back into un-rotated disc coordinates so puff tracks the exact speck under cursor
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const relX = (e.clientX - cx) / rect.width;
  const relY = (e.clientY - cy) / rect.height;
  const rad = (-vinylAngle * Math.PI) / 180;
  const lx = relX * Math.cos(rad) - relY * Math.sin(rad) + 0.5;
  const ly = relX * Math.sin(rad) + relY * Math.cos(rad) + 0.5;
  puffDustAround(lx, ly, 0.22, Math.min(0.055, speed * 0.0012));
});
vinylDisc?.addEventListener('pointerleave', () => { lastDustPointer = null; });

function renderVinylDust() {
  if (!vinylDustCanvas) return;
  const ctx = vinylDustCanvas.getContext('2d');
  if (!ctx) return;
  const w = vinylDustCanvas.width;
  const h = vinylDustCanvas.height;
  const now = performance.now();
  ctx.clearRect(0, 0, w, h);

  let changed = false;
  dustParticles.forEach((p) => {
    // Gently re-settle dust after ~26 seconds of quiet
    if (p.cleared && p.clearedAt && now - p.clearedAt > 26000) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.34 + Math.random() * 0.62;
      p.x = 0.5 + Math.cos(ang) * rad * 0.48;
      p.y = 0.5 + Math.sin(ang) * rad * 0.48;
      p.vx = 0;
      p.vy = 0;
      p.alpha = 0.35 + Math.random() * 0.38;
      p.cleared = false;
      p.clearedAt = 0;
      changed = true;
    }

    if (p.cleared && p.alpha > 0.01) {
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.alpha *= 0.91;
    }
    if (p.alpha <= 0.01) return;

    const px = p.x * w;
    const py = p.y * h;
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = '#f6ecd7';
    ctx.strokeStyle = 'rgba(246, 236, 215, 0.85)';
    if (p.isFiber) {
      ctx.translate(px, py);
      ctx.rotate(p.fiberAngle);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-p.size * 2.2, 0);
      ctx.quadraticCurveTo(0, p.size, p.size * 2.2, -0.5);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
  if (changed) updateDustHud();
}

function renderVinylVisualizer(active) {
  if (!vinylVizCanvas) return;
  const ctx = vinylVizCanvas.getContext('2d');
  if (!ctx) return;
  const w = vinylVizCanvas.width;
  const h = vinylVizCanvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const innerR = w * 0.422;
  const barCount = 64;
  ctx.clearRect(0, 0, w, h);

  const profile = lpProfiles[activeLpKey] || lpProfiles.classic;
  const hasRealFft = active && soundEngine.getAnalyserData(fftBins);
  fallbackPhase += active ? 0.075 : 0.012;

  let bassSum = 0;
  let trebleSum = 0;

  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < barCount; i += 1) {
    let mag = 0.04;
    if (active && !prefersReducedMotion) {
      if (hasRealFft) {
        const binIdx = Math.min(fftBins.length - 1, Math.floor((i % 32) * 1.4));
        mag = fftBins[binIdx] / 255;
      } else {
        // Gentle procedural pulse fallback if analyser is muted / file:// origin
        const wave = Math.sin(fallbackPhase * 1.9 + i * 0.42) * 0.5 + 0.5;
        const beat = Math.pow(Math.sin(fallbackPhase * 1.15) * 0.5 + 0.5, 2.2);
        mag = 0.08 + wave * 0.24 + beat * 0.26;
      }
    }
    if (i < 10) bassSum += mag;
    if (i > 42) trebleSum += mag;

    const ang = (i / barCount) * Math.PI * 2;
    const len = 4 + mag * 34;
    const x1 = Math.cos(ang) * innerR;
    const y1 = Math.sin(ang) * innerR;
    const x2 = Math.cos(ang) * (innerR + len);
    const y2 = Math.sin(ang) * (innerR + len);
    ctx.strokeStyle = `rgba(${profile.vizColor}, ${(0.18 + mag * 0.72).toFixed(2)})`;
    ctx.lineWidth = active ? 2.6 : 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();

  if (vinylWrapEl) {
    const bass = active && !prefersReducedMotion ? Math.min(1, bassSum / 7.5) : 0;
    const treble = active && !prefersReducedMotion ? Math.min(1, trebleSum / 14) : 0;
    vinylWrapEl.style.setProperty('--bass-pulse', bass.toFixed(3));
    vinylWrapEl.style.setProperty('--treble-glow', treble.toFixed(3));
  }
}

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
  soundEngine.connectTurntableMedia(turntableAudio);
  soundEngine.setLpProfile(activeLpKey);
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
  // Smooth inertial ramp for cue pause/resume + RPM mode + LP pressing speed + scratch inertia + scroll velocity boost
  const activeMode = rpmModes[rpmModeIdx];
  const lpProfile = lpProfiles[activeLpKey] || lpProfiles.classic;
  const targetSpeed = turntablePaused ? 0 : activeMode.rate * lpProfile.rate;
  platterSpeed += (targetSpeed - platterSpeed) * 0.06;
  scratchRateBoost *= 0.88;

  if (!isScratching) {
    const timeDir = window.__timeStoneReverse ? -1.45 : 1;
    const baseDelta = activeMode.spin * (platterSpeed / Math.max(0.01, activeMode.rate)) * timeDir;
    vinylAngle = (vinylAngle + baseDelta + (scrollBoost * Math.min(1, platterSpeed)) + scratchInertia + 360) % 360;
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
  if (storyStage && kiteCanvas) {
    const rect = storyStage.getBoundingClientRect();
    const vh = window.innerHeight;
    if (rect.bottom < -120 || rect.top > vh + 120) {
      if (navEl) navEl.classList.toggle('collapsed', window.scrollY > 40);
      soundEngine.setVinylLevel(0);
      soundEngine.needleDrop(false);
      if (turntableAudio) {
        curTrackVol += (0 - curTrackVol) * 0.1;
        turntableAudio.volume = Math.max(0, Math.min(1, curTrackVol));
        if (!isScratching && curTrackVol < 0.015 && !turntableAudio.paused) {
          turntableAudio.pause();
        }
      }
      requestAnimationFrame(animateTurntable);
      return;
    }
    const maxScroll = Math.max(1, storyStage.offsetHeight - vh);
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

    // KITE knockout zoom (0 -> 0.36) — viewport-locked canvas, zero clipping or black boxes
    const zoomP = Math.min(1, p / 0.36);
    const scale = 1 + Math.pow(zoomP, 2.2) * 18;
    const fade = p > 0.28 ? Math.max(0, 1 - (p - 0.28) / 0.08) : 1;
    drawKiteKnockout(scale, fade);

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

    if (homeVisible && p >= 0.22) {
      if (soundEngine.isEnabled()) soundEngine.connectTurntableMedia(turntableAudio);
      renderVinylVisualizer(shouldPlaySong && curTrackVol > 0.04);
      renderVinylDust();
    }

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

if (lenis) lenis.on('scroll', updateSpiralDiary);
else window.addEventListener('scroll', updateSpiralDiary, { passive: true });
updateSpiralDiary();

/* --- Scrapbook Interactive Suite: 3D Flip Polaroids, Sticker Tray & Live Highlighter --- */
(() => {
  const diaryBook = document.querySelector('.diary-book');
  const toolbar = document.querySelector('#diary-toolbar');
  const drawer = document.querySelector('#sticker-drawer');
  const sheet = document.querySelector('#sticker-sheet');
  const drawerClose = document.querySelector('#sticker-drawer-close');
  const clearBtn = document.querySelector('#diary-clear-page');
  const liveEl = document.querySelector('#diary-live');
  if (!diaryBook || !diaryPagesList.length) return;

  const STICKER_STORAGE_KEY = 'kite-diary-stickers-v1';
  const INK_STORAGE_KEY = 'kite-diary-ink-v1';
  let activeTool = 'browse';
  let liveTimer = null;

  function announceDiary(msg) {
    if (!liveEl) return;
    liveEl.textContent = msg;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => { liveEl.textContent = ''; }, 1100);
  }

  function getActivePageIdx() {
    if (!diaryStage) return 0;
    const rect = diaryStage.getBoundingClientRect();
    const maxScroll = Math.max(1, diaryStage.offsetHeight - window.innerHeight);
    const p = Math.max(0, Math.min(1, -rect.top / maxScroll));
    return Math.min(diaryPagesList.length - 1, Math.floor(p * (diaryPagesList.length - 1)));
  }

  // 1. 3D Flip-Back Polaroids
  document.querySelectorAll('.polaroid-flipper').forEach((card) => {
    const front = card.querySelector('.polaroid-front');
    const back = card.querySelector('.polaroid-back');
    const toggleFlip = (e) => {
      if (e.target.closest('a')) return;
      if (activeTool === 'amber' || activeTool === 'blue' || activeTool === 'eraser') return;
      const flipped = card.classList.toggle('is-flipped');
      card.setAttribute('aria-pressed', String(flipped));
      front?.setAttribute('aria-hidden', String(flipped));
      back?.setAttribute('aria-hidden', String(!flipped));
      soundEngine.paperFlip();
      announceDiary(flipped ? 'Polaroid flipped to handwritten note' : 'Polaroid flipped to photo front');
    };
    card.addEventListener('click', toggleFlip);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleFlip(e);
      }
    });
  });

  // 2. Peel-and-Stick Sticker Tray (persisted in localStorage)
  const stickerCatalog = [
    { id: 'floppy', text: '💾 FLOPPY', tone: 'st-dark' },
    { id: 'chai', text: '☕ CHAI BREAK', tone: 'st-amber' },
    { id: 'kite', text: '🪁 KITE SRM', tone: 'st-blue' },
    { id: 'shipped', text: '★ SHIPPED', tone: 'st-mint' },
    { id: '3am', text: '⚡ 3AM COMMIT', tone: 'st-dark' },
    { id: 'figma', text: '🎨 PIXEL PERFECT', tone: 'st-rose' },
    { id: 'washi', text: 'WASHI TAPE', tone: 'st-tape' },
    { id: 'lgtm', text: '✓ LGTM', tone: 'st-mint' },
    { id: 'hotfix', text: '🔥 HOTFIX', tone: 'st-rose' },
    { id: 'lofi', text: '🎧 LO-FI MIX', tone: 'st-blue' }
  ];

  let placedStickers = {};
  try {
    placedStickers = JSON.parse(localStorage.getItem(STICKER_STORAGE_KEY) || '{}') || {};
  } catch (_) {
    placedStickers = {};
  }

  function saveStickers() {
    try { localStorage.setItem(STICKER_STORAGE_KEY, JSON.stringify(placedStickers)); } catch (_) {}
  }

  function mountStickerEl(pageIdx, item) {
    const pageEl = diaryPagesList[pageIdx];
    const layer = pageEl?.querySelector('.diary-sticker-layer');
    if (!layer) return;

    const el = document.createElement('div');
    el.className = `diary-sticker-item ${item.tone || 'st-amber'}`;
    el.tabIndex = 0;
    el.dataset.stickerUid = item.uid;
    el.style.left = `${item.x}%`;
    el.style.top = `${item.y}%`;
    el.style.setProperty('--st-rot', `${item.rot}deg`);
    el.setAttribute('aria-label', `${item.text} sticker. Use arrow keys to move or Backspace to remove.`);
    el.textContent = item.text;

    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'st-remove';
    rm.setAttribute('aria-label', `Remove ${item.text} sticker`);
    rm.textContent = '×';
    rm.addEventListener('click', (e) => {
      e.stopPropagation();
      removeSticker(pageIdx, item.uid, el);
    });
    el.appendChild(rm);

    const clampAndCommit = (pctX, pctY) => {
      item.x = Math.max(8, Math.min(92, pctX));
      item.y = Math.max(8, Math.min(92, pctY));
      el.style.left = `${item.x.toFixed(1)}%`;
      el.style.top = `${item.y.toFixed(1)}%`;
      saveStickers();
    };

    let dragStart = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target === rm) return;
      e.stopPropagation();
      const lr = layer.getBoundingClientRect();
      dragStart = {
        ox: e.clientX - (lr.left + (item.x / 100) * lr.width),
        oy: e.clientY - (lr.top + (item.y / 100) * lr.height)
      };
      el.classList.add('is-dragging');
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!dragStart || !el.hasPointerCapture(e.pointerId)) return;
      const lr = layer.getBoundingClientRect();
      clampAndCommit(
        ((e.clientX - dragStart.ox - lr.left) / lr.width) * 100,
        ((e.clientY - dragStart.oy - lr.top) / lr.height) * 100
      );
    });
    el.addEventListener('lostpointercapture', () => {
      if (!dragStart) return;
      dragStart = null;
      el.classList.remove('is-dragging');
      announceDiary(`${item.text} sticker moved`);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); clampAndCommit(item.x - 2.5, item.y); announceDiary('Sticker moved left'); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); clampAndCommit(item.x + 2.5, item.y); announceDiary('Sticker moved right'); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); clampAndCommit(item.x, item.y - 3); announceDiary('Sticker moved up'); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); clampAndCommit(item.x, item.y + 3); announceDiary('Sticker moved down'); }
      else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        removeSticker(pageIdx, item.uid, el);
      }
    });

    layer.appendChild(el);
  }

  function removeSticker(pageIdx, uid, el) {
    placedStickers[pageIdx] = (placedStickers[pageIdx] || []).filter((s) => s.uid !== uid);
    saveStickers();
    el?.remove();
    soundEngine.xpClick();
    announceDiary('Sticker removed');
  }

  function addStickerToPage(pageIdx, spec, xPct, yPct) {
    const item = {
      uid: `st_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
      text: spec.text,
      tone: spec.tone,
      x: typeof xPct === 'number' ? Math.max(10, Math.min(90, xPct)) : 52 + (Math.random() - 0.5) * 32,
      y: typeof yPct === 'number' ? Math.max(12, Math.min(88, yPct)) : 32 + (Math.random() - 0.5) * 30,
      rot: Math.round((Math.random() - 0.5) * 16)
    };
    if (!placedStickers[pageIdx]) placedStickers[pageIdx] = [];
    placedStickers[pageIdx].push(item);
    saveStickers();
    mountStickerEl(pageIdx, item);
    soundEngine.paperFlip();
    announceDiary(`Added ${spec.text} sticker to page ${pageIdx + 1}`);
  }

  // Hydrate saved stickers
  Object.entries(placedStickers).forEach(([pKey, list]) => {
    const idx = Number(pKey);
    if (Array.isArray(list)) list.forEach((item) => mountStickerEl(idx, item));
  });

  // Render wax-paper sticker sheet (click to stamp OR drag directly onto page)
  if (sheet) {
    stickerCatalog.forEach((spec) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sticker-pick ${spec.tone}`;
      btn.textContent = spec.text;
      btn.draggable = true;
      btn.addEventListener('click', () => {
        addStickerToPage(getActivePageIdx(), spec);
      });
      btn.addEventListener('dragstart', (e) => {
        e.dataTransfer?.setData('text/plain', spec.id);
      });
      sheet.appendChild(btn);
    });
  }

  diaryPagesList.forEach((pageEl, pageIdx) => {
    pageEl.addEventListener('dragover', (e) => {
      if (e.dataTransfer?.types?.includes('text/plain')) e.preventDefault();
    });
    pageEl.addEventListener('drop', (e) => {
      const id = e.dataTransfer?.getData('text/plain');
      const spec = stickerCatalog.find((s) => s.id === id);
      if (!spec) return;
      e.preventDefault();
      const r = pageEl.getBoundingClientRect();
      addStickerToPage(pageIdx, spec, ((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
    });
  });

  // 3. Live Highlighter Marker Canvases (persisted per page in localStorage)
  let savedInk = {};
  try {
    savedInk = JSON.parse(localStorage.getItem(INK_STORAGE_KEY) || '{}') || {};
  } catch (_) {
    savedInk = {};
  }
  const pageCanvases = [];

  function saveInk(pageIdx, canvas) {
    try {
      savedInk[pageIdx] = canvas.toDataURL('image/png');
      localStorage.setItem(INK_STORAGE_KEY, JSON.stringify(savedInk));
    } catch (_) {}
  }

  function sizeAndHydrateCanvas(pageIdx, canvas, restoreDataUrl) {
    const pageEl = diaryPagesList[pageIdx];
    if (!pageEl) return;
    const w = Math.max(300, Math.round(pageEl.clientWidth || 900));
    const h = Math.max(240, Math.round(pageEl.clientHeight || 600));
    if (canvas.width === w && canvas.height === h && !restoreDataUrl) return;
    let snapshot = restoreDataUrl || null;
    if (!snapshot && canvas.width > 0 && canvas.height > 0) {
      try { snapshot = canvas.toDataURL('image/png'); } catch (_) {}
    }
    canvas.width = w;
    canvas.height = h;
    if (snapshot) {
      const img = new Image();
      img.onload = () => {
        const c = canvas.getContext('2d');
        c?.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = snapshot;
    }
  }

  diaryPagesList.forEach((pageEl, pageIdx) => {
    const canvas = pageEl.querySelector('.diary-draw-layer');
    if (!canvas) return;
    pageCanvases[pageIdx] = canvas;
    sizeAndHydrateCanvas(pageIdx, canvas, savedInk[pageIdx] || null);

    let drawing = false;
    let lastPt = null;
    const getPt = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * canvas.width,
        y: ((e.clientY - r.top) / r.height) * canvas.height
      };
    };

    const drawStroke = (pt) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      if (activeTool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = 34;
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineWidth = 22;
        ctx.lineCap = 'butt';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = activeTool === 'blue' ? 'rgba(74, 132, 224, 0.28)' : 'rgba(218, 152, 54, 0.30)';
      }
      ctx.beginPath();
      ctx.moveTo(lastPt ? lastPt.x : pt.x - 1, lastPt ? lastPt.y : pt.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.restore();
      lastPt = pt;
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (activeTool !== 'amber' && activeTool !== 'blue' && activeTool !== 'eraser') return;
      e.preventDefault();
      drawing = true;
      lastPt = getPt(e);
      canvas.setPointerCapture(e.pointerId);
      drawStroke(lastPt);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      drawStroke(getPt(e));
    });
    const finishStroke = () => {
      if (!drawing) return;
      drawing = false;
      lastPt = null;
      saveInk(pageIdx, canvas);
    };
    canvas.addEventListener('pointerup', finishStroke);
    canvas.addEventListener('pointercancel', finishStroke);
  });

  window.addEventListener('resize', () => {
    pageCanvases.forEach((canvas, idx) => sizeAndHydrateCanvas(idx, canvas));
  });

  // 4. Toolbar Switching & Clear Page
  const toolButtons = [...(toolbar?.querySelectorAll('[data-dtool]') || [])];
  function setDiaryTool(tool) {
    activeTool = tool;
    diaryBook.classList.toggle('mode-draw', tool === 'amber' || tool === 'blue');
    diaryBook.classList.toggle('mode-eraser', tool === 'eraser');
    const showStickers = tool === 'stickers';
    if (drawer) drawer.hidden = !showStickers;
    toolButtons.forEach((btn) => {
      const active = btn.dataset.dtool === tool;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
      if (btn.dataset.dtool === 'stickers') btn.setAttribute('aria-expanded', String(showStickers));
    });
    soundEngine.xpClick();
  }

  toolButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.dtool;
      if (next === 'stickers' && activeTool === 'stickers') setDiaryTool('browse');
      else setDiaryTool(next);
    });
  });
  drawerClose?.addEventListener('click', () => setDiaryTool('browse'));

  clearBtn?.addEventListener('click', () => {
    const idx = getActivePageIdx();
    const canvas = pageCanvases[idx];
    if (canvas) {
      const c = canvas.getContext('2d');
      c?.clearRect(0, 0, canvas.width, canvas.height);
      delete savedInk[idx];
      try { localStorage.setItem(INK_STORAGE_KEY, JSON.stringify(savedInk)); } catch (_) {}
    }
    placedStickers[idx] = [];
    saveStickers();
    const layer = diaryPagesList[idx]?.querySelector('.diary-sticker-layer');
    if (layer) layer.innerHTML = '';
    soundEngine.xpClick();
    announceDiary(`Cleared ink and stickers on page ${idx + 1}`);
  });
})();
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
  // Split brick wall into 6 GPU-safe 100vw segments (eliminates missing tile dropouts)
  const segFrag = document.createDocumentFragment();
  for (let s = 0; s < 6; s += 1) {
    const seg = document.createElement('div');
    seg.className = 'alley-brick-seg';
    seg.style.left = `${s * 100}vw`;
    segFrag.appendChild(seg);
  }
  alleyWall.appendChild(segFrag);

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
    const paverCount = 32;
    for (let s = 0; s < paverCount; s += 1) {
      const slab = document.createElement('div');
      slab.className = 'alley-stepping-slab';
      const w = Math.round(126 + rand() * 88);
      const h = Math.round(74 + rand() * 34);
      const leftVw = 12 + s * 17.2 + (rand() - 0.5) * 2.2;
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
    for (let r = 0; r < 36; r += 1) {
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
    for (let pb = 0; pb < 56; pb += 1) {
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

const eventNumEl = document.querySelector('#event-number');
const eventTitleEl = document.querySelector('#event-title');
const eventDescEl = document.querySelector('#event-desc');
let lastEventIdx = -1;
let cachedRays = null;
let cachedPools = null;
const rayLeftVw = [];

let lastAlleyPan = -1;
let lastTiltKey = '';
function updateAlleyWall() {
  if (!alleyStage || !alleyWorld) {
    requestAnimationFrame(updateAlleyWall);
    return;
  }
  const rect = alleyStage.getBoundingClientRect();
  const vh = window.innerHeight;
  // Skip ALL heavy DOM/3D work whenever #events is scrolled out of view
  if (rect.bottom < -160 || rect.top > vh + 160) {
    soundEngine.setAlleyLevel(0);
    requestAnimationFrame(updateAlleyWall);
    return;
  }

  const maxScroll = Math.max(1, alleyStage.offsetHeight - vh);
  const p = Math.max(0, Math.min(1, -rect.top / maxScroll));

  const maxPanVw = 460;
  const panVw = p * maxPanVw;
  if (Math.abs(panVw - lastAlleyPan) > 0.02) {
    lastAlleyPan = panVw;
    alleyWorld.style.transform = `translate3d(${-panVw.toFixed(2)}vw, 0, 0)`;
  }

  const idx = Math.min(events.length - 1, Math.floor(p * events.length));
  if (idx !== lastEventIdx) {
    lastEventIdx = idx;
    const ev = events[idx];
    if (eventNumEl) eventNumEl.textContent = String(idx + 1).padStart(2, '0');
    if (eventTitleEl) eventTitleEl.textContent = ev[0];
    if (eventDescEl) eventDescEl.textContent = ev[1].toUpperCase();
    if (alleyMinimap) {
      alleyMinimap.style.backgroundImage = `url('${asset(ev[2])}')`;
    }
  }
  const alleyVisible = rect.top < vh * 0.6 && rect.bottom > vh * 0.4;
  soundEngine.setAlleyLevel(alleyVisible ? 1 : 0);

  curTiltX += (targetTiltX - curTiltX) * 0.08;
  curTiltY += (targetTiltY - curTiltY) * 0.08;
  const tiltKey = `${curTiltX.toFixed(2)},${curTiltY.toFixed(2)},${panVw.toFixed(1)}`;
  if (tiltKey !== lastTiltKey) {
    lastTiltKey = tiltKey;
    if (alleyWall) {
      if (!cachedRays) {
        cachedRays = [...alleyWall.querySelectorAll('.alley-sunray')];
        cachedPools = [...document.querySelectorAll('.alley-sidewalk .alley-floor-light')];
        cachedRays.forEach((ray) => {
          rayLeftVw.push(parseFloat(ray.style.left) || 50);
        });
      }
      cachedRays.forEach((ray, i) => {
        const relX = Math.max(-1.5, Math.min(1.5, ((rayLeftVw[i] + 15 - panVw) - 50) / 50));
        if (Math.abs(relX) > 1.45) return;
        const angle = -13 + curTiltY * 0.48 - relX * 3.8;
        const scaleY = Math.max(0.9, Math.min(1.12, 1 - curTiltX * 0.008));
        const sheen = Math.max(0.55, Math.min(1.0, 0.88 - Math.abs(relX) * 0.14 + curTiltX * 0.006));

        ray.style.transform = `translate3d(${(curTiltY * 1.4).toFixed(1)}px, 0, 46px) rotate(${angle.toFixed(2)}deg) scaleY(${scaleY.toFixed(3)})`;
        ray.style.opacity = sheen.toFixed(2);

        const pool = cachedPools[i];
        if (pool) {
          const shiftX = curTiltY * 3.4 - relX * 20;
          const scalePool = Math.max(0.88, Math.min(1.2, 1 + Math.abs(curTiltY) * 0.01));
          pool.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${(curTiltX * 0.7).toFixed(1)}px, 9px) scaleX(${scalePool.toFixed(2)})`;
          pool.style.opacity = Math.max(0.45, Math.min(0.95, sheen * 0.9)).toFixed(2);
        }
      });
    }
    if (alleyCamera) {
      alleyCamera.style.transform = `translate3d(${(-curTiltY * 1.4).toFixed(1)}px, ${(curTiltX * 1.4).toFixed(1)}px, 0) rotateX(${curTiltX.toFixed(2)}deg) rotateY(${curTiltY.toFixed(2)}deg)`;
    }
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
const winLeaderboard = document.querySelector('#win-leaderboard');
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
  paint: { el: winPaint, tab: document.querySelector('#tb-paint'), manualState: 'closed', maximized: false, dynamicTab: true },
  leaderboard: { el: winLeaderboard, tab: document.querySelector('#tb-leaderboard'), manualState: 'closed', maximized: false, dynamicTab: true },
  recycle: { el: document.querySelector('#win-recycle'), tab: document.querySelector('#tb-recycle'), manualState: 'closed', maximized: false, dynamicTab: true },
  messenger: { el: document.querySelector('#win-messenger'), tab: document.querySelector('#tb-messenger'), manualState: 'closed', maximized: false, dynamicTab: true },
  winamp: { el: document.querySelector('#win-winamp'), tab: document.querySelector('#tb-winamp'), manualState: 'closed', maximized: false, dynamicTab: true },
  arcade: { el: document.querySelector('#win-arcade'), tab: document.querySelector('#tb-arcade'), manualState: 'closed', maximized: false, dynamicTab: true },
  pass: { el: document.querySelector('#win-pass'), tab: document.querySelector('#tb-pass'), manualState: 'closed', maximized: false, dynamicTab: true },
  errorgen: { el: document.querySelector('#win-errorgen'), tab: document.querySelector('#tb-errorgen'), manualState: 'closed', maximized: false, dynamicTab: true },
  usbfolder: { el: document.querySelector('#win-usbfolder'), tab: document.querySelector('#tb-usbfolder'), manualState: 'closed', maximized: false, dynamicTab: true },
  display: { el: document.querySelector('#win-display'), tab: document.querySelector('#tb-display'), manualState: 'closed', maximized: false, dynamicTab: true }
};
const dynamicXpKeys = ['terminal', 'readme', 'paint', 'leaderboard', 'recycle', 'messenger', 'winamp', 'arcade', 'pass', 'errorgen', 'usbfolder', 'display'];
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

// Target upcoming flagship event (~14 days ahead so countdown is always live)
const nextEventTarget = Date.now() + 14 * 24 * 60 * 60 * 1000;
function formatCountdown() {
  const diff = Math.max(0, nextEventTarget - Date.now());
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return `${String(d).padStart(2, '0')}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}
setInterval(() => {
  const cd = document.querySelector('#ie-countdown-timer');
  if (cd) cd.textContent = formatCountdown();
}, 1000);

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
        <span>online now · <b class="sync-pill" id="ie-sync-badge">LOCAL DEMO</b></span>
      </div>
      <div class="ie-countdown-card">
        <div>
          <strong>📌 Next Up: KITE BUILDATHON '27</strong>
          <small>SRM IST Ramapuram · Main Block &amp; KITE Lab · Recruitment open</small>
        </div>
        <div class="ie-countdown-timer" id="ie-countdown-timer">${formatCountdown()}</div>
        <div class="ie-join-links">
          <a href="https://forms.gle/kite-srmrmp-join" target="_blank" rel="noopener">Join KITE 2026–27 ↗</a>
          <a class="secondary" href="https://chat.whatsapp.com/kite-srmrmp" target="_blank" rel="noopener">WhatsApp Community ↗</a>
          <a class="secondary" href="https://discord.gg/kite-srmrmp" target="_blank" rel="noopener">Discord Server ↗</a>
        </div>
      </div>
      <form class="ie-composer" id="ie-wall-form">
        <input type="text" class="ie-author" id="ie-wall-author" placeholder="Your name" maxlength="32" autocomplete="off">
        <input type="text" id="ie-wall-input" placeholder="Write something on the kitebook wall..." maxlength="140" autocomplete="off">
        <button type="submit">Post</button>
      </form>
      <div class="gdgbook-wall-head">▾ The Wall <span>${kitebookPosts.length} posts</span></div>
      ${kitebookPosts.map((post, idx) => {
        const safeImg = typeof post.img === 'string' && /^https:\/\/[^\s'"]+$/.test(post.img) ? post.img : '';
        return `
        <div class="gdgbook-post">
          <p><b>${escapeHtml(post.author || 'Guest Visitor')}</b> ${escapeHtml(post.action || 'wrote on the wall')}</p>
          <p>${escapeHtml(post.text || '')}</p>
          ${safeImg ? `<div class="gdgbook-photo" style="background-image:url('${safeImg}')"></div>` : ''}
          <button type="button" class="ie-like-btn ${post.likedByMe ? 'is-liked' : ''}" data-like-id="${escapeHtml(post.id || '')}" data-like-idx="${idx}">👍 ${post.likedByMe ? 'Liked' : 'Like'} (${Number(post.likes) || 0})</button>
        </div>
      `;
      }).join('')}
    `;
    const ieSync = ieViewport.querySelector('#ie-sync-badge');
    if (ieSync && window.kiteBackend) {
      const live = window.kiteBackend.mode === 'firebase';
      ieSync.textContent = live ? 'LIVE · FIREBASE' : 'LOCAL DEMO';
      ieSync.classList.toggle('is-live', live);
    }
    ieViewport.querySelector('#ie-wall-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const authorInp = ieViewport.querySelector('#ie-wall-author');
      const inp = ieViewport.querySelector('#ie-wall-input');
      const txt = inp?.value.trim();
      const author = authorInp?.value.trim() || 'Guest Visitor';
      if (!txt) return;
      soundEngine.xpClick();
      if (window.kiteBackend) {
        inp.value = '';
        try {
          await window.kiteBackend.addPost(author, txt);
        } catch (err) {
          showEggToast(`Post failed: ${err?.message || 'try again'}`);
        }
      } else {
        kitebookPosts.unshift({ id: `local_${Date.now()}`, author, action: 'wrote on the wall', text: txt, img: '', likes: 0 });
        navigateIe('kitebook');
      }
    });
    ieViewport.querySelectorAll('.ie-like-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        soundEngine.xpClick();
        const postId = btn.dataset.likeId;
        if (window.kiteBackend && postId) {
          try {
            await window.kiteBackend.toggleLike(postId);
          } catch (err) {
            showEggToast(`Like failed: ${err?.message || 'try again'}`);
          }
        } else {
          const idx = Number(btn.dataset.likeIdx);
          if (kitebookPosts[idx]) {
            kitebookPosts[idx].likes += 1;
            btn.textContent = `👍 Like (${kitebookPosts[idx].likes})`;
          }
        }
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

/* --- Terminal Composer Tribute Audio Clips (with smooth fade-out) --- */
const TERMINAL_TRIBUTES = {
  raaja: {
    src: 'assets/raaja-thenpaandi-cheemayile.mp3',
    fallbackDur: 11.89,
    msg: 'Maestro Ilaiyaraaja — Thenpaandi Cheemayile'
  },
  arr: {
    src: 'assets/arr-new-york-nagaram.mp3',
    fallbackDur: 11.89,
    msg: 'A.R. Rahman — New York Nagaram'
  },
  anirudh: {
    src: 'assets/anirudh-once-upon-a-time.mp3',
    fallbackDur: 8.92,
    msg: 'Anirudh — Once Upon a Time (full mass energy mode!)'
  }
};
const tributeAudioMap = {};
let activeTributeAudio = null;
let tributeFadeRaf = null;

function stopTributeFade() {
  if (tributeFadeRaf !== null) {
    cancelAnimationFrame(tributeFadeRaf);
    tributeFadeRaf = null;
  }
}

function playTributeClip(key) {
  const cfg = TERMINAL_TRIBUTES[key];
  if (!cfg) return;

  const peakVol = 0.85;
  const fadeInSec = 0.12;
  const fadeOutSec = 2.8;

  stopTributeFade();
  if (activeTributeAudio) {
    activeTributeAudio.pause();
    activeTributeAudio.currentTime = 0;
    activeTributeAudio.volume = 0;
  }

  let audio = tributeAudioMap[key];
  if (!audio) {
    audio = new Audio(cfg.src);
    audio.preload = 'none';
    tributeAudioMap[key] = audio;
  }
  activeTributeAudio = audio;
  audio.currentTime = 0;
  audio.volume = 0;

  const stepFade = () => {
    if (activeTributeAudio !== audio || audio.paused || audio.ended) {
      stopTributeFade();
      return;
    }
    const dur = Number.isFinite(audio.duration) && audio.duration > 0
      ? audio.duration
      : cfg.fallbackDur;
    const t = audio.currentTime;
    const fadeOutStart = Math.max(fadeInSec, dur - fadeOutSec);

    if (t < fadeInSec) {
      audio.volume = peakVol * (t / fadeInSec);
    } else if (t >= fadeOutStart) {
      const p = Math.min(1, (t - fadeOutStart) / Math.max(0.01, dur - fadeOutStart));
      // Smooth cosine ease-out
      audio.volume = peakVol * 0.5 * (1 + Math.cos(Math.PI * p));
    } else {
      audio.volume = peakVol;
    }

    tributeFadeRaf = requestAnimationFrame(stepFade);
  };

  audio.onended = () => {
    if (activeTributeAudio === audio) stopTributeFade();
    audio.currentTime = 0;
    audio.volume = 0;
  };

  const playPromise = audio.play();
  if (playPromise && typeof playPromise.then === 'function') {
    playPromise.then(() => {
      tributeFadeRaf = requestAnimationFrame(stepFade);
    }).catch(() => {
      stopTributeFade();
    });
  } else {
    tributeFadeRaf = requestAnimationFrame(stepFade);
  }
}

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
      '  open <app>      Open kitebook | council | readme | paint | errorgen',
      '  latenight on/off Toggle 2 AM rain & CRT phosphor ambience',
      '  kitey           Summon the Kitey desktop assistant',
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
    const msg = TERMINAL_TRIBUTES[cmd].msg;
    playTributeClip(cmd);
    printTerm(`♪ Tribute: ${msg}`);
    showEggToast(`♪ ${msg}`, `cmd-${cmd}`);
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
  } else if (cmd === 'errorgen') {
    printTerm('Launching ErrorGen.exe sticker maker...');
    openXpWin('errorgen');
  } else if (cmd === 'kitey') {
    window.kiteFeatures?.summonKitey?.();
    printTerm('Kitey assistant summoned!');
  } else if (cmd === 'latenight' || cmd === 'latenight on' || cmd === 'latenight off') {
    const mode = cmd === 'latenight on' ? true : cmd === 'latenight off' ? false : undefined;
    const active = window.kiteFeatures?.setLateNight?.(mode);
    printTerm(`Late-Night Commit mode: ${active ? 'ENABLED (2 AM desk vibe)' : 'DISABLED'}`);
  } else if (cmd.startsWith('open ')) {
    const app = cmd.replace('open ', '').trim();
    if (['kitebook', 'council', 'readme', 'paint', 'wmp', 'errorgen', 'usbfolder'].includes(app)) {
      printTerm(`Launching ${app}...`);
      openXpWin(app);
    } else {
      printTerm(`App not found: "${app}". Try kitebook, council, readme, paint, or errorgen.`);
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
      dynamicXpKeys.forEach((k) => {
        if (!xpWins[k]) return;
        xpWins[k].manualState = 'closed';
        if (xpWins[k].tab) xpWins[k].tab.hidden = true;
      });
    }
  }

  // Keep dynamic app windows in sync
  dynamicXpKeys.forEach((k) => {
    const w = xpWins[k];
    if (!w) return;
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
      biosPageSection.style.filter = `brightness(${brightness.toFixed(2)})`;
      biosPageSection.style.borderRadius = `${radiusPx.toFixed(1)}px`;
      biosPageSection.style.boxShadow =
        haloAlpha > 0.02
          ? `0 0 ${Math.round(60 + haloAlpha * 80)}px ${Math.round(20 + haloAlpha * 40)}px rgba(255, 255, 255, ${haloAlpha.toFixed(2)})`
          : '';
    }
  }
}

if (lenis) lenis.on('scroll', updateXpChoreography);
else window.addEventListener('scroll', updateXpChoreography, { passive: true });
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
    .bindPopup('<strong>SRM Institute of Science and Technology</strong><br>Main Block · Ramapuram Campus, Bharathi Salai<br>Chennai – 600 089, Tamil Nadu');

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

  // Toggleable SRM Ramapuram Campus Landmark Pins
  const makeLandmarkIcon = (emoji, bg) => L.divIcon({
    className: 'bios-landmark-pin',
    html: `<span style="display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:${bg};color:#fff;border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.4);font-size:14px">${emoji}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16]
  });

  const landmarkMarkers = {
    main: srmMarker,
    auditorium: L.marker([13.03365, 80.17995], { icon: makeLandmarkIcon('🎤', '#7c3aed') })
      .bindPopup('<strong>TRS Auditorium</strong><br>Keynotes, Pitch Perfect &amp; Flagship Events'),
    lab: L.marker([13.03215, 80.17825], { icon: makeLandmarkIcon('💻', '#059669') })
      .bindPopup('<strong>KITE Hangout &amp; Lab</strong><br>Weekly sprints, code jams &amp; builder meetups')
  };

  document.querySelectorAll('.bios-pin-btn[data-pin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.pin;
      const marker = landmarkMarkers[key];
      if (!marker) return;
      const active = btn.classList.toggle('active');
      btn.setAttribute('aria-pressed', String(active));
      soundEngine.biosBeep(active ? 940 : 620, 0.035, 0.045);
      if (active) {
        marker.addTo(map);
        map.flyTo(marker.getLatLng(), 17, { duration: 0.7 });
        marker.openPopup();
      } else {
        map.removeLayer(marker);
      }
    });
  });

  document.querySelector('#bios-map-reset')?.addEventListener('click', () => {
    soundEngine.biosBeep(800, 0.035, 0.045);
    map.flyTo(srmCoords, 16, { duration: 0.7 });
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

/* --- Floating Chapter Scrubber Rail --- */
const chapterRail = document.querySelector('#chapter-rail');
const railDots = [...document.querySelectorAll('.rail-dot[data-chapter]')];

function jumpToChapter(key) {
  soundEngine.xpClick();
  if (key === 'boot') {
    if (lenis) lenis.scrollTo(0, { duration: 0.9 });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  } else if (key === 'vinyl' && storyStage) {
    const maxScroll = Math.max(1, storyStage.offsetHeight - window.innerHeight);
    const targetY = storyStage.offsetTop + maxScroll * 0.44;
    if (lenis) lenis.scrollTo(targetY, { duration: 0.9 });
    else window.scrollTo({ top: targetY, behavior: 'smooth' });
  } else if (key === 'diary') {
    const el = document.querySelector('#what-we-do');
    if (el) (lenis ? lenis.scrollTo(el) : el.scrollIntoView({ behavior: 'smooth' }));
  } else if (key === 'alley') {
    const el = document.querySelector('#events');
    if (el) (lenis ? lenis.scrollTo(el) : el.scrollIntoView({ behavior: 'smooth' }));
  } else if (key === 'xp') {
    const el = document.querySelector('#desktop');
    if (el) (lenis ? lenis.scrollTo(el) : el.scrollIntoView({ behavior: 'smooth' }));
  } else if (key === 'bios') {
    const el = document.querySelector('#contact');
    if (el) (lenis ? lenis.scrollTo(el) : el.scrollIntoView({ behavior: 'smooth' }));
  }
}

railDots.forEach((dot) => {
  dot.addEventListener('click', () => jumpToChapter(dot.dataset.chapter));
});

function syncChapterRail() {
  if (!chapterRail) return;
  const vh = window.innerHeight;
  let active = 'boot';
  const rContact = biosPageSection?.getBoundingClientRect();
  const rXp = xpStage?.getBoundingClientRect();
  const rAlley = alleyStage?.getBoundingClientRect();
  const rDiary = diaryStage?.getBoundingClientRect();
  const rHome = storyStage?.getBoundingClientRect();

  if (rContact && rContact.top < vh * 0.55) active = 'bios';
  else if (rXp && rXp.top < vh * 0.55) active = 'xp';
  else if (rAlley && rAlley.top < vh * 0.55) active = 'alley';
  else if (rDiary && rDiary.top < vh * 0.55) active = 'diary';
  else if (rHome) {
    const maxS = Math.max(1, storyStage.offsetHeight - vh);
    const pHome = Math.max(0, Math.min(1, -rHome.top / maxS));
    active = pHome >= 0.30 ? 'vinyl' : 'boot';
  }
  railDots.forEach((d) => d.classList.toggle('active', d.dataset.chapter === active));
  chapterRail.classList.toggle('on-bios', active === 'bios');
}
if (lenis) lenis.on('scroll', syncChapterRail);
else window.addEventListener('scroll', syncChapterRail, { passive: true });
syncChapterRail();

/* --- Join KITE Quick Buttons (Start Menu & Welcome Balloon) --- */
document.querySelector('#sm-join-kite')?.addEventListener('click', () => {
  openXpWin('kitebook');
  navigateIe('kitebook');
});
document.querySelector('#balloon-join')?.addEventListener('click', () => {
  if (xpBalloon) xpBalloon.hidden = true;
  openXpWin('kitebook');
  navigateIe('kitebook');
});

/* --- BIOS Email Copy-to-Clipboard [COPIED ✓], Arrow Navigation & F10 Reboot --- */
const biosRows = [...document.querySelectorAll('.bios-page a.bios-row')];
const biosEmailRow = document.querySelector('#bios-email-row');
const biosEmailVal = document.querySelector('#bios-email-val');
let biosKbdIdx = -1;
let emailResetTimer = null;

biosEmailRow?.addEventListener('click', (e) => {
  e.preventDefault();
  const addr = 'kite.srmrmp@gmail.com';
  const showCopied = () => {
    soundEngine.biosBeep(1180, 0.055, 0.06);
    if (biosEmailVal) biosEmailVal.textContent = '[COPIED ✓]';
    clearTimeout(emailResetTimer);
    emailResetTimer = setTimeout(() => {
      if (biosEmailVal) biosEmailVal.textContent = '[kite.srmrmp@gmail.com]';
    }, 2200);
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(addr).then(showCopied).catch(showCopied);
  } else {
    showCopied();
  }
});

function replayBiosReboot() {
  soundEngine.biosBeep(880, 0.08, 0.07);
  if (biosOverlay && !biosOverlay.hidden) biosOverlay.hidden = true;
  if (loader) {
    loader.classList.remove('done');
    if (loadPct) loadPct.textContent = '0%';
    if (bootLog) bootLog.textContent = 'SAVING CMOS SETTINGS...';
    let rp = 0;
    const steps = ['SAVING CMOS SETTINGS...', 'RESETTING BUS...', 'REBOOTING SYNÉCHEIA XP...', 'READY.'];
    const rTimer = setInterval(() => {
      rp = Math.min(100, rp + 8);
      if (loadPct) loadPct.textContent = `${rp}%`;
      if (bootLog) bootLog.textContent = steps[Math.min(steps.length - 1, Math.floor((rp / 100) * steps.length))];
      if (rp >= 100) {
        clearInterval(rTimer);
        window.scrollTo({ top: 0, behavior: 'auto' });
        if (lenis) lenis.scrollTo(0, { immediate: true });
        setTimeout(() => loader.classList.add('done'), 260);
      }
    }, 75);
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

document.querySelector('#bios-f10-reboot')?.addEventListener('click', replayBiosReboot);
document.querySelector('#bios-overlay-reboot')?.addEventListener('click', replayBiosReboot);

window.addEventListener('keydown', (e) => {
  if (e.key === 'F10') {
    e.preventDefault();
    replayBiosReboot();
    return;
  }
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || !biosPageSection || !biosRows.length) return;
  const r = biosPageSection.getBoundingClientRect();
  const onBios = r.top < window.innerHeight * 0.6 && r.bottom > window.innerHeight * 0.2;
  if (!onBios) return;

  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (e.key === 'ArrowDown') biosKbdIdx = (biosKbdIdx + 1) % biosRows.length;
    else biosKbdIdx = (biosKbdIdx - 1 + biosRows.length) % biosRows.length;
    biosRows.forEach((row, i) => row.classList.toggle('is-kbd-selected', i === biosKbdIdx));
    soundEngine.biosBeep(920, 0.028, 0.045);
  } else if (e.key === 'Enter' && biosKbdIdx >= 0 && biosRows[biosKbdIdx]) {
    e.preventDefault();
    biosRows[biosKbdIdx].click();
  }
});

/* =========================================================
   Synécheia XP Desktop Upgrades Suite
   1. Right-Click Context Menu -> Display Properties & Sticky Notes
   2. Recycle Bin of Rejected Ideas
   3. MSN / Yahoo-Style KITE Messenger (with Nudge!)
   4. Floating Winamp-Style 3-Band EQ Player
   5. XP Arcade (KiteRun.exe + Attendance Sweeper)
   6. Digital Builder ID Pass Generator (1080×1920 Story PNG)
   ========================================================= */
(() => {
  if (!xpBg) return;

  /* --- 1. Right-Click Context Menu, Sticky Notes & Display Properties --- */
  const ctxMenu = document.querySelector('#xp-ctx-menu');
  const iconsEl = document.querySelector('#xp-left-icons');
  const stickyLayer = document.querySelector('#xp-sticky-layer');
  const crtOverlay = document.querySelector('#xp-crt-overlay');
  const dispPreview = document.querySelector('#disp-preview');
  const crtRange = document.querySelector('#disp-crt-range');
  const crtValEl = document.querySelector('#disp-crt-val');

  const DISPLAY_KEY = 'kite-xp-display-v1';
  const NOTES_KEY = 'kite-xp-notes-v1';

  let dispPrefs = { wp: 'bliss', crt: 20 };
  try {
    const saved = JSON.parse(localStorage.getItem(DISPLAY_KEY) || 'null');
    if (saved && typeof saved === 'object') dispPrefs = { ...dispPrefs, ...saved };
  } catch (_) {}

  function applyDisplayPrefs(paintUrl = null) {
    xpBg.classList.remove('wp-midnight', 'wp-alley', 'wp-amber');
    dispPreview?.classList.remove('wp-midnight', 'wp-alley', 'wp-amber');
    xpBg.style.backgroundImage = '';
    if (dispPreview) dispPreview.style.backgroundImage = '';

    if (dispPrefs.wp === 'paint' && (paintUrl || dispPrefs.paintData)) {
      const url = paintUrl || dispPrefs.paintData;
      dispPrefs.paintData = url;
      xpBg.style.backgroundImage = `url('${url}')`;
      xpBg.style.backgroundSize = 'cover';
      xpBg.style.backgroundPosition = 'center';
      if (dispPreview) {
        dispPreview.style.backgroundImage = `url('${url}')`;
        dispPreview.style.backgroundSize = 'cover';
      }
    } else if (dispPrefs.wp !== 'bliss') {
      xpBg.classList.add(`wp-${dispPrefs.wp}`);
      dispPreview?.classList.add(`wp-${dispPrefs.wp}`);
    }

    const crtPct = Math.max(0, Math.min(100, Number(dispPrefs.crt) || 0));
    if (crtOverlay) crtOverlay.style.opacity = (crtPct / 100).toFixed(2);
    if (crtRange) crtRange.value = String(crtPct);
    if (crtValEl) crtValEl.textContent = `${crtPct}%`;

    document.querySelectorAll('#disp-wallpapers .wp-chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.wp === dispPrefs.wp);
    });
    try { localStorage.setItem(DISPLAY_KEY, JSON.stringify(dispPrefs)); } catch (_) {}
  }

  applyDisplayPrefs();

  document.querySelectorAll('#disp-wallpapers .wp-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      soundEngine.xpClick();
      const wp = chip.dataset.wp;
      if (wp === 'paint') {
        const pc = document.querySelector('#paint-canvas');
        if (!pc) return;
        dispPrefs.wp = 'paint';
        applyDisplayPrefs(pc.toDataURL('image/png'));
        showEggToast('Desktop wallpaper updated with your XP Paint art!', 'paint-wallpaper');
      } else {
        dispPrefs.wp = wp;
        applyDisplayPrefs();
      }
    });
  });

  crtRange?.addEventListener('input', () => {
    dispPrefs.crt = Number(crtRange.value);
    applyDisplayPrefs();
  });
  document.querySelector('#disp-apply')?.addEventListener('click', () => closeXpWin('display'));
  document.querySelector('#disp-reset')?.addEventListener('click', () => {
    dispPrefs = { wp: 'bliss', crt: 20 };
    applyDisplayPrefs();
    soundEngine.xpClick();
  });

  // Sticky Notes
  const noteColors = ['', 'note-mint', 'note-pink', 'note-sky'];
  const noteSwatches = ['#fef08a', '#bbf7d0', '#fbcfe8', '#bae6fd'];
  let notes = [];
  try {
    const raw = JSON.parse(localStorage.getItem(NOTES_KEY) || '[]');
    if (Array.isArray(raw)) notes = raw;
  } catch (_) {}

  function saveNotes() {
    try { localStorage.setItem(NOTES_KEY, JSON.stringify(notes)); } catch (_) {}
  }

  function mountNote(note) {
    if (!stickyLayer) return;
    const el = document.createElement('div');
    el.className = `xp-note ${note.color || ''}`.trim();
    el.style.left = `${note.x}px`;
    el.style.top = `${note.y}px`;
    el.innerHTML = `
      <div class="xp-note-head">
        <div class="xp-note-colors">${noteColors.map((cls, i) => `<button type="button" data-nc="${cls}" style="background:${noteSwatches[i]}" aria-label="Note color"></button>`).join('')}</div>
        <button type="button" class="xp-note-close" aria-label="Delete sticky note">✕</button>
      </div>
      <textarea placeholder="Write a quick campus note..."></textarea>
    `;
    const ta = el.querySelector('textarea');
    ta.value = note.text || '';
    ta.addEventListener('input', () => {
      note.text = ta.value;
      saveNotes();
    });
    el.querySelectorAll('[data-nc]').forEach((sw) => {
      sw.addEventListener('click', () => {
        note.color = sw.dataset.nc;
        el.className = `xp-note ${note.color || ''}`.trim();
        saveNotes();
      });
    });
    el.querySelector('.xp-note-close')?.addEventListener('click', () => {
      notes = notes.filter((n) => n.id !== note.id);
      saveNotes();
      el.remove();
      soundEngine.xpClose();
    });

    const head = el.querySelector('.xp-note-head');
    let dragOff = null;
    head?.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      const lr = stickyLayer.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      dragOff = { x: e.clientX - er.left, y: e.clientY - er.top, lr };
      head.setPointerCapture(e.pointerId);
    });
    head?.addEventListener('pointermove', (e) => {
      if (!dragOff || !head.hasPointerCapture(e.pointerId)) return;
      const nx = Math.max(8, Math.min(dragOff.lr.width - el.offsetWidth - 8, e.clientX - dragOff.lr.left - dragOff.x));
      const ny = Math.max(8, Math.min(dragOff.lr.height - el.offsetHeight - 8, e.clientY - dragOff.lr.top - dragOff.y));
      note.x = Math.round(nx);
      note.y = Math.round(ny);
      el.style.left = `${note.x}px`;
      el.style.top = `${note.y}px`;
    });
    head?.addEventListener('lostpointercapture', () => {
      if (dragOff) {
        dragOff = null;
        saveNotes();
      }
    });

    stickyLayer.appendChild(el);
  }

  notes.forEach(mountNote);

  function addStickyNote(x, y) {
    const lr = stickyLayer?.getBoundingClientRect();
    const note = {
      id: `n_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      text: '',
      color: '',
      x: Math.max(190, Math.min((lr?.width || 700) - 210, x ?? 260)),
      y: Math.max(24, Math.min((lr?.height || 450) - 180, y ?? 90))
    };
    notes.push(note);
    saveNotes();
    mountNote(note);
    soundEngine.xpOpen();
  }

  // Right-click handler on XP desktop wallpaper
  let lastCtxPos = { x: 260, y: 90 };
  xpBg.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.xp-choreo-win, .xp-taskbar, .xp-start-menu, .xp-note, .xp-calendar, input, textarea')) return;
    e.preventDefault();
    if (!ctxMenu) return;
    const r = xpBg.getBoundingClientRect();
    const lx = Math.max(8, Math.min(r.width - 205, e.clientX - r.left));
    const ly = Math.max(8, Math.min(r.height - 175, e.clientY - r.top));
    lastCtxPos = { x: lx, y: ly };
    ctxMenu.style.left = `${lx}px`;
    ctxMenu.style.top = `${ly}px`;
    ctxMenu.hidden = false;
    toggleXpStartMenu(false);
    soundEngine.xpClick();
  });
  xpBg.addEventListener('click', (e) => {
    if (ctxMenu && !e.target.closest('#xp-ctx-menu')) ctxMenu.hidden = true;
  });
  ctxMenu?.querySelectorAll('[data-ctx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctxMenu.hidden = true;
      const act = btn.dataset.ctx;
      if (act === 'refresh') {
        iconsEl?.classList.add('is-refreshing');
        soundEngine.xpClick();
        setTimeout(() => iconsEl?.classList.remove('is-refreshing'), 170);
      } else if (act === 'arrange') {
        iconsEl?.classList.toggle('is-arranged');
        soundEngine.xpClick();
      } else if (act === 'sticky') {
        addStickyNote(lastCtxPos.x, lastCtxPos.y);
      } else if (act === 'properties') {
        openXpWin('display');
      }
    });
  });

  /* --- 2. Recycle Bin of Rejected Ideas --- */
  const trashedFiles = [
    { ico: '🖼️', name: 'final_final_poster_v7.psd', size: '482 MB', note: 'Definitely the final one. Until someone moved the logo 2px left.' },
    { ico: '📊', name: 'bunk_plan.xlsx', size: '42 KB', note: 'Live formula calculating exact classes needed to stay above 75.0%.' },
    { ico: '💸', name: 'budget_lol.csv', size: '18 KB', note: 'Line 1: Samosas & chai (94% of total event budget).' },
    { ico: '💡', name: 'hackathon_idea_4am.txt', size: '6 KB', note: '"Uber, but for borrowing a USB-C charger during midterms."' },
    { ico: '🎵', name: 'unused_intro_dubstep.wav', size: '91 MB', note: 'Unanimously vetoed before the speaker even finished plugging in.' },
    { ico: '📽️', name: 'pitch_deck_comic_sans.ppt', size: '14 MB', note: 'Deleted immediately after the Design Lead looked at slide 1.' }
  ];
  let rbItems = [...trashedFiles];
  const rbList = document.querySelector('#rb-list');
  const rbCount = document.querySelector('#rb-count');
  const rbStatus = document.querySelector('#rb-status');
  const rbDialog = document.querySelector('#rb-dialog');
  const rbIcon = document.querySelector('#icon-recycle span');

  function renderRecycleBin() {
    if (!rbList) return;
    if (rbCount) rbCount.textContent = `${rbItems.length} object(s)`;
    if (rbIcon) rbIcon.textContent = rbItems.length ? '🗑️' : '🪣';
    if (!rbItems.length) {
      rbList.innerHTML = '<div class="rb-empty-msg">Recycle Bin is spotless. All questionable ideas successfully purged.</div>';
      if (rbStatus) rbStatus.textContent = '0 objects remaining — click "Restore All" if you miss the chaos.';
      return;
    }
    rbList.innerHTML = rbItems.map((f, idx) => `
      <button type="button" class="rb-file" data-rb-idx="${idx}">
        <span>${f.ico}</span>
        <b>${escapeHtml(f.name)}</b>
        <small>${f.size}</small>
      </button>
    `).join('');
    rbList.querySelectorAll('.rb-file').forEach((btn) => {
      btn.addEventListener('click', () => {
        rbList.querySelectorAll('.rb-file').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const f = rbItems[Number(btn.dataset.rbIdx)];
        if (f && rbStatus) rbStatus.textContent = `${f.name} — ${f.note}`;
        soundEngine.xpClick();
      });
    });
  }
  renderRecycleBin();

  document.querySelector('#rb-empty-btn')?.addEventListener('click', () => {
    if (!rbItems.length) return;
    if (rbDialog) rbDialog.hidden = false;
    soundEngine.xpClick();
  });
  document.querySelector('#rb-dlg-x')?.addEventListener('click', () => { if (rbDialog) rbDialog.hidden = true; });
  document.querySelector('#rb-dlg-no')?.addEventListener('click', () => { if (rbDialog) rbDialog.hidden = true; });
  document.querySelector('#rb-dlg-yes')?.addEventListener('click', () => {
    if (rbDialog) rbDialog.hidden = true;
    rbItems = [];
    renderRecycleBin();
    soundEngine.xpClose();
    showEggToast('Recycle Bin emptied — comic sans permanently defeated.', 'recycle-empty');
  });
  document.querySelector('#rb-restore-btn')?.addEventListener('click', () => {
    rbItems = [...trashedFiles];
    renderRecycleBin();
    soundEngine.xpOpen();
    if (rbStatus) rbStatus.textContent = 'All 6 questionable artifacts safely restored.';
  });

  /* --- 3. MSN / Yahoo-Style KITE Messenger --- */
  const msnLog = document.querySelector('#msn-log');
  const msnForm = document.querySelector('#msn-form');
  const msnInput = document.querySelector('#msn-input');
  const msnWin = document.querySelector('#win-messenger');
  const msnNudgeBtn = document.querySelector('#msn-nudge-btn');
  const msnNameEl = document.querySelector('#msn-active-name');

  const msnBuddies = {
    kitebot: { name: 'KITE Bot (kite.bot@srmrmp.edu)', hello: 'Hey! Ask me how to join KITE or click any FAQ chip below — or hit Nudge! ⚡' },
    design: { name: 'Design Lead (design@srmrmp.edu)', hello: 'Busy nudging kerning by 0.5px. Ask anything about Design & UI/UX!' },
    tech: { name: 'Tech Lead (tech@srmrmp.edu)', hello: 'If it works on localhost, ship it. Curious about the Technical wing?' },
    events: { name: 'Events Head (events@srmrmp.edu)', hello: 'Setting up chairs & samosas for the next workshop. Ask about Events!' }
  };
  const msnFaqs = {
    join: 'Recruitments open every semester at SRM Ramapuram! Follow @kite_srmrmp or drop your email in the BIOS section below.',
    tech: 'Technical builds web, mobile, cloud, AI prototypes, and open-source tools (React, Flutter, Node, DevOps).',
    design: 'Design crafts posters, motion graphics, brand systems, and Figma UI for every flagship event & web drop.',
    events: 'Events & Ops turns crazy whiteboard ideas into hackathons, demo days, and late-night jams.',
    outreach: 'Outreach connects us with alumni, founders, sponsors, and campus communities across Chennai!'
  };

  function appendMsn(author, text, cls = '') {
    if (!msnLog) return;
    const div = document.createElement('div');
    div.className = `msn-msg ${cls}`.trim();
    div.innerHTML = author ? `<b>${escapeHtml(author)} says:</b>${escapeHtml(text)}` : escapeHtml(text);
    msnLog.appendChild(div);
    msnLog.scrollTop = msnLog.scrollHeight;
  }

  let activeBuddy = 'kitebot';
  appendMsn('KITE Bot', msnBuddies.kitebot.hello);

  document.querySelectorAll('.msn-buddy').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeBuddy = btn.dataset.buddy || 'kitebot';
      document.querySelectorAll('.msn-buddy').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const b = msnBuddies[activeBuddy];
      if (msnNameEl && b) msnNameEl.textContent = b.name;
      appendMsn(btn.querySelector('b')?.textContent || 'Buddy', b.hello);
      soundEngine.xpClick();
    });
  });

  document.querySelectorAll('#msn-presets [data-q]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const q = chip.dataset.q;
      appendMsn('You', chip.textContent, 'is-me');
      soundEngine.xpClick();
      setTimeout(() => appendMsn('KITE Bot', msnFaqs[q] || msnFaqs.join), 280);
    });
  });

  msnForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const txt = msnInput?.value.trim();
    if (!txt) return;
    appendMsn('You', txt, 'is-me');
    msnInput.value = '';
    const low = txt.toLowerCase();
    let reply = 'Good question! Click a preset FAQ chip above, or reach out via kite.srmrmp@gmail.com.';
    if (low.includes('join') || low.includes('recruit') || low.includes('apply')) reply = msnFaqs.join;
    else if (low.includes('tech') || low.includes('code') || low.includes('web')) reply = msnFaqs.tech;
    else if (low.includes('design') || low.includes('figma')) reply = msnFaqs.design;
    else if (low.includes('event') || low.includes('hack')) reply = msnFaqs.events;
    else if (low.includes('outreach') || low.includes('pr')) reply = msnFaqs.outreach;
    else if (low.includes('attendance')) reply = '74.9%? Bold move. Come to the next KITE session anyway!';
    else if (low.includes('messi') || low.includes('goat')) reply = 'ENCARA MESSI! 8× Ballon d\'Or confirmed.';
    else if (low.includes('samosa') || low.includes('pizza') || low.includes('chai')) reply = 'Always on the budget spreadsheet (94% allocation).';
    setTimeout(() => appendMsn('KITE Bot', reply), 320);
  });

  msnNudgeBtn?.addEventListener('click', () => {
    if (!msnWin) return;
    ensureSoundReady();
    soundEngine.nudgeBuzz();
    msnWin.classList.remove('is-nudging');
    void msnWin.getBoundingClientRect();
    msnWin.classList.add('is-nudging');
    appendMsn('', '⚡ You have just sent a Nudge!', 'is-nudge');
    showEggToast('Buzz! Classic 2006 MSN Nudge delivered.', 'msn-nudge');
    msnNudgeBtn.disabled = true;
    setTimeout(() => { msnNudgeBtn.disabled = false; }, 1400);
  });

  /* --- 4. Floating Winamp-Style 3-Band EQ Player --- */
  const waWin = document.querySelector('#win-winamp');
  const waTime = document.querySelector('#wa-time');
  const waTrack = document.querySelector('#wa-track');
  const waSpec = document.querySelector('#winamp-spec');
  const waBass = document.querySelector('#wa-bass');
  const waMid = document.querySelector('#wa-mid');
  const waTreble = document.querySelector('#wa-treble');
  const waSkins = ['green', 'cyan', 'amber'];
  let waSkinIdx = 0;
  const waBins = new Uint8Array(64);
  const lpKeysOrder = ['classic', 'lofi', 'demo'];

  function syncWaEq() {
    const b = Number(waBass?.value || 0);
    const m = Number(waMid?.value || 0);
    const tr = Number(waTreble?.value || 0);
    document.querySelector('#wa-bass-val').textContent = `${b >= 0 ? '+' : ''}${b}dB`;
    document.querySelector('#wa-mid-val').textContent = `${m >= 0 ? '+' : ''}${m}dB`;
    document.querySelector('#wa-treble-val').textContent = `${tr >= 0 ? '+' : ''}${tr}dB`;
    soundEngine.setUserEq(b, m, tr);
  }
  [waBass, waMid, waTreble].forEach((sl) => sl?.addEventListener('input', () => {
    ensureSoundReady();
    syncWaEq();
  }));
  document.querySelector('#wa-eq-flat')?.addEventListener('click', () => {
    if (waBass) waBass.value = '0';
    if (waMid) waMid.value = '0';
    if (waTreble) waTreble.value = '0';
    syncWaEq();
    soundEngine.xpClick();
  });
  document.querySelector('#wa-play')?.addEventListener('click', () => {
    ensureSoundReady();
    if (turntablePaused) toggleTurntablePause(true);
    if (turntableAudio) {
      turntableAudio.volume = 0.8;
      turntableAudio.play().catch(() => {});
    }
    soundEngine.xpClick();
  });
  document.querySelector('#wa-pause')?.addEventListener('click', () => {
    if (!turntablePaused) toggleTurntablePause(false);
    turntableAudio?.pause();
    soundEngine.xpClick();
  });
  document.querySelector('#wa-stop')?.addEventListener('click', () => {
    if (turntableAudio) {
      turntableAudio.pause();
      try { turntableAudio.currentTime = 0; } catch (_) {}
    }
    soundEngine.xpClick();
  });
  document.querySelector('#wa-prev')?.addEventListener('click', () => {
    const idx = lpKeysOrder.indexOf(activeLpKey);
    selectLp(lpKeysOrder[(idx - 1 + lpKeysOrder.length) % lpKeysOrder.length]);
  });
  document.querySelector('#wa-next')?.addEventListener('click', () => {
    const idx = lpKeysOrder.indexOf(activeLpKey);
    selectLp(lpKeysOrder[(idx + 1) % lpKeysOrder.length]);
  });
  document.querySelector('#wa-skin-btn')?.addEventListener('click', () => {
    waSkinIdx = (waSkinIdx + 1) % waSkins.length;
    if (waWin) waWin.dataset.skin = waSkins[waSkinIdx];
    soundEngine.xpClick();
  });

  function renderWinampLoop() {
    if (isXpWinVisible('winamp')) {
      if (waTime && turntableAudio) waTime.textContent = fmtTime(turntableAudio.currentTime);
      if (waTrack) {
        const idx = lpKeysOrder.indexOf(activeLpKey) + 1;
        waTrack.textContent = `0${idx}. ${(lpProfiles[activeLpKey]?.label || 'SYNÉCHEIA OST')} — KITE SRM`;
      }
      if (waSpec) {
        const ctx = waSpec.getContext('2d');
        const w = waSpec.width;
        const h = waSpec.height;
        ctx.clearRect(0, 0, w, h);
        const playing = turntableAudio && !turntableAudio.paused;
        const hasFft = playing && soundEngine.getAnalyserData(waBins);
        const skin = waWin?.dataset.skin || 'green';
        const col = skin === 'cyan' ? '#22d3ee' : skin === 'amber' ? '#fbbf24' : '#00ff66';
        ctx.fillStyle = col;
        const bars = 20;
        const bw = Math.floor(w / bars) - 1;
        for (let i = 0; i < bars; i += 1) {
          let v = 0.08;
          if (playing) {
            v = hasFft ? waBins[Math.min(waBins.length - 1, i * 2)] / 255 : (Math.sin(performance.now() * 0.009 + i * 0.6) * 0.5 + 0.5) * 0.72 + 0.12;
          }
          const bh = Math.max(2, Math.round(v * (h - 4)));
          ctx.fillRect(i * (bw + 1) + 2, h - bh - 2, bw, bh);
        }
      }
    }
    requestAnimationFrame(renderWinampLoop);
  }
  requestAnimationFrame(renderWinampLoop);

  /* --- 5. XP Arcade: KiteRun.exe & Attendance Sweeper --- */
  const arcBestEl = document.querySelector('#arc-best');
  const krCanvas = document.querySelector('#kiterun-canvas');
  const krOverlay = document.querySelector('#kiterun-overlay');
  const krStartBtn = document.querySelector('#kiterun-start');
  const KR_BEST_KEY = 'kite-run-best-v1';
  const SW_BEST_KEY = 'kite-sweeper-best-v1';
  let krBest = Number(localStorage.getItem(KR_BEST_KEY) || 0) || 0;
  let swBest = Number(localStorage.getItem(SW_BEST_KEY) || 0) || 0;
  let activeArcade = 'kiterun';

  function updateArcadeBest() {
    if (!arcBestEl) return;
    arcBestEl.textContent = activeArcade === 'kiterun' ? `BEST: ${krBest}` : (swBest ? `BEST: ${swBest}s` : 'BEST: —');
  }
  updateArcadeBest();

  document.querySelectorAll('.arc-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeArcade = tab.dataset.game;
      document.querySelectorAll('.arc-tab').forEach((t) => t.classList.toggle('active', t === tab));
      document.querySelector('#panel-kiterun').hidden = activeArcade !== 'kiterun';
      document.querySelector('#panel-sweeper').hidden = activeArcade !== 'sweeper';
      updateArcadeBest();
      soundEngine.xpClick();
    });
  });

  // KiteRun.exe (Flappy-Kite past SRM campus blocks)
  let krState = { running: false, y: 140, vy: 0, score: 0, blocks: [], tick: 0 };
  const blockLabels = ['MAIN', 'ADMIN', 'AUDI', 'TECH'];

  function startKiteRun() {
    krState = { running: true, y: 135, vy: -3.2, score: 0, blocks: [], tick: 0 };
    if (krOverlay) krOverlay.hidden = true;
    soundEngine.xpOpen();
  }
  function flapKite() {
    if (!krState.running) return;
    krState.vy = -5.4;
    soundEngine.biosBeep(640, 0.025, 0.03);
  }
  krStartBtn?.addEventListener('click', startKiteRun);
  krCanvas?.addEventListener('pointerdown', flapKite);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && isXpWinVisible('arcade') && activeArcade === 'kiterun' && krState.running) {
      e.preventDefault();
      flapKite();
    }
  });

  function drawKiteRunFrame() {
    if (krCanvas && isXpWinVisible('arcade') && activeArcade === 'kiterun') {
      const ctx = krCanvas.getContext('2d');
      const W = krCanvas.width;
      const H = krCanvas.height;
      ctx.clearRect(0, 0, W, H);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0f172a');
      sky.addColorStop(0.65, '#1e3a5f');
      sky.addColorStop(1, '#334155');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      if (krState.running) {
        krState.tick += 1;
        krState.vy += 0.27;
        krState.y += krState.vy;
        if (krState.tick % 92 === 0) {
          const gap = 96;
          const topH = 38 + Math.random() * (H - gap - 90);
          krState.blocks.push({
            x: W + 10,
            w: 52,
            topH,
            gap,
            passed: false,
            label: blockLabels[Math.floor(Math.random() * blockLabels.length)]
          });
        }
        krState.blocks.forEach((b) => { b.x -= 2.35; });
        krState.blocks = krState.blocks.filter((b) => b.x + b.w > -10);

        const kx = 110;
        const ky = krState.y;
        let hit = ky < 12 || ky > H - 18;
        krState.blocks.forEach((b) => {
          if (!b.passed && b.x + b.w < kx) {
            b.passed = true;
            krState.score += 1;
            soundEngine.biosBeep(920, 0.03, 0.03);
          }
          if (kx + 11 > b.x && kx - 11 < b.x + b.w) {
            if (ky - 10 < b.topH || ky + 10 > b.topH + b.gap) hit = true;
          }
        });
        if (hit) {
          krState.running = false;
          if (krState.score > krBest) {
            krBest = krState.score;
            try { localStorage.setItem(KR_BEST_KEY, String(krBest)); } catch (_) {}
            updateArcadeBest();
          }
          soundEngine.xpClose();
          if (krOverlay) {
            krOverlay.hidden = false;
            krOverlay.querySelector('strong').textContent = `GAME OVER · ${krState.score}`;
            krOverlay.querySelector('p').innerHTML = `Best score: <b>${krBest}</b> · Crashed into campus block!`;
            krOverlay.querySelector('button').textContent = 'RETRY';
          }
        }
      }

      krState.blocks.forEach((b) => {
        ctx.fillStyle = '#0f2542';
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 1.5;
        ctx.fillRect(b.x, 0, b.w, b.topH);
        ctx.strokeRect(b.x, 0, b.w, b.topH);
        const by = b.topH + b.gap;
        ctx.fillRect(b.x, by, b.w, H - by);
        ctx.strokeRect(b.x, by, b.w, H - by);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x + b.w / 2, by + 16);
      });

      const kx = 110;
      const ky = krState.y;
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(Math.max(-0.45, Math.min(0.45, krState.vy * 0.06)));
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.quadraticCurveTo(-26, Math.sin(performance.now() * 0.012) * 8, -36, 4);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(0, -11);
      ctx.lineTo(-14, 0);
      ctx.lineTo(0, 11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(0, -11);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(String(krState.score), 14, 26);
    }
    requestAnimationFrame(drawKiteRunFrame);
  }
  requestAnimationFrame(drawKiteRunFrame);

  // Attendance Sweeper (8x8, 10 hazards)
  const swGrid = document.querySelector('#sw-grid');
  const swMinesEl = document.querySelector('#sw-mines');
  const swTimeEl = document.querySelector('#sw-time');
  const swMsgEl = document.querySelector('#sw-msg');
  const swResetBtn = document.querySelector('#sw-reset');
  const swFlagBtn = document.querySelector('#sw-flag-mode');
  const SW_SIZE = 8;
  const SW_MINES = 10;
  let swBoard = [];
  let swOver = false;
  let swStarted = false;
  let swSec = 0;
  let swTimer = null;
  let swFlagMode = false;

  swFlagBtn?.addEventListener('click', () => {
    swFlagMode = !swFlagMode;
    swFlagBtn.setAttribute('aria-pressed', String(swFlagMode));
    soundEngine.xpClick();
  });

  function initSweeper() {
    clearInterval(swTimer);
    swSec = 0;
    swStarted = false;
    swOver = false;
    if (swTimeEl) swTimeEl.textContent = '000s';
    if (swResetBtn) swResetBtn.textContent = '🙂';
    if (swMsgEl) swMsgEl.textContent = 'Avoid 74.9% attendance & surprise quizzes!';
    swBoard = Array.from({ length: SW_SIZE * SW_SIZE }, () => ({ mine: false, rev: false, flag: false, n: 0 }));
    let placed = 0;
    while (placed < SW_MINES) {
      const idx = Math.floor(Math.random() * swBoard.length);
      if (!swBoard[idx].mine) { swBoard[idx].mine = true; placed += 1; }
    }
    for (let r = 0; r < SW_SIZE; r += 1) {
      for (let c = 0; c < SW_SIZE; c += 1) {
        const i = r * SW_SIZE + c;
        if (swBoard[i].mine) continue;
        let cnt = 0;
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < SW_SIZE && nc >= 0 && nc < SW_SIZE && swBoard[nr * SW_SIZE + nc].mine) cnt += 1;
          }
        }
        swBoard[i].n = cnt;
      }
    }
    renderSweeper();
  }

  function revealSw(idx) {
    const cell = swBoard[idx];
    if (!cell || cell.rev || cell.flag || swOver) return;
    if (!swStarted) {
      swStarted = true;
      swTimer = setInterval(() => {
        swSec += 1;
        if (swTimeEl) swTimeEl.textContent = `${String(Math.min(999, swSec)).padStart(3, '0')}s`;
      }, 1000);
    }
    cell.rev = true;
    if (cell.mine) {
      swOver = true;
      clearInterval(swTimer);
      swBoard.forEach((b) => { if (b.mine) b.rev = true; });
      if (swResetBtn) swResetBtn.textContent = '😵';
      if (swMsgEl) swMsgEl.textContent = Math.random() < 0.5 ? 'Detained! Hit 74.9% attendance.' : 'Surprise pop quiz — game over!';
      soundEngine.xpClose();
      renderSweeper();
      return;
    }
    if (cell.n === 0) {
      const r = Math.floor(idx / SW_SIZE);
      const c = idx % SW_SIZE;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < SW_SIZE && nc >= 0 && nc < SW_SIZE) revealSw(nr * SW_SIZE + nc);
        }
      }
    }
    const safeLeft = swBoard.filter((b) => !b.mine && !b.rev).length;
    if (safeLeft === 0) {
      swOver = true;
      clearInterval(swTimer);
      if (swResetBtn) swResetBtn.textContent = '😎';
      if (!swBest || swSec < swBest) {
        swBest = swSec || 1;
        try { localStorage.setItem(SW_BEST_KEY, String(swBest)); } catch (_) {}
        updateArcadeBest();
      }
      if (swMsgEl) swMsgEl.textContent = `Semester cleared in ${swSec}s! 95% attendance legend.`;
      soundEngine.playMotif([[523.25, 0, 0.14], [659.25, 0.1, 0.14], [783.99, 0.2, 0.28]]);
    }
    renderSweeper();
  }

  function renderSweeper() {
    if (!swGrid) return;
    const flags = swBoard.filter((b) => b.flag).length;
    if (swMinesEl) swMinesEl.textContent = `⚠️ ${SW_MINES - flags}`;
    swGrid.innerHTML = swBoard.map((b, i) => {
      let cls = 'sw-cell';
      let txt = '';
      if (b.rev) {
        cls += ' revealed';
        if (b.mine) { cls += ' mine'; txt = '💣'; }
        else if (b.n > 0) { cls += ` c${Math.min(4, b.n)}`; txt = String(b.n); }
      } else if (b.flag) {
        txt = '🚩';
      }
      return `<button type="button" class="${cls}" data-sw="${i}" aria-label="Cell ${i + 1}">${txt}</button>`;
    }).join('');
    swGrid.querySelectorAll('.sw-cell').forEach((btn) => {
      const idx = Number(btn.dataset.sw);
      btn.addEventListener('click', () => {
        if (swFlagMode && !swBoard[idx].rev && !swOver) {
          swBoard[idx].flag = !swBoard[idx].flag;
          renderSweeper();
          soundEngine.xpClick();
        } else {
          revealSw(idx);
        }
      });
      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (swBoard[idx].rev || swOver) return;
        swBoard[idx].flag = !swBoard[idx].flag;
        renderSweeper();
        soundEngine.xpClick();
      });
    });
  }
  swResetBtn?.addEventListener('click', initSweeper);
  initSweeper();

  /* --- 6. Digital Member / Visitor ID Pass Generator (1080×1920 Story PNG) --- */
  const passCanvas = document.querySelector('#pass-canvas');
  const passName = document.querySelector('#pass-name');
  const passTeam = document.querySelector('#pass-team');
  const passRole = document.querySelector('#pass-role');
  const passBatch = document.querySelector('#pass-batch');
  const passSerialTxt = document.querySelector('#pass-serial-txt');

  const teamPalette = {
    Technical: { a: '#38bdf8', b: '#1d4ed8', tag: 'SYS · CODE · CLOUD' },
    Design: { a: '#fb7185', b: '#be185d', tag: 'TYPE · UI · MOTION' },
    Events: { a: '#34d399', b: '#047857', tag: 'STAGE · OPS · JAMS' },
    Outreach: { a: '#fbbf24', b: '#c2410c', tag: 'STORY · PR · COMMUNITY' }
  };

  function computeSerial(name, team) {
    const seed = `${name.trim().toUpperCase()}|${team}`;
    let h = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const num = String(Math.abs(h) % 9000 + 1000);
    return `KITE-26-${num}`;
  }

  function renderPass(canvas, scale = 1) {
    if (!canvas) return '';
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const S = scale;
    const name = (passName?.value || 'Builder').trim() || 'Builder';
    const team = passTeam?.value || 'Technical';
    const role = passRole?.value || 'Builder';
    const batch = passBatch?.value || '2026–27';
    const serial = computeSerial(name, team);
    const pal = teamPalette[team] || teamPalette.Technical;

    if (passSerialTxt) passSerialTxt.textContent = serial;

    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#07090f');
    bg.addColorStop(0.55, '#111622');
    bg.addColorStop(1, '#080b12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1 * S;
    for (let x = 0; x < W; x += 36 * S) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 36 * S) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    const glow = ctx.createRadialGradient(W * 0.5, H * 0.3, 12 * S, W * 0.5, H * 0.3, 300 * S);
    glow.addColorStop(0, `${pal.a}55`);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    const pad = 42 * S;
    const cw = W - pad * 2;
    const ch = H - pad * 2;
    ctx.fillStyle = 'rgba(18, 22, 32, 0.92)';
    ctx.strokeStyle = pal.a;
    ctx.lineWidth = 3 * S;
    ctx.fillRect(pad, pad, cw, ch);
    ctx.strokeRect(pad, pad, cw, ch);

    ctx.fillStyle = '#07090f';
    ctx.fillRect(W / 2 - 42 * S, pad + 26 * S, 84 * S, 18 * S);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5 * S;
    ctx.strokeRect(W / 2 - 42 * S, pad + 26 * S, 84 * S, 18 * S);

    const markCols = ['#4285f4', '#ea4335', '#fbbc04', '#34a853'];
    ctx.save();
    ctx.translate(pad + 36 * S, pad + 82 * S);
    ctx.transform(1, 0, -0.32, 1, 0, 0);
    markCols.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(i * 14 * S, 0, 10 * S, 36 * S);
    });
    ctx.restore();

    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${26 * S}px "DM Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText('KITE · SRM RAMAPURAM', pad + 106 * S, pad + 100 * S);
    ctx.fillStyle = pal.a;
    ctx.font = `500 ${12 * S}px "DM Mono", monospace`;
    ctx.fillText(`SYNÉCHEIA XP // ${batch}`, pad + 106 * S, pad + 120 * S);

    const banY = pad + 178 * S;
    const banGrad = ctx.createLinearGradient(pad + 28 * S, banY, W - pad - 28 * S, banY);
    banGrad.addColorStop(0, pal.b);
    banGrad.addColorStop(1, pal.a);
    ctx.fillStyle = banGrad;
    ctx.fillRect(pad + 28 * S, banY, cw - 56 * S, 128 * S);

    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = `700 ${14 * S}px "DM Mono", monospace`;
    ctx.fillText(`${role.toUpperCase()} PASS`, pad + 52 * S, banY + 42 * S);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${34 * S}px "DM Sans", sans-serif`;
    ctx.fillText(team.toUpperCase(), pad + 52 * S, banY + 86 * S);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = `500 ${12 * S}px "DM Mono", monospace`;
    ctx.fillText(pal.tag, pad + 52 * S, banY + 110 * S);

    const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || 'KT';
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(W / 2, pad + 425 * S, 68 * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.a;
    ctx.lineWidth = 4 * S;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${48 * S}px "DM Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(initials, W / 2, pad + 442 * S);

    ctx.fillStyle = '#ffffff';
    const fontSize = name.length > 18 ? 30 : 38;
    ctx.font = `800 ${fontSize * S}px "DM Sans", sans-serif`;
    ctx.fillText(name, W / 2, pad + 552 * S);
    ctx.fillStyle = pal.a;
    ctx.font = `600 ${14 * S}px "DM Mono", monospace`;
    ctx.fillText(`VERIFIED ${role.toUpperCase()} · ${team.toUpperCase()} WING`, W / 2, pad + 584 * S);

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.5 * S;
    ctx.beginPath();
    ctx.moveTo(pad + 36 * S, pad + 640 * S);
    ctx.lineTo(W - pad - 36 * S, pad + 640 * S);
    ctx.stroke();

    const barY = pad + 686 * S;
    const barW = cw - 88 * S;
    const barX = pad + 44 * S;
    const totalBars = 48;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(barX - 10 * S, barY - 12 * S, barW + 20 * S, 108 * S);
    ctx.fillStyle = '#090909';
    for (let i = 0; i < totalBars; i += 1) {
      const chCode = serial.charCodeAt(i % serial.length) + i * 17;
      const thick = (chCode % 3 === 0 ? 5 : chCode % 2 === 0 ? 3 : 2) * S;
      const bx = barX + (i / totalBars) * barW;
      ctx.fillRect(bx, barY, thick, 68 * S);
    }
    ctx.fillStyle = '#111';
    ctx.font = `700 ${14 * S}px "DM Mono", monospace`;
    ctx.fillText(serial, W / 2, barY + 88 * S);

    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = `500 ${11 * S}px "DM Mono", monospace`;
    ctx.fillText('"WHAT CONTINUES, BECOMES GREATER."', W / 2, pad + 826 * S);
    ctx.fillText(`ISSUED ${new Date().toISOString().slice(0, 10)} · CHENNAI`, W / 2, pad + 848 * S);

    return serial;
  }

  renderPass(passCanvas, 1);
  [passName, passTeam, passRole, passBatch].forEach((el) => {
    el?.addEventListener('input', () => renderPass(passCanvas, 1));
    el?.addEventListener('change', () => renderPass(passCanvas, 1));
  });

  document.querySelector('#pass-download')?.addEventListener('click', () => {
    const hi = document.createElement('canvas');
    hi.width = 1080;
    hi.height = 1920;
    const serial = renderPass(hi, 2);
    const link = document.createElement('a');
    link.download = `kite-builder-pass-${serial.toLowerCase()}.png`;
    link.href = hi.toDataURL('image/png');
    link.click();
    soundEngine.xpOpen();
    showEggToast(`Exported 1080×1920 Builder Pass (${serial})!`, 'id-pass');
  });

  document.querySelector('#pass-copy-serial')?.addEventListener('click', () => {
    const serial = passSerialTxt?.textContent || '';
    navigator.clipboard?.writeText(serial).catch(() => {});
    soundEngine.xpClick();
    showEggToast(`Copied serial: ${serial}`);
  });
})();

/* --- Live Firebase / Local Backend Wiring: the kitebook, Guest Brick Wall & Leaderboard --- */
(() => {
  // 1. Create Guest Brick Bay on the 3D Brick Alleyway Wall
  let guestBay = null;
  if (alleyWall) {
    guestBay = document.createElement('div');
    guestBay.className = 'guest-brick-bay';
    guestBay.id = 'guest-brick-bay';
    guestBay.setAttribute('aria-label', 'Guest Brick section — click to spray paint a tag');
    const label = document.createElement('div');
    label.className = 'guest-brick-label mono';
    label.innerHTML = '<span>GUEST BRICK · SIGN THE WALL</span><span>CLICK TO SPRAY</span>';
    guestBay.appendChild(label);
    alleyWall.appendChild(guestBay);
  }

  const sprayOpenBtn = document.querySelector('#spray-open-btn');
  const sprayModal = document.querySelector('#spray-modal');
  const sprayClose = document.querySelector('#spray-close');
  const sprayForm = document.querySelector('#spray-form');
  const sprayText = document.querySelector('#spray-text');
  const sprayModeBadge = document.querySelector('#spray-mode-badge');
  let sprayColor = '#fde047';
  let pendingCoords = { xPct: 50, yPct: 52 };

  const openSpray = (xPct = null, yPct = null) => {
    if (!sprayModal) return;
    pendingCoords = {
      xPct: xPct !== null ? xPct : 18 + Math.random() * 64,
      yPct: yPct !== null ? yPct : 22 + Math.random() * 62
    };
    sprayModal.hidden = false;
    setTimeout(() => sprayText?.focus({ preventScroll: true }), 40);
  };

  sprayOpenBtn?.addEventListener('click', () => {
    soundEngine.xpClick();
    openSpray();
  });
  sprayClose?.addEventListener('click', () => {
    if (sprayModal) sprayModal.hidden = true;
  });
  guestBay?.addEventListener('click', (e) => {
    const r = guestBay.getBoundingClientRect();
    const xPct = Math.max(8, Math.min(92, ((e.clientX - r.left) / Math.max(1, r.width)) * 100));
    const yPct = Math.max(18, Math.min(90, ((e.clientY - r.top) / Math.max(1, r.height)) * 100));
    soundEngine.xpClick();
    openSpray(xPct, yPct);
  });

  document.querySelectorAll('#spray-colors .sp-col').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundEngine.xpClick();
      sprayColor = btn.dataset.color || '#fde047';
      document.querySelectorAll('#spray-colors .sp-col').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  sprayForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const txt = sprayText?.value.trim() || '';
    if (!txt || !window.kiteBackend) return;
    try {
      await window.kiteBackend.addTag(txt, sprayColor, pendingCoords.xPct, pendingCoords.yPct);
      sprayText.value = '';
      if (sprayModal) sprayModal.hidden = true;
      soundEngine.wrenchClang();
      showEggToast(`Tagged "${txt}" on the Guest Brick!`);
    } catch (err) {
      showEggToast(`Tag failed: ${err?.message || 'try again'}`);
    }
  });

  function renderGuestTags(tags) {
    if (!guestBay) return;
    guestBay.querySelectorAll('.guest-spray-tag').forEach((el) => el.remove());
    tags.slice(0, 40).forEach((t, i) => {
      const span = document.createElement('span');
      span.className = 'guest-spray-tag';
      span.textContent = String(t.text || '').slice(0, 16);
      span.style.color = /^#[0-9a-fA-F]{6}$/.test(t.color) ? t.color : '#fde047';
      span.style.left = `${Math.max(8, Math.min(92, Number(t.xPct) || 50))}%`;
      span.style.top = `${Math.max(18, Math.min(90, Number(t.yPct) || 50))}%`;
      span.style.transform = `translate(-50%, -50%) rotate(${((i * 17) % 15) - 7}deg)`;
      guestBay.appendChild(span);
    });
  }

  // 2. Campus Leaderboard Renderer & Submit Form
  const lbTbody = document.querySelector('#lb-tbody');
  const lbForm = document.querySelector('#lb-form');
  const lbHandle = document.querySelector('#lb-handle');
  const lbSyncBadge = document.querySelector('#lb-sync-badge');

  function renderLeaderboard(rows) {
    if (!lbTbody) return;
    const myUid = window.kiteBackend?.getUid?.() || '';
    lbTbody.innerHTML = '';
    rows.forEach((row, idx) => {
      const tr = document.createElement('tr');
      if (row.uid && row.uid === myUid) tr.className = 'is-me';
      const rankTd = document.createElement('td');
      rankTd.textContent = String(idx + 1);
      const handleTd = document.createElement('td');
      handleTd.textContent = String(row.handle || 'Anonymous').slice(0, 18);
      const secTd = document.createElement('td');
      secTd.textContent = `${Number(row.secretsCount) || 0} / 23`;
      const scoreTd = document.createElement('td');
      scoreTd.textContent = String(Number(row.bestScore) || 0);
      tr.append(rankTd, handleTd, secTd, scoreTd);
      lbTbody.appendChild(tr);
    });
  }

  lbForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const handle = lbHandle?.value.trim() || '';
    if (!handle || !window.kiteBackend) return;
    try {
      const secrets = foundSecrets.size;
      const score = secrets * 30;
      await window.kiteBackend.submitScore(handle, secrets, score);
      soundEngine.xpOpen();
      showEggToast(`Score submitted for ${handle} (${secrets}/23 secrets)!`);
    } catch (err) {
      showEggToast(`Submit failed: ${err?.message || 'try again'}`);
    }
  });

  // 3. Connect Subscriptions (Local immediately -> seamlessly upgrades to Live Firebase)
  let unsubs = [];
  function bindBackend() {
    if (!window.kiteBackend) return;
    unsubs.forEach((fn) => { if (typeof fn === 'function') fn(); });
    unsubs = [];

    const isLive = window.kiteBackend.mode === 'firebase';
    if (sprayModeBadge) {
      sprayModeBadge.textContent = isLive ? 'LIVE · FIREBASE FIRESTORE' : 'LOCAL DEMO MODE';
    }
    if (lbSyncBadge) {
      lbSyncBadge.textContent = isLive ? 'LIVE · FIREBASE' : 'LOCAL DEMO';
      lbSyncBadge.classList.toggle('is-live', isLive);
    }

    unsubs.push(
      window.kiteBackend.subscribePosts((posts) => {
        kitebookPosts = posts;
        if (ieInput && ieInput.value.includes('kitebook')) {
          const activeEl = document.activeElement;
          const isTypingInWall = activeEl && (activeEl.id === 'ie-wall-input' || activeEl.id === 'ie-wall-author');
          if (!isTypingInWall) navigateIe('kitebook');
        }
      })
    );
    unsubs.push(window.kiteBackend.subscribeTags(renderGuestTags));
    unsubs.push(window.kiteBackend.subscribeLeaderboard(renderLeaderboard));
  }

  if (window.kiteBackend) bindBackend();
  window.addEventListener('kite-backend-ready', bindBackend);
  window.addEventListener('load', () => {
    if (window.kiteBackend && !unsubs.length) bindBackend();
  });
})();

/* ==========================================================================
   MARVEL FEATURES PACK
   1. Thor Mjölnir Widget ("Are You Worthy?")
   2. Iron Man Arc Reactor & Stark Mark-HUD
   3. TVA Sacred Timeline CRT Window
   4. Spider-Man Web-Shoot Interactive Toy
   5. Infinity Gauntlet 6-Stone Multiverse Switcher
   ========================================================================== */
(() => {
  const WORTHY_THRESHOLD = 3;
  let fxCtx = null;
  function getFxCtx() {
    if (!soundEngine || !soundEngine.isEnabled()) return null;
    try {
      if (!fxCtx) fxCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (fxCtx.state === 'suspended') fxCtx.resume().catch(() => {});
      return fxCtx;
    } catch (_) {
      return null;
    }
  }
  function playRepulsorChirp() {
    const ac = getFxCtx();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.085);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }
  function playThunderBoom() {
    const ac = getFxCtx();
    if (!ac) return;
    const t = ac.currentTime;
    const bufSize = Math.floor(ac.sampleRate * 0.9);
    const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.28));
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, t);
    filter.frequency.exponentialRampToValueAtTime(55, t + 0.85);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.38, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t);
  }
  function playThwip() {
    const ac = getFxCtx();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(1180, t + 0.06);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.13);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }
  function playStoneChime(freq) {
    soundEngine?.playMotif?.([[freq, 0, 0.28, 'sine'], [freq * 1.5, 0.06, 0.34, 'triangle']]);
  }

  /* --- 1. Thor Mjölnir Widget --- */
  const mjolnir = document.querySelector('#mjolnir-widget');
  const mjolnirBadge = document.querySelector('#mjolnir-badge');
  const thorFlash = document.querySelector('#thor-lightning-flash');
  const sparksCanvas = document.querySelector('#thor-sparks-canvas');
  let mjWorthyUnlocked = false;
  let sparks = [];
  let sparksRaf = null;

  function resizeSparks() {
    if (!sparksCanvas) return;
    sparksCanvas.width = window.innerWidth;
    sparksCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeSparks);
  resizeSparks();

  function spawnSparks(x, y, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 4.5;
      sparks.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1,
        life: 1,
        size: 1.5 + Math.random() * 2.5
      });
    }
    if (!sparksRaf && sparksCanvas) {
      const step = () => {
        const ctx = sparksCanvas.getContext('2d');
        ctx.clearRect(0, 0, sparksCanvas.width, sparksCanvas.height);
        sparks = sparks.filter((s) => s.life > 0.04);
        for (const s of sparks) {
          s.x += s.vx;
          s.y += s.vy;
          s.vy += 0.14;
          s.life *= 0.91;
          ctx.fillStyle = `rgba(125, 211, 252, ${s.life.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
          ctx.fill();
        }
        if (sparks.length) sparksRaf = requestAnimationFrame(step);
        else sparksRaf = null;
      };
      sparksRaf = requestAnimationFrame(step);
    }
  }

  function triggerLightning() {
    if (thorFlash) {
      thorFlash.classList.remove('is-flashing');
      void thorFlash.offsetWidth;
      thorFlash.classList.add('is-flashing');
    }
    playThunderBoom();
  }

  if (mjolnir) {
    let dragging = false;
    let startX = 0, startY = 0, baseX = 0, baseY = 0;
    let hasMoved = false;

    const checkWorthy = () => foundSecrets.size >= WORTHY_THRESHOLD;

    mjolnir.addEventListener('pointerdown', (e) => {
      dragging = true;
      hasMoved = false;
      startX = e.clientX;
      startY = e.clientY;
      mjolnir.setPointerCapture?.(e.pointerId);
      const worthy = checkWorthy();

      if (!worthy) {
        mjolnir.classList.remove('is-shaking');
        void mjolnir.offsetWidth;
        mjolnir.classList.add('is-shaking');
        soundEngine?.wrenchClang?.();
        spawnSparks(e.clientX, e.clientY, 8);
        if (mjolnirBadge) {
          mjolnirBadge.textContent = `${foundSecrets.size}/${WORTHY_THRESHOLD} SECRETS`;
        }
        showEggToast(`Not worthy yet (${foundSecrets.size}/${WORTHY_THRESHOLD} secrets found). Keep exploring!`);
        dragging = false;
      } else {
        if (!mjWorthyUnlocked) {
          mjWorthyUnlocked = true;
          mjolnir.classList.add('is-worthy');
          if (mjolnirBadge) mjolnirBadge.textContent = 'WORTHY ⚡';
          triggerLightning();
          showEggToast('By Odin’s beard — you are worthy to lift Mjölnir!', 'thor-mjolnir');
        }
      }
    });

    mjolnir.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      hasMoved = true;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      mjolnir.style.transform = `translate(${baseX + dx}px, ${baseY + dy}px) rotate(${Math.max(-18, Math.min(18, dx * 0.08))}deg)`;
      if (Math.random() < 0.35) spawnSparks(e.clientX, e.clientY, 2);
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      if (hasMoved) {
        baseX += e.clientX - startX;
        baseY += e.clientY - startY;
        mjolnir.style.transform = `translate(${baseX}px, ${baseY}px)`;
        triggerLightning();
        spawnSparks(e.clientX, e.clientY, 18);
      }
    };
    mjolnir.addEventListener('pointerup', endDrag);
    mjolnir.addEventListener('pointercancel', endDrag);

    document.addEventListener('pointermove', (e) => {
      if (mjWorthyUnlocked && Math.random() < 0.14) {
        spawnSparks(e.clientX, e.clientY, 1);
      }
    }, { passive: true });
  }

  /* --- 2. Iron Man Arc Reactor & Stark Mark-HUD --- */
  const arcBtn = document.querySelector('#arc-reactor-btn');
  const starkHud = document.querySelector('#stark-hud');
  const starkReticle = document.querySelector('#stark-reticle');
  const starkHoverTag = document.querySelector('#stark-hover-tag');
  const starkRpm = document.querySelector('#stark-rpm');
  const starkScroll = document.querySelector('#stark-scroll');
  const starkFps = document.querySelector('#stark-fps');
  const starkSecrets = document.querySelector('#stark-secrets');
  let starkActive = false;
  let fpsFrames = 0;
  let fpsLast = performance.now();

  function updateStarkTelemetry() {
    if (!starkActive) return;
    const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.round((window.scrollY / maxS) * 100);
    if (starkScroll) starkScroll.textContent = `${pct}%`;
    if (starkSecrets) starkSecrets.textContent = String(foundSecrets.size);
    if (starkRpm) {
      starkRpm.textContent = window.__timeStoneReverse ? '-33.3' : (turntablePaused ? '0.0' : '33.3');
    }
    fpsFrames++;
    const now = performance.now();
    if (now - fpsLast >= 500) {
      if (starkFps) starkFps.textContent = String(Math.round((fpsFrames * 1000) / (now - fpsLast)));
      fpsFrames = 0;
      fpsLast = now;
    }
    requestAnimationFrame(updateStarkTelemetry);
  }

  function setStarkHud(next) {
    starkActive = next;
    document.body.classList.toggle('stark-hud-active', next);
    if (arcBtn) arcBtn.setAttribute('aria-pressed', String(next));
    if (starkHud) starkHud.hidden = !next;
    if (next) {
      playRepulsorChirp();
      showEggToast('Stark Mark-VII HUD online. Welcome back, Builder.', 'stark-hud');
      fpsLast = performance.now();
      fpsFrames = 0;
      requestAnimationFrame(updateStarkTelemetry);
    } else {
      playRepulsorChirp();
    }
  }

  arcBtn?.addEventListener('click', () => setStarkHud(!starkActive));
  document.addEventListener('pointermove', (e) => {
    if (!starkActive || !starkReticle) return;
    starkReticle.style.left = `${e.clientX}px`;
    starkReticle.style.top = `${e.clientY}px`;
    const target = document.elementFromPoint(e.clientX, e.clientY);
    if (starkHoverTag && target) {
      const label = target.getAttribute?.('aria-label')
        || target.getAttribute?.('title')
        || target.id
        || target.tagName;
      starkHoverTag.textContent = String(label).slice(0, 22).toUpperCase();
    }
  }, { passive: true });
  document.addEventListener('click', () => {
    if (starkActive) playRepulsorChirp();
  }, { passive: true });

  /* --- 3. TVA Sacred Timeline CRT Window --- */
  const tvaOpenBtn = document.querySelector('#tva-open-btn');
  const tvaWin = document.querySelector('#tva-timeline-win');
  const tvaCloseBtn = document.querySelector('#tva-close-btn');
  const tvaPruneBtn = document.querySelector('#tva-prune-btn');
  const tvaWarpBtn = document.querySelector('#tva-warp-btn');
  const tvaRestoreBtn = document.querySelector('#tva-restore-btn');
  const tvaStatusText = document.querySelector('#tva-status-text');
  const tvaNodeTitle = document.querySelector('#tva-node-title');
  const tvaNodeDesc = document.querySelector('#tva-node-desc');
  const tvaNodes = [...document.querySelectorAll('.tva-node')];

  const tvaMeta = {
    genesis: { title: '2024 · GENESIS', desc: 'First chapter carved on the alleyway brick wall. Variance energy minimal.', target: '#events' },
    archive: { title: 'VINYL OST · SIDE A', desc: 'Interactive turntable archive spinning Synécheia OST at 33⅓ RPM.', target: '#home' },
    council: { title: 'COUNCIL 2026–27', desc: 'Core team snapshot preserved inside the Windows XP archive workstation.', target: '#desktop' },
    diary: { title: 'FIELD DIARY', desc: 'Analog spiral notebook with persistent stickers, ink notes, and ship logs.', target: '#diary' },
    hackathon: { title: 'NEXUS: HACKATHON', desc: '⚠ Red-line branch detected! Upcoming flagship build sprint approaching.', target: '#contact' }
  };
  let selectedTvaId = 'genesis';
  const prunedTvaIds = new Set();

  function refreshTvaStatus() {
    if (!tvaStatusText) return;
    tvaStatusText.textContent = prunedTvaIds.size
      ? `${prunedTvaIds.size} BRANCH${prunedTvaIds.size > 1 ? 'ES' : ''} PRUNED`
      : 'NOMINAL · 0 VARIANCES';
    if (tvaRestoreBtn) tvaRestoreBtn.hidden = !prunedTvaIds.has(selectedTvaId);
  }

  function selectTvaNode(id) {
    selectedTvaId = id;
    const info = tvaMeta[id] || tvaMeta.genesis;
    tvaNodes.forEach((n) => n.classList.toggle('is-selected', n.dataset.node === id));
    if (tvaNodeTitle) tvaNodeTitle.textContent = info.title;
    if (tvaNodeDesc) tvaNodeDesc.textContent = prunedTvaIds.has(id)
      ? 'This branch was pruned by the TVA. Click Restore to re-anchor it.'
      : info.desc;
    refreshTvaStatus();
  }

  function toggleTva(force) {
    if (!tvaWin) return;
    const open = typeof force === 'boolean' ? force : tvaWin.hidden;
    tvaWin.hidden = !open;
    if (tvaOpenBtn) tvaOpenBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      soundEngine?.xpOpen?.();
      showEggToast('TVA TemPad opened — monitor the Sacred Timeline.', 'tva-timeline');
    } else {
      soundEngine?.xpClose?.();
    }
  }

  tvaOpenBtn?.addEventListener('click', () => toggleTva());
  tvaCloseBtn?.addEventListener('click', () => toggleTva(false));
  tvaNodes.forEach((node) => {
    node.addEventListener('click', () => selectTvaNode(node.dataset.node));
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectTvaNode(node.dataset.node);
      }
    });
  });
  tvaPruneBtn?.addEventListener('click', () => {
    prunedTvaIds.add(selectedTvaId);
    const nodeEl = document.querySelector(`.tva-node[data-node="${selectedTvaId}"]`);
    const branchEl = document.querySelector(`.tva-branch[data-branch="${selectedTvaId}"]`);
    nodeEl?.classList.add('is-pruned');
    branchEl?.classList.add('is-pruned');
    tvaWin?.classList.remove('is-pruning');
    void tvaWin?.offsetWidth;
    tvaWin?.classList.add('is-pruning');
    playRepulsorChirp();
    selectTvaNode(selectedTvaId);
    showEggToast(`Branch "${tvaMeta[selectedTvaId]?.title}" pruned — For All Time. Always.`);
  });
  tvaRestoreBtn?.addEventListener('click', () => {
    prunedTvaIds.delete(selectedTvaId);
    document.querySelector(`.tva-node[data-node="${selectedTvaId}"]`)?.classList.remove('is-pruned');
    document.querySelector(`.tva-branch[data-branch="${selectedTvaId}"]`)?.classList.remove('is-pruned');
    selectTvaNode(selectedTvaId);
    soundEngine?.xpOpen?.();
  });
  tvaWarpBtn?.addEventListener('click', () => {
    const info = tvaMeta[selectedTvaId];
    if (info?.target) {
      toggleTva(false);
      document.querySelector(info.target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  /* --- 4. Spider-Man Web-Shoot Interactive Toy --- */
  const webBtn = document.querySelector('#spidey-web-btn');
  const webSvg = document.querySelector('#spidey-web-svg');
  const webPill = document.querySelector('#spidey-mode-pill');
  const webExitBtn = document.querySelector('#spidey-exit-btn');
  let webMode = false;
  let webTarget = null;
  let webStart = { x: 0, y: 0 };
  let webOrigTransform = '';
  let webAnchor = { x: 0, y: 0 };

  function setWebMode(next) {
    webMode = next;
    document.body.classList.toggle('web-mode-active', next);
    if (webBtn) webBtn.setAttribute('aria-pressed', String(next));
    if (webPill) webPill.hidden = !next;
    if (next) {
      playThwip();
      showEggToast('Thwip! Web Mode active — click & drag any card, icon, or record!', 'spidey-web');
    } else if (webSvg) {
      webSvg.innerHTML = '';
    }
  }

  webBtn?.addEventListener('click', () => setWebMode(!webMode));
  webExitBtn?.addEventListener('click', () => setWebMode(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && webMode) setWebMode(false);
  });

  function drawSilk(ax, ay, tx, ty) {
    if (!webSvg) return;
    const mx = (ax + tx) / 2;
    const my = (ay + ty) / 2 + 18;
    webSvg.innerHTML = `
      <path d="M${ax},${ay} Q${mx},${my} ${tx},${ty}" fill="none" stroke="rgba(255,255,255,0.92)" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M${ax},${ay} Q${mx},${my} ${tx},${ty}" fill="none" stroke="rgba(186,230,253,0.55)" stroke-width="5.5" stroke-linecap="round"/>
      <circle cx="${tx}" cy="${ty}" r="6" fill="none" stroke="#fff" stroke-width="1.8"/>
    `;
  }

  document.addEventListener('pointerdown', (e) => {
    if (!webMode) return;
    if (e.target.closest('#spidey-mode-pill, #spidey-web-btn')) return;
    const candidate = e.target.closest('.xp-d-icon, .xp-choreo-win, .diary-sheet, .lp-sleeve, .vinyl-wrap, .bios-row, .alley-poster, .mjolnir-widget, .record-crate');
    if (!candidate) return;
    e.preventDefault();
    webTarget = candidate;
    webStart = { x: e.clientX, y: e.clientY };
    webOrigTransform = candidate.style.transform || '';
    webAnchor = { x: e.clientX < window.innerWidth / 2 ? 0 : window.innerWidth, y: 0 };
    playThwip();
    drawSilk(webAnchor.x, webAnchor.y, e.clientX, e.clientY);
  }, true);

  document.addEventListener('pointermove', (e) => {
    if (!webTarget) return;
    const dx = Math.max(-140, Math.min(140, (e.clientX - webStart.x) * 0.65));
    const dy = Math.max(-120, Math.min(120, (e.clientY - webStart.y) * 0.65));
    webTarget.style.transition = 'none';
    webTarget.style.transform = `${webOrigTransform} translate(${dx}px, ${dy}px) rotate(${dx * 0.04}deg)`;
    drawSilk(webAnchor.x, webAnchor.y, e.clientX, e.clientY);
  });

  function releaseWeb() {
    if (!webTarget) return;
    const el = webTarget;
    webTarget = null;
    el.style.transition = 'transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1)';
    el.style.transform = webOrigTransform;
    setTimeout(() => { el.style.transition = ''; }, 580);
    if (webSvg) webSvg.innerHTML = '';
  }
  document.addEventListener('pointerup', releaseWeb);
  document.addEventListener('pointercancel', releaseWeb);

  /* --- 5. Infinity Gauntlet 6-Stone Multiverse Switcher --- */
  const stoneButtons = [...document.querySelectorAll('.inf-stone[data-stone]')];
  const gauntletGlow = document.querySelector('#gauntlet-glow-overlay');
  const starsCanvas = document.querySelector('#space-stars-canvas');
  const activeStones = new Set();
  const stoneMeta = {
    space: { freq: 293.66, msg: 'Space Stone: Warp-scroll starfield engaged.' },
    reality: { freq: 329.63, msg: 'Reality Stone: Crimson noir shift active.' },
    time: { freq: 392.0, msg: 'Time Stone: Rewinding the turntable!' },
    power: { freq: 220.0, msg: 'Power Stone: Bass pulse & purple strobe!' },
    mind: { freq: 493.88, msg: 'Mind Stone: Easter eggs illuminated in gold.' },
    soul: { freq: 349.23, msg: 'Soul Stone: Warm sepia filter over memories.' }
  };

  let starsRaf = null;
  let stars = [];
  function resizeStars() {
    if (!starsCanvas) return;
    starsCanvas.width = window.innerWidth;
    starsCanvas.height = window.innerHeight;
    stars = Array.from({ length: 110 }, () => ({
      x: Math.random() * starsCanvas.width,
      y: Math.random() * starsCanvas.height,
      z: 0.4 + Math.random() * 1.8
    }));
  }
  window.addEventListener('resize', resizeStars);
  resizeStars();

  function tickStars() {
    if (!activeStones.has('space') || !starsCanvas) {
      starsRaf = null;
      return;
    }
    const ctx = starsCanvas.getContext('2d');
    ctx.clearRect(0, 0, starsCanvas.width, starsCanvas.height);
    for (const st of stars) {
      st.y += st.z * 2.2;
      if (st.y > starsCanvas.height) {
        st.y = -4;
        st.x = Math.random() * starsCanvas.width;
      }
      ctx.fillStyle = `rgba(147, 197, 253, ${(0.3 + st.z * 0.35).toFixed(2)})`;
      ctx.fillRect(st.x, st.y, st.z * 1.4, st.z * 5.2);
    }
    starsRaf = requestAnimationFrame(tickStars);
  }

  stoneButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const stone = btn.dataset.stone;
      const nowOn = !activeStones.has(stone);
      if (nowOn) activeStones.add(stone);
      else activeStones.delete(stone);

      btn.setAttribute('aria-pressed', String(nowOn));
      document.body.classList.toggle(`stone-${stone}-on`, nowOn);

      if (stone === 'time') {
        window.__timeStoneReverse = nowOn;
      }
      if (stone === 'space' && nowOn && !starsRaf) {
        starsRaf = requestAnimationFrame(tickStars);
      }

      const info = stoneMeta[stone];
      if (nowOn && info) {
        playStoneChime(info.freq);
        showEggToast(info.msg);
      }

      if (activeStones.size === 6) {
        if (gauntletGlow) {
          gauntletGlow.classList.remove('is-active');
          void gauntletGlow.offsetWidth;
          gauntletGlow.classList.add('is-active');
        }
        triggerLightning();
        showEggToast('All 6 Infinity Stones aligned — Multiverse unlocked!', 'infinity-gauntlet');
      }
    });
  });
})();

/* ============================================================================
   5 Retro XP Club Features Module
   ============================================================================ */
(() => {
  const liveRegion = document.querySelector('#drag-live-region');
  let liveTimer = null;
  function announce(msg) {
    if (!liveRegion) return;
    liveRegion.textContent = msg;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => { liveRegion.textContent = ''; }, 1200);
  }

  /* --- 1. Real-Time "Late-Night Commit" Ambience Mode --- */
  const lnBtn = document.querySelector('#late-night-toggle');
  const lnStartBtn = document.querySelector('#sm-late-night');
  const lnLabel = document.querySelector('#late-night-label');
  const rainCanvas = document.querySelector('#xp-rain-canvas');
  const rainCtx = rainCanvas ? rainCanvas.getContext('2d') : null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LN_KEY = 'kite-late-night';
  let lateNightOn = false;
  let rainRaf = null;
  let rainDrops = [];

  function initRainDrops(w, h) {
    rainDrops = Array.from({ length: 85 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      len: 10 + Math.random() * 18,
      speed: 4.5 + Math.random() * 5.2,
      alpha: 0.16 + Math.random() * 0.32
    }));
  }

  function resizeRain() {
    if (!rainCanvas || !rainCtx) return;
    const rect = rainCanvas.parentElement?.getBoundingClientRect();
    if (!rect || rect.width < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    rainCanvas.width = Math.floor(rect.width * dpr);
    rainCanvas.height = Math.floor(rect.height * dpr);
    rainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initRainDrops(rect.width, rect.height);
  }

  function drawRainFrame() {
    if (!lateNightOn || !rainCanvas || !rainCtx) {
      rainRaf = null;
      return;
    }
    const w = rainCanvas.clientWidth || 800;
    const h = rainCanvas.clientHeight || 500;
    rainCtx.clearRect(0, 0, w, h);
    rainCtx.lineCap = 'round';
    for (const d of rainDrops) {
      rainCtx.strokeStyle = `rgba(167, 243, 208, ${d.alpha})`;
      rainCtx.lineWidth = 1.1;
      rainCtx.beginPath();
      rainCtx.moveTo(d.x, d.y);
      rainCtx.lineTo(d.x - d.len * 0.22, d.y + d.len);
      rainCtx.stroke();
      d.x -= d.speed * 0.22;
      d.y += d.speed;
      if (d.y > h + 20) {
        d.y = -20;
        d.x = Math.random() * (w + 60);
      }
    }
    rainRaf = requestAnimationFrame(drawRainFrame);
  }

  function setLateNight(force, persist = true) {
    lateNightOn = typeof force === 'boolean' ? force : !lateNightOn;
    document.documentElement.classList.toggle('late-night-mode', lateNightOn);
    lnBtn?.setAttribute('aria-pressed', String(lateNightOn));
    if (lnLabel) lnLabel.textContent = lateNightOn ? '2AM ON' : '2AM';
    if (lnStartBtn) lnStartBtn.textContent = lateNightOn ? 'Late-Night Mode: ON 🌙' : 'Late-Night Mode 🌙';
    if (persist) {
      try { localStorage.setItem(LN_KEY, lateNightOn ? 'on' : 'off'); } catch (_) {}
    }
    soundEngine.setRainAmbience(lateNightOn);
    if (lateNightOn) {
      resizeRain();
      if (!reducedMotion && !rainRaf) drawRainFrame();
      showEggToast('Late-Night Commit mode ON — rain & CRT glow active.');
    } else if (rainRaf) {
      cancelAnimationFrame(rainRaf);
      rainRaf = null;
      if (rainCtx && rainCanvas) rainCtx.clearRect(0, 0, rainCanvas.width, rainCanvas.height);
    }
    return lateNightOn;
  }

  lnBtn?.addEventListener('click', () => {
    setLateNight(!lateNightOn, true);
    soundEngine.xpClick();
  });
  lnStartBtn?.addEventListener('click', () => {
    toggleXpStartMenu(false);
    setLateNight(!lateNightOn, true);
    soundEngine.xpClick();
  });
  window.addEventListener('resize', () => { if (lateNightOn) resizeRain(); });

  // Sync rain ambience if master sound is toggled after late-night mode is enabled
  document.querySelector('#sound-toggle')?.addEventListener('click', () => {
    setTimeout(() => {
      if (lateNightOn) soundEngine.setRainAmbience(true);
    }, 60);
  });

  // Auto-trigger after 10 PM unless user explicitly chose off
  try {
    const savedLn = localStorage.getItem(LN_KEY);
    const hr = new Date().getHours();
    if (savedLn === 'on' || (savedLn === null && (hr >= 22 || hr < 5))) {
      setLateNight(true, false);
    }
  } catch (_) {}

  /* --- 2. Clippy-Style "Ghost in the Shell" Club Mascot (Kitey) --- */
  const kiteyEl = document.querySelector('#kitey-assistant');
  const kiteyBubble = document.querySelector('#kitey-bubble');
  const kiteyHandle = document.querySelector('#kitey-handle');
  const kiteyMsg = document.querySelector('#kitey-msg');
  const kiteyPrimary = document.querySelector('#kitey-act-primary');
  const kiteyNext = document.querySelector('#kitey-act-next');
  const kiteySwatBtns = [document.querySelector('#kitey-swat'), document.querySelector('#kitey-act-swat')];
  const kiteyTrayBtn = document.querySelector('#kitey-tray-btn');
  const smSummonKitey = document.querySelector('#sm-summon-kitey');
  let kiteyDismissed = false;
  let kiteyTipIdx = 0;

  function buildKiteyTips() {
    const hr = new Date().getHours();
    const tips = [
      {
        text: "It looks like you're procrastinating on your 75% attendance. Want me to open Terminal.cmd?",
        label: 'Open Terminal.cmd',
        action: () => openXpWin('terminal')
      },
      {
        text: `You've found ${foundSecrets.size} secret${foundSecrets.size === 1 ? '' : 's'} so far. Hint: try tuning the turntable FM radio to 99.9 MHz.`,
        label: 'Go to Radio',
        action: () => document.querySelector('#home')?.scrollIntoView({ behavior: 'smooth' })
      },
      {
        text: 'Need a meme sticker for the group chat? Spawn a custom Windows XP error dialog in ErrorGen.exe.',
        label: 'Open ErrorGen',
        action: () => openXpWin('errorgen')
      },
      {
        text: 'Psst... there is a suspicious floppy disk hiding in the bottom-right corner of this desktop. Try dragging it to Start!',
        label: 'Show me',
        action: () => {
          const usb = document.querySelector('#usb-drive-icon');
          usb?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }], { duration: 700, iterations: 2 });
        }
      },
      {
        text: hr >= 22 || hr < 5
          ? '2 AM commit energy detected. Switching on the cozy rain & CRT phosphor ambience?'
          : 'Tired of harsh daylight? Flip on Late-Night Commit (2 AM) mode for rain particles & CRT glow.',
        label: lateNightOn ? 'Turn off 2AM' : 'Enable 2AM',
        action: () => setLateNight(!lateNightOn, true)
      }
    ];
    return tips;
  }

  function showKiteyTip(idx = kiteyTipIdx) {
    const tips = buildKiteyTips();
    kiteyTipIdx = ((idx % tips.length) + tips.length) % tips.length;
    const tip = tips[kiteyTipIdx];
    if (kiteyMsg) kiteyMsg.textContent = tip.text;
    if (kiteyPrimary) {
      kiteyPrimary.textContent = tip.label;
      kiteyPrimary.onclick = () => {
        soundEngine.xpClick();
        tip.action();
      };
    }
    if (kiteyBubble) kiteyBubble.hidden = false;
  }

  function summonKitey() {
    if (!kiteyEl) return;
    kiteyDismissed = false;
    kiteyEl.classList.remove('is-swatted');
    kiteyEl.hidden = false;
    showKiteyTip(kiteyTipIdx);
    soundEngine.clippyPop();
  }

  function swatKitey() {
    if (!kiteyEl) return;
    kiteyDismissed = true;
    kiteyEl.classList.add('is-swatted');
    soundEngine.xpClose();
    setTimeout(() => {
      if (kiteyDismissed) kiteyEl.hidden = true;
    }, 560);
    showEggToast('Kitey swatted! Click ✈️ in the taskbar tray to summon back.');
  }

  kiteyNext?.addEventListener('click', () => {
    soundEngine.xpClick();
    showKiteyTip(kiteyTipIdx + 1);
  });
  kiteySwatBtns.forEach((b) => b?.addEventListener('click', swatKitey));
  kiteyTrayBtn?.addEventListener('click', summonKitey);
  smSummonKitey?.addEventListener('click', () => {
    toggleXpStartMenu(false);
    summonKitey();
  });

  // Accessible dragging for Kitey (pointer capture + keyboard arrows)
  if (kiteyHandle && kiteyEl) {
    let kOffX = 0;
    let kOffY = 0;
    let moved = false;
    function moveKitey(left, top) {
      const parent = kiteyEl.parentElement;
      if (!parent) return;
      const maxL = Math.max(0, parent.clientWidth - kiteyEl.offsetWidth);
      const maxT = Math.max(0, parent.clientHeight - kiteyEl.offsetHeight - 36);
      kiteyEl.style.left = `${Math.max(0, Math.min(left, maxL))}px`;
      kiteyEl.style.top = `${Math.max(0, Math.min(top, maxT))}px`;
      kiteyEl.style.right = 'auto';
      kiteyEl.style.bottom = 'auto';
    }
    kiteyHandle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const pRect = kiteyEl.parentElement.getBoundingClientRect();
      const kRect = kiteyEl.getBoundingClientRect();
      kOffX = e.clientX - kRect.left;
      kOffY = e.clientY - kRect.top;
      moved = false;
      kiteyHandle.setPointerCapture(e.pointerId);
      kiteyEl.dataset.pLeft = String(pRect.left);
      kiteyEl.dataset.pTop = String(pRect.top);
    });
    kiteyHandle.addEventListener('pointermove', (e) => {
      if (!kiteyHandle.hasPointerCapture(e.pointerId)) return;
      moved = true;
      kiteyHandle.classList.add('dragging');
      const pLeft = Number(kiteyEl.dataset.pLeft) || 0;
      const pTop = Number(kiteyEl.dataset.pTop) || 0;
      moveKitey(e.clientX - pLeft - kOffX, e.clientY - pTop - kOffY);
    });
    kiteyHandle.addEventListener('lostpointercapture', () => {
      kiteyHandle.classList.remove('dragging');
      if (moved) announce('Kitey moved');
      else if (kiteyBubble) kiteyBubble.hidden = !kiteyBubble.hidden;
    });
    kiteyHandle.addEventListener('keydown', (e) => {
      const step = 18;
      const kRect = kiteyEl.getBoundingClientRect();
      const pRect = kiteyEl.parentElement.getBoundingClientRect();
      let left = kRect.left - pRect.left;
      let top = kRect.top - pRect.top;
      if (e.key === 'ArrowLeft') left -= step;
      else if (e.key === 'ArrowRight') left += step;
      else if (e.key === 'ArrowUp') top -= step;
      else if (e.key === 'ArrowDown') top += step;
      else return;
      e.preventDefault();
      moveKitey(left, top);
      announce('Kitey moved');
    });
  }

  // Idle timer to pop up Kitey after 18s of inactivity
  let idleTimer = null;
  function resetIdleTimer() {
    clearTimeout(idleTimer);
    if (kiteyDismissed || !kiteyEl || !kiteyEl.hidden) return;
    idleTimer = setTimeout(() => {
      if (!kiteyDismissed && kiteyEl?.hidden) {
        const desk = document.querySelector('#desktop');
        if (desk) {
          const r = desk.getBoundingClientRect();
          if (r.top < window.innerHeight && r.bottom > 0) summonKitey();
        }
      }
    }, 18000);
  }
  ['pointermove', 'keydown', 'scroll', 'click'].forEach((ev) => {
    window.addEventListener(ev, resetIdleTimer, { passive: true });
  });
  resetIdleTimer();

  /* --- 3. Printable / Shareable "XP Error Dialog" Generator --- */
  const errForm = document.querySelector('#errgen-form');
  const errTitleInput = document.querySelector('#errgen-title');
  const errMsgInput = document.querySelector('#errgen-msg');
  const errBtnInput = document.querySelector('#errgen-btn-text');
  const errDlBtn = document.querySelector('#errgen-download');
  const errPrevTitle = document.querySelector('#errgen-prev-title');
  const errPrevMsg = document.querySelector('#errgen-prev-msg');
  const errPrevBadge = document.querySelector('#errgen-prev-badge');
  const errPrevBtn = document.querySelector('#errgen-prev-btn');
  const errPopupsLayer = document.querySelector('#xp-error-popups');

  const ICON_META = {
    warn: { glyph: '⚠', cls: 'is-warn', fill: '#facc15', stroke: '#92400e', text: '#111827', square: true },
    error: { glyph: '✖', cls: 'is-error', fill: '#dc2626', stroke: '#7f1d1d', text: '#ffffff', square: false },
    info: { glyph: 'i', cls: 'is-info', fill: '#2563eb', stroke: '#1e3a8a', text: '#ffffff', square: false }
  };

  function getErrState() {
    const iconVal = errForm?.querySelector('input[name="errgen-icon"]:checked')?.value || 'warn';
    return {
      title: (errTitleInput?.value || 'Windows Error').trim() || 'Windows Error',
      msg: (errMsgInput?.value || 'An unknown error has occurred.').trim() || 'An unknown error has occurred.',
      btnText: (errBtnInput?.value || 'OK').trim() || 'OK',
      icon: ICON_META[iconVal] ? iconVal : 'warn'
    };
  }

  function syncErrPreview() {
    const s = getErrState();
    const meta = ICON_META[s.icon];
    if (errPrevTitle) errPrevTitle.textContent = s.title;
    if (errPrevMsg) errPrevMsg.textContent = s.msg;
    if (errPrevBtn) errPrevBtn.textContent = s.btnText;
    if (errPrevBadge) {
      errPrevBadge.textContent = s.icon === 'info' ? 'ℹ' : meta.glyph;
      errPrevBadge.className = `xp-err-badge ${meta.cls}`;
    }
  }
  errForm?.addEventListener('input', syncErrPreview);
  errForm?.addEventListener('change', syncErrPreview);

  function wrapCanvasText(ctx2d, text, maxW) {
    const words = text.split(/\s+/);
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx2d.measureText(test).width > maxW && line) {
        lines.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function downloadErrorSticker(state = getErrState()) {
    const meta = ICON_META[state.icon];
    const scale = 2;
    const width = 460;
    const c = document.createElement('canvas');
    const c2 = c.getContext('2d');
    if (!c2) return;

    c2.font = '16px Tahoma, "DM Sans", sans-serif';
    const lines = wrapCanvasText(c2, state.msg, width - 108);
    const bodyH = Math.max(92, lines.length * 24 + 54);
    const height = 38 + bodyH + 48;

    c.width = width * scale;
    c.height = height * scale;
    c2.scale(scale, scale);

    // Outer XP blue border & panel
    c2.fillStyle = '#0055ea';
    c2.beginPath();
    c2.roundRect(0, 0, width, height, [8, 8, 3, 3]);
    c2.fill();

    // Inner beige surface
    c2.fillStyle = '#ece9d8';
    c2.fillRect(3, 36, width - 6, height - 39);

    // Titlebar gradient
    const tGrad = c2.createLinearGradient(0, 0, 0, 36);
    tGrad.addColorStop(0, '#0058ee');
    tGrad.addColorStop(0.15, '#3593ff');
    tGrad.addColorStop(0.6, '#127dff');
    tGrad.addColorStop(1, '#0369fc');
    c2.fillStyle = tGrad;
    c2.beginPath();
    c2.roundRect(2, 2, width - 4, 34, [6, 6, 0, 0]);
    c2.fill();

    // Title text
    c2.fillStyle = '#ffffff';
    c2.font = 'bold 15px Tahoma, "DM Sans", sans-serif';
    c2.textBaseline = 'middle';
    c2.fillText(state.title.slice(0, 42), 14, 19);

    // Close button
    c2.fillStyle = '#d4452c';
    c2.strokeStyle = '#ffffff';
    c2.lineWidth = 1.5;
    c2.beginPath();
    c2.roundRect(width - 30, 7, 22, 22, 3);
    c2.fill();
    c2.stroke();
    c2.fillStyle = '#ffffff';
    c2.font = 'bold 13px sans-serif';
    c2.textAlign = 'center';
    c2.fillText('✕', width - 19, 19);

    // Icon badge
    c2.fillStyle = meta.fill;
    c2.strokeStyle = meta.stroke;
    c2.lineWidth = 2.5;
    if (meta.square) {
      c2.beginPath();
      c2.roundRect(22, 58, 46, 46, 8);
      c2.fill();
      c2.stroke();
    } else {
      c2.beginPath();
      c2.arc(45, 81, 23, 0, Math.PI * 2);
      c2.fill();
      c2.stroke();
    }
    c2.fillStyle = meta.text;
    c2.font = 'bold 26px sans-serif';
    c2.fillText(meta.glyph, 45, 82);

    // Message text
    c2.textAlign = 'left';
    c2.fillStyle = '#111827';
    c2.font = '16px Tahoma, "DM Sans", sans-serif';
    lines.forEach((ln, idx) => {
      c2.fillText(ln, 84, 68 + idx * 24);
    });

    // OK Button
    const btnW = Math.max(94, c2.measureText(state.btnText).width + 32);
    const btnX = (width - btnW) / 2;
    const btnY = height - 42;
    const bGrad = c2.createLinearGradient(0, btnY, 0, btnY + 28);
    bGrad.addColorStop(0, '#ffffff');
    bGrad.addColorStop(1, '#d8d5c5');
    c2.fillStyle = bGrad;
    c2.strokeStyle = '#003c74';
    c2.lineWidth = 1.2;
    c2.beginPath();
    c2.roundRect(btnX, btnY, btnW, 28, 3);
    c2.fill();
    c2.stroke();
    c2.fillStyle = '#111827';
    c2.font = '13px Tahoma, "DM Sans", sans-serif';
    c2.textAlign = 'center';
    c2.fillText(state.btnText, width / 2, btnY + 15);

    const a = document.createElement('a');
    a.download = 'kite-xp-error.png';
    a.href = c.toDataURL('image/png');
    a.click();
    soundEngine.xpOpen();
    showEggToast('PNG sticker saved: kite-xp-error.png');
  }

  let popupCount = 0;
  function spawnErrorPopup(state = getErrState()) {
    if (!errPopupsLayer) return;
    const meta = ICON_META[state.icon];
    const dlg = document.createElement('div');
    dlg.className = 'xp-err-dialog is-spawned';
    const offset = (popupCount % 6) * 24;
    popupCount += 1;
    dlg.style.left = `${Math.min(180 + offset, Math.max(20, errPopupsLayer.clientWidth - 340))}px`;
    dlg.style.top = `${Math.min(72 + offset, Math.max(20, errPopupsLayer.clientHeight - 200))}px`;
    dlg.style.zIndex = String(50 + popupCount);

    const bar = document.createElement('div');
    bar.className = 'xp-err-titlebar';
    const titleSpan = document.createElement('span');
    titleSpan.textContent = state.title;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'xp-err-x';
    closeBtn.setAttribute('aria-label', 'Close popup');
    closeBtn.textContent = '✕';
    bar.append(titleSpan, closeBtn);

    const content = document.createElement('div');
    content.className = 'xp-err-content';
    const badge = document.createElement('span');
    badge.className = `xp-err-badge ${meta.cls}`;
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = state.icon === 'info' ? 'ℹ' : meta.glyph;
    const p = document.createElement('p');
    p.textContent = state.msg;
    content.append(badge, p);

    const foot = document.createElement('div');
    foot.className = 'xp-err-foot';
    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.textContent = state.btnText;
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.textContent = 'PNG';
    foot.append(okBtn, saveBtn);

    dlg.append(bar, content, foot);
    errPopupsLayer.appendChild(dlg);

    const dismiss = () => {
      dlg.remove();
      soundEngine.xpClose();
    };
    closeBtn.addEventListener('click', dismiss);
    okBtn.addEventListener('click', dismiss);
    saveBtn.addEventListener('click', () => downloadErrorSticker(state));

    // Draggable titlebar with pointer capture
    let dOffX = 0;
    let dOffY = 0;
    bar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      const r = dlg.getBoundingClientRect();
      dOffX = e.clientX - r.left;
      dOffY = e.clientY - r.top;
      bar.setPointerCapture(e.pointerId);
      popupCount += 1;
      dlg.style.zIndex = String(50 + popupCount);
    });
    bar.addEventListener('pointermove', (e) => {
      if (!bar.hasPointerCapture(e.pointerId)) return;
      bar.classList.add('dragging');
      const pRect = errPopupsLayer.getBoundingClientRect();
      const maxL = Math.max(0, pRect.width - dlg.offsetWidth);
      const maxT = Math.max(0, pRect.height - dlg.offsetHeight - 34);
      dlg.style.left = `${Math.max(0, Math.min(e.clientX - pRect.left - dOffX, maxL))}px`;
      dlg.style.top = `${Math.max(0, Math.min(e.clientY - pRect.top - dOffY, maxT))}px`;
    });
    bar.addEventListener('lostpointercapture', () => bar.classList.remove('dragging'));

    soundEngine.biosBeep(460, 0.08, 0.07);
  }

  errForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    spawnErrorPopup();
  });
  errDlBtn?.addEventListener('click', () => downloadErrorSticker());

  /* --- 4. Hidden "USB Drive" Plug-In Event --- */
  const usbIcon = document.querySelector('#usb-drive-icon');
  const usbFolderIcon = document.querySelector('#icon-usb-folder');
  const xpBgEl = document.querySelector('#xp-desktop-bg');
  const startBtnEl = document.querySelector('#xp-start-btn');
  const recycleIconEl = document.querySelector('#icon-recycle');
  const dockZoneEl = document.querySelector('#usb-dock-zone');
  const USB_KEY = 'kite-usb-unlocked';

  function unlockUsbFolder(silent = false) {
    usbIcon?.classList.add('is-plugged');
    if (usbFolderIcon) usbFolderIcon.hidden = false;
    try { localStorage.setItem(USB_KEY, '1'); } catch (_) {}
    if (!silent) {
      soundEngine.usbChime();
      showEggToast('Found New Hardware: KITE_SECRET_USB (E:) unlocked!', 'usb-drive');
      openXpWin('usbfolder');
    }
  }

  try {
    if (localStorage.getItem(USB_KEY) === '1') unlockUsbFolder(true);
  } catch (_) {}

  function rectsOverlap(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  if (usbIcon && xpBgEl) {
    let uOffX = 0;
    let uOffY = 0;
    let uMoved = false;
    usbIcon.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const r = usbIcon.getBoundingClientRect();
      uOffX = e.clientX - r.left;
      uOffY = e.clientY - r.top;
      uMoved = false;
      usbIcon.setPointerCapture(e.pointerId);
      xpBgEl.classList.add('usb-dragging');
    });
    usbIcon.addEventListener('pointermove', (e) => {
      if (!usbIcon.hasPointerCapture(e.pointerId)) return;
      uMoved = true;
      usbIcon.classList.add('dragging');
      const pRect = xpBgEl.getBoundingClientRect();
      const maxL = Math.max(0, pRect.width - usbIcon.offsetWidth);
      const maxT = Math.max(0, pRect.height - usbIcon.offsetHeight);
      usbIcon.style.left = `${Math.max(0, Math.min(e.clientX - pRect.left - uOffX, maxL))}px`;
      usbIcon.style.top = `${Math.max(0, Math.min(e.clientY - pRect.top - uOffY, maxT))}px`;
      usbIcon.style.right = 'auto';
      usbIcon.style.bottom = 'auto';
    });
    usbIcon.addEventListener('lostpointercapture', () => {
      usbIcon.classList.remove('dragging');
      xpBgEl.classList.remove('usb-dragging');
      const uRect = usbIcon.getBoundingClientRect();
      const targets = [startBtnEl, recycleIconEl, dockZoneEl].filter(Boolean);
      const hit = targets.some((t) => rectsOverlap(uRect, t.getBoundingClientRect()));
      if (hit) {
        unlockUsbFolder(false);
        announce('USB drive plugged in. Secret folder unlocked.');
      } else if (uMoved) {
        // Snap gently back to corner if not dropped on target
        usbIcon.style.left = '';
        usbIcon.style.top = '';
        usbIcon.style.right = '';
        usbIcon.style.bottom = '';
        showEggToast('Hint: Drop USB_KITE onto Start, Recycle Bin, or the green USB port!');
      }
    });
    usbIcon.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        unlockUsbFolder(false);
      }
    });
  }

  /* --- 5. Interactive "Cassette / Dial-Up" Secret Frequency Radio --- */
  const radioWrap = document.querySelector('#secret-radio');
  const radioKnob = document.querySelector('#radio-knob');
  const radioFreqEl = document.querySelector('#radio-freq');
  const radioHintEl = document.querySelector('#radio-hint');
  const radioLed = document.querySelector('#radio-led');
  const radioRange = document.querySelector('#radio-range');
  const radioBars = [...document.querySelectorAll('#secret-radio .radio-meter i')];

  const STATIONS = [
    {
      freq: 88.7,
      secretId: 'radio-887',
      hint: "88.7 LO-FI: Try 'messi' or 'chitti' in Terminal.cmd!",
      play: () => soundEngine.playMotif([[261.63, 0, 0.5], [329.63, 0.08, 0.45], [392.0, 0.16, 0.48], [493.88, 0.24, 0.65]])
    },
    {
      freq: 99.9,
      secretId: 'radio-999',
      hint: '99.9 MORSE (-.- .. - .): Drag the floppy USB to Start!',
      play: () => {
        soundEngine.playMorse('-.- .. - .', 680);
        if (radioLed) {
          radioLed.classList.add('is-morse');
          setTimeout(() => radioLed.classList.remove('is-morse'), 1400);
        }
      }
    },
    {
      freq: 104.3,
      secretId: 'radio-1043',
      hint: "104.3 SYNTH: Right-click XP desktop or try 'thanos'!",
      play: () => soundEngine.playMotif([[523.25, 0, 0.12, 'square'], [659.25, 0.12, 0.12, 'square'], [783.99, 0.24, 0.14, 'square'], [1046.5, 0.36, 0.28, 'sine']])
    }
  ];

  let curFreq = 88.0;
  let lastLockedFreq = null;
  let staticStopTimer = null;

  function setFrequency(val, isDragging = false) {
    curFreq = Math.max(87.5, Math.min(108.0, Math.round(val * 10) / 10));
    const deg = ((curFreq - 87.5) / (108.0 - 87.5)) * 270 - 135;
    if (radioKnob) radioKnob.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    if (radioFreqEl) radioFreqEl.textContent = curFreq.toFixed(1);
    if (radioRange) radioRange.value = String(curFreq);

    let bestStation = null;
    let bestDist = Infinity;
    for (const st of STATIONS) {
      const dist = Math.abs(curFreq - st.freq);
      if (dist < bestDist) {
        bestDist = dist;
        bestStation = st;
      }
    }

    const strength = bestDist <= 1.2 ? Math.max(1, Math.round((1 - bestDist / 1.2) * 5)) : 1;
    radioBars.forEach((bar, i) => bar.classList.toggle('lit', i < strength));

    const locked = bestStation && bestDist <= 0.25;
    radioWrap?.classList.toggle('is-locked', Boolean(locked));
    radioLed?.classList.toggle('is-locked', Boolean(locked));

    if (locked) {
      if (radioHintEl) radioHintEl.textContent = bestStation.hint;
      soundEngine.setRadioStatic(0.08);
      if (lastLockedFreq !== bestStation.freq) {
        lastLockedFreq = bestStation.freq;
        bestStation.play();
        showEggToast(`Radio locked ${bestStation.freq.toFixed(1)} MHz!`, bestStation.secretId);
      }
    } else {
      lastLockedFreq = null;
      if (radioHintEl) radioHintEl.textContent = 'TUNE: 88.7 · 99.9 · 104.3';
      if (isDragging) {
        soundEngine.setRadioStatic(0.85);
        clearTimeout(staticStopTimer);
        staticStopTimer = setTimeout(() => soundEngine.setRadioStatic(0), 260);
      }
    }
  }

  if (radioKnob) {
    let startX = 0;
    let startFreq = curFreq;
    radioKnob.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      startX = e.clientX;
      startFreq = curFreq;
      radioKnob.setPointerCapture(e.pointerId);
      if (!soundEngine.isEnabled()) soundEngine.setEnabled(true);
    });
    radioKnob.addEventListener('pointermove', (e) => {
      if (!radioKnob.hasPointerCapture(e.pointerId)) return;
      radioKnob.classList.add('dragging');
      const delta = (e.clientX - startX) * 0.08;
      setFrequency(startFreq + delta, true);
    });
    radioKnob.addEventListener('lostpointercapture', () => {
      radioKnob.classList.remove('dragging');
      soundEngine.setRadioStatic(0);
    });
    radioKnob.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        setFrequency(curFreq + 0.1, true);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        setFrequency(curFreq - 0.1, true);
      }
    });
  }
  radioRange?.addEventListener('input', () => setFrequency(parseFloat(radioRange.value), true));
  setFrequency(88.0, false);

  window.kiteFeatures = { setLateNight, summonKitey, spawnErrorPopup, unlockUsbFolder, setFrequency };
})();
