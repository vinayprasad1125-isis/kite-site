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

/* --- Home -> About: KITE Knockout Zoom & Spinning Turntable --- */
const storyStage = document.querySelector('#home');
const kiteSvg = document.querySelector('#kite-svg');
const kiteLayer = document.querySelector('#kite-mask-layer');
const scrollCue = document.querySelector('#scroll-cue');
const vinylDisc = document.querySelector('#vinyl-disc');
const tonearmPivot = document.querySelector('#tonearm-pivot');
const label2 = document.querySelector('#vinyl-label-2');
const label3 = document.querySelector('#vinyl-label-3');
const chapters = [...document.querySelectorAll('.v-chapter')];
const navEl = document.querySelector('.nav');

let vinylAngle = 0;
let curArmAngle = 14;
function animateTurntable() {
  // Constant base spin + scroll-velocity boost
  vinylAngle = (vinylAngle + 0.25 + scrollBoost) % 360;
  scrollBoost *= 0.92;
  if (vinylDisc) {
    vinylDisc.style.transform = `rotate(${vinylAngle}deg)`;
  }

  // Scroll progress through .story-stage
  if (storyStage && kiteSvg) {
    const rect = storyStage.getBoundingClientRect();
    const maxScroll = Math.max(1, storyStage.offsetHeight - window.innerHeight);
    const p = Math.max(0, Math.min(1, -rect.top / maxScroll));

    // Smooth animated S-shaped tonearm: drops onto outer groove, then tracks inward across chapters
    if (tonearmPivot) {
      let targetArmAngle = 2; // Poised just at the record edge before reveal
      if (p >= 0.30 && p < 0.42) {
        const t = (p - 0.30) / 0.12;
        const eased = 1 - Math.pow(1 - t, 3);
        targetArmAngle = 2 + eased * 13; // Swings cleanly onto outer vinyl groove
      } else if (p >= 0.42) {
        const trackP = Math.min(1, (p - 0.42) / 0.58);
        targetArmAngle = 15 + trackP * 11; // Gradually tracks inward toward inner grooves
      }
      const microWobble = p >= 0.36 ? Math.sin(vinylAngle * (Math.PI / 180) * 2) * 0.16 : 0;
      curArmAngle += (targetArmAngle - curArmAngle) * 0.08;
      tonearmPivot.style.transform = `rotate(${(curArmAngle + microWobble).toFixed(2)}deg)`;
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
const winGdgbook = document.querySelector('#win-gdgbook');
const winCouncil = document.querySelector('#win-council');
const winShutdown = document.querySelector('#win-shutdown');
const safeTurnoff = document.querySelector('#safe-turnoff');
const crtBeam = document.querySelector('#crt-beam');
const heavenLight = document.querySelector('#heaven-light');
const heavenCore = heavenLight?.querySelector('.heaven-core');
const heavenRays = heavenLight?.querySelector('.heaven-rays');
const biosPageSection = document.querySelector('#contact');
const xpCouncilGrid = document.querySelector('#xp-council-grid');

// Populate Senior & Junior Council blank tiles + click-to-inspect
if (xpCouncilGrid) {
  const senior = members.filter((m) => m[1].includes('Senior'));
  const junior = members.filter((m) => m[1].includes('Junior'));
  const makeTiles = (list, label) => `
    <h3>${label}</h3>
    <div class="xp-c-grid">
      ${list.map((m, idx) => `<button type="button" class="xp-c-tile" data-name="${m[0]}" data-post="${m[1].split('·')[0].trim()}" data-council="${label}" data-domain="${label === 'Senior Council' ? 'Leadership' : 'Core Team'}" data-class="CRCE 2026-27" data-about="Building in the open and passing it on.">${String(idx + 1).padStart(2, '0')}</button>`).join('')}
    </div>
  `;
  xpCouncilGrid.innerHTML = makeTiles(senior, 'Senior Council') + makeTiles(junior, 'Junior Council');
  const tiles = [...xpCouncilGrid.querySelectorAll('.xp-c-tile')];
  tiles.forEach((tile) => {
    tile.onclick = () => {
      tiles.forEach((t) => t.classList.remove('active'));
      tile.classList.add('active');
      document.querySelector('#detail-avatar').textContent = tile.textContent;
      document.querySelector('#detail-name').textContent = tile.dataset.name;
      document.querySelector('#detail-post').textContent = tile.dataset.post;
      document.querySelector('#d-name').textContent = tile.dataset.name;
      document.querySelector('#d-post').textContent = tile.dataset.post;
      document.querySelector('#d-council').textContent = tile.dataset.council;
      document.querySelector('#d-domain').textContent = tile.dataset.domain;
      document.querySelector('#d-class').textContent = tile.dataset.class;
      document.querySelector('#d-about').textContent = tile.dataset.about;
    };
  });
  if (tiles[0]) tiles[0].click();
}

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

/* --- Interactive XP Desktop Windows, Taskbar Tabs & Desktop Icons --- */
const xpWins = {
  wmp: { el: winWmp, tab: document.querySelector('#tb-wmp'), manualState: null, maximized: false },
  gdgbook: { el: winGdgbook, tab: document.querySelector('#tb-gdgbook'), manualState: null, maximized: false },
  council: { el: winCouncil, tab: document.querySelector('#tb-council'), manualState: null, maximized: false }
};
const xpDesktopIcons = [...document.querySelectorAll('.xp-d-icon[data-win]')];
let xpWinTopZ = 10;
let activeXpWinKey = null;
let manualOverrideP = null;
let currentXpP = 0;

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
  w.manualState = 'open';
  manualOverrideP = currentXpP;
  setWinState(w.el, true, 1);
  focusXpWin(key);
}

function minimizeXpWin(key) {
  const w = xpWins[key];
  if (!w?.el) return;
  w.manualState = 'minimized';
  manualOverrideP = currentXpP;
  setWinState(w.el, false, 0.08);
  focusTopVisibleXpWin();
}

function closeXpWin(key) {
  const w = xpWins[key];
  if (!w?.el) return;
  w.manualState = 'closed';
  w.maximized = false;
  w.el.classList.remove('maximized');
  w.el.querySelector('.xp-max')?.setAttribute('aria-label', 'Maximize');
  manualOverrideP = currentXpP;
  setWinState(w.el, false, 0.88);
  focusTopVisibleXpWin();
}

function toggleMaximizeXpWin(key) {
  const w = xpWins[key];
  if (!w?.el) return;
  if (!isXpWinVisible(key)) openXpWin(key);
  w.maximized = !w.maximized;
  w.el.classList.toggle('maximized', w.maximized);
  w.el.querySelector('.xp-max')?.setAttribute('aria-label', w.maximized ? 'Restore' : 'Maximize');
  focusXpWin(key);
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
});

xpDesktopIcons.forEach((icon) => {
  icon.addEventListener('click', (e) => {
    e.stopPropagation();
    xpDesktopIcons.forEach((item) => item.classList.remove('selected'));
    icon.classList.add('selected');
    openXpWin(icon.dataset.win);
  });
});

xpBg?.addEventListener('click', (e) => {
  if (!e.target.closest('.xp-d-icon')) {
    xpDesktopIcons.forEach((item) => item.classList.remove('selected'));
  }
});

function updateXpChoreography() {
  if (!xpStage || !xpBg) return;
  const rect = xpStage.getBoundingClientRect();
  const maxScroll = Math.max(1, xpStage.offsetHeight - window.innerHeight);
  const p = Math.max(0, Math.min(1, -rect.top / maxScroll));
  currentXpP = p;

  if (manualOverrideP !== null && (Math.abs(p - manualOverrideP) > 0.08 || p >= 0.80)) {
    manualOverrideP = null;
    Object.values(xpWins).forEach((w) => {
      w.manualState = null;
    });
  }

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

  // 2. the gdgbook pops out from taskbar (0.16 -> 0.24), stays, minimizes (0.42 -> 0.50)
  if (xpWins.gdgbook.manualState === 'open') {
    setWinState(winGdgbook, true, 1);
  } else if (xpWins.gdgbook.manualState === 'minimized' || xpWins.gdgbook.manualState === 'closed') {
    setWinState(winGdgbook, false, 0.08);
  } else if (p >= 0.16 && p < 0.50) {
    let s = 1;
    if (p < 0.24) s = 0.08 + ((p - 0.16) / 0.08) * 0.92;
    else if (p > 0.42) s = Math.max(0.08, 1 - ((p - 0.42) / 0.08) * 0.92);
    setWinState(winGdgbook, true, s);
  } else {
    setWinState(winGdgbook, false, 0.08);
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
    else if (p < 0.50) syncTaskbarActive('gdgbook');
    else if (p < 0.80) syncTaskbarActive('council');
    else syncTaskbarActive(null);
  }

  // 4. Shutdown -> Steel Blue "Safe to turn off" -> Cyan Band Collapse -> Glowing White-Cyan Line -> Dot
  if (winShutdown) winShutdown.style.opacity = p >= 0.80 ? '1' : '0';
  if (safeTurnoff) safeTurnoff.style.opacity = p >= 0.85 ? '1' : '0';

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
      }
    }
  }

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

  L.marker(srmCoords, { icon: pinIcon })
    .addTo(map)
    .bindPopup('<strong>SRM Institute of Science and Technology</strong><br>Ramapuram Campus, Bharathi Salai<br>Chennai – 600 089, Tamil Nadu');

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
