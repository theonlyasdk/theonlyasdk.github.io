// Application Orchestrator:
// - Date Gate: 2026 countdown -> Jan 1–30 2027 3D celebration -> Jan 31+ minimal Coming soon...
// - Labyrinth Fly-Through Intro + Replay Journey
// - Frosted Glass Hamburger Popup housing former bottom bar info & controls

import gsap from 'gsap';
import { NewYearClock, pad2 } from './time.js';
import { CelebrationAudio } from './audio.js';
import { NewYearScene } from './scene.js';
import { detectQualityTier, getQualityPreset, saveQualityTier } from './quality.js';

const body = document.body;
const canvas = document.getElementById('scene-canvas');
const fallbackEl = document.getElementById('webgl-fallback');
const comingSoonEl = document.getElementById('coming-soon-view');
const eyebrowEl = document.getElementById('phase-eyebrow');
const finaleNumEl = document.getElementById('finale-number');

const btnSkipIntro = document.getElementById('btn-skip-intro');
const btnMenu = document.getElementById('btn-menu');
const btnMenuClose = document.getElementById('btn-menu-close');
const sceneMenu = document.getElementById('scene-menu');

const unitDaysEl = document.getElementById('unit-days');
const sepDaysEl = document.getElementById('sep-days');
const cdDaysEl = document.getElementById('cd-days');
const cdHoursEl = document.getElementById('cd-hours');
const cdMinutesEl = document.getElementById('cd-minutes');
const cdSecondsEl = document.getElementById('cd-seconds');
const countdownCaptionEl = document.getElementById('countdown-caption');

const btnSound = document.getElementById('btn-sound');
const btnSoundLabel = document.getElementById('btn-sound-label');
const btnSalvo = document.getElementById('btn-salvo');
const btnJourney = document.getElementById('btn-journey');
const btnTrigger = document.getElementById('btn-trigger');
const btnTriggerLabel = document.getElementById('btn-trigger-label');
const btnQuality = document.getElementById('btn-quality');
const btnQualityLabel = document.getElementById('btn-quality-label');
const btnMotion = document.getElementById('btn-motion');
const btnMotionLabel = document.getElementById('btn-motion-label');

const TIER_ORDER = ['high', 'medium', 'low'];

let activeTimeline = null;
let currentPhase = 'loading';
let lastCountdownSecond = null;
let clockInterval = null;
let isPaused = false;

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) || !!c.getContext('webgl');
  } catch {
    return false;
  }
}

function killActiveTimeline() {
  if (activeTimeline) {
    activeTimeline.kill();
    activeTimeline = null;
  }
}

function showComingSoon() {
  currentPhase = 'comingsoon';
  body.dataset.phase = 'comingsoon';
  body.classList.remove('is-intro');
  comingSoonEl.hidden = false;
  document.title = 'Coming soon... — theonlyasdk';
}

function setMenuOpen(open) {
  btnMenu.setAttribute('aria-expanded', String(open));
  btnMenu.setAttribute('aria-label', open ? 'Close scene controls menu' : 'Open scene controls menu');
  sceneMenu.hidden = !open;
}

function setPhase(phase) {
  currentPhase = phase;
  body.dataset.phase = phase;

  if (phase === '2026') {
    eyebrowEl.textContent = 'Farewell Edition · Dec 31, 2026';
    btnTriggerLabel.textContent = 'Preview 2027 Transition';
  } else if (phase === 'countdown') {
    eyebrowEl.textContent = 'Final Countdown · Welcome 2027';
    btnTriggerLabel.textContent = 'Skip to 2027';
  } else if (phase === 'transition') {
    eyebrowEl.textContent = 'Midnight · Jan 1, 2027';
  } else if (phase === '2027') {
    eyebrowEl.textContent = 'Celebration Edition · Jan 1–30, 2027';
    btnTriggerLabel.textContent = 'Replay 2026→2027';
  } else if (phase === 'comingsoon') {
    showComingSoon();
  }
}

async function init() {
  const clock = new NewYearClock();
  const initialParts = clock.getParts();

  // After January 30th (starting Jan 31, 2027 00:00:00 local) -> instant minimal Coming soon...
  if (initialParts.stage === 'comingsoon') {
    showComingSoon();
    return;
  }

  if (!hasWebGL()) {
    fallbackEl.hidden = false;
    setPhase('2026');
    return;
  }

  const tier = detectQualityTier();
  const preset = getQualityPreset(tier);
  body.dataset.quality = preset.name;
  btnQualityLabel.textContent = preset.label;

  const audio = new CelebrationAudio();
  const scene = new NewYearScene(canvas, audio, preset);

  await scene.loadTypography();
  scene.start();

  countdownCaptionEl.textContent = `Until Jan 1, 2027 · ${clock.timeZone.replaceAll('_', ' ')}`;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const skipIntroParam = new URLSearchParams(window.location.search).get('skipintro') === '1';

  // Configure initial scene mode
  if (initialParts.stage === '2027') {
    scene.setInstantMode('2027');
    setPhase('2027');
  } else {
    scene.setInstantMode('2026');
    setPhase('2026');
  }

  // Launch the dramatic obsidian-and-gold labyrinth fly-through!
  function runIntroJourney() {
    setMenuOpen(false);
    body.classList.add('is-intro');
    scene.startLabyrinthIntro(() => {
      body.classList.remove('is-intro');
      if (currentPhase === '2027') {
        scene.fireworks.launchSalvo(4);
      }
    });
  }

  if (!prefersReduced && !skipIntroParam) {
    runIntroJourney();
  } else if (initialParts.stage === '2027') {
    setTimeout(() => scene.fireworks.launchSalvo(4), 450);
  }

  function playMidnightTransition() {
    killActiveTimeline();
    body.classList.remove('is-intro');
    if (scene.labyrinth.active) {
      scene.skipLabyrinthIntro();
    }
    setPhase('transition');
    audio.playMidnightChime();

    scene.shockwave.scale.setScalar(0.5);
    scene.shockwaveMat.opacity = 0;
    scene.shockwaveSea.scale.setScalar(0.5);
    scene.shockwaveSeaMat.opacity = 0;
    scene.group2026.visible = true;
    scene.group2027.visible = true;
    scene.group2027.scale.setScalar(0.35);
    scene.group2027.position.set(0, -1.6, -3.0);
    scene.group2027.rotation.set(0, -0.28, 0);
    scene.mat2027.opacity = 0;
    scene.fxState.tension = 0;
    scene.confettiActive = 0;
    scene.confettiMat.opacity = 0;
    scene.confetti.visible = true;

    const tl = gsap.timeline({
      onComplete: () => {
        setPhase('2027');
        scene.fireworks.setMode('celebration');
      },
    });
    activeTimeline = tl;

    tl.add(() => {
      scene.group2026.visible = false;
      scene.triggerShardExplosion();
      scene.fireworks.explodeAt(-13.5, 12.2, -16, 'ring', null, 1.1);
      scene.fireworks.explodeAt(13.5, 12.2, -16, 'willow', null, 1.1);
      scene.fireworks.explodeAt(-17.5, 14.8, -19, 'chrysanthemum', null, 1.0);
      scene.fireworks.explodeAt(17.5, 14.8, -19, 'palm', null, 1.0);
    }, 0);

    tl.to(
      scene.fxState,
      {
        surge: 0.72,
        bloomStrength: preset.bloomStrength * 1.9,
        haloIntensity: 0.62,
        ringSpeed: 2.8,
        rippleBoost: 0.85,
        duration: 0.5,
        ease: 'power2.out',
      },
      0
    );

    tl.fromTo(scene.shockwave.scale, { x: 0.8, y: 0.8, z: 0.8 }, { x: 24, y: 24, z: 24, duration: 2.3, ease: 'power3.out' }, 0);
    tl.fromTo(scene.shockwaveMat, { opacity: 0.82 }, { opacity: 0, duration: 2.0, ease: 'power2.out' }, 0);
    tl.fromTo(scene.shockwaveSea.scale, { x: 1, y: 1, z: 1 }, { x: 38, y: 38, z: 38, duration: 2.8, ease: 'power2.out' }, 0);
    tl.fromTo(scene.shockwaveSeaMat, { opacity: 0.76 }, { opacity: 0, duration: 2.5, ease: 'power2.out' }, 0);
    tl.fromTo(scene.fxState, { shockRadius: 0.5, shockStrength: 1.05 }, { shockRadius: 68, shockStrength: 0, duration: 3.3, ease: 'power2.out' }, 0);

    tl.to(scene.camera.position, { x: 0, y: 5.5, z: 29.8, duration: 2.1, ease: 'power2.inOut' }, 0);
    tl.to(scene.fxState, { celebration: 1, duration: 2.4, ease: 'power2.inOut' }, 0.22);
    tl.to(scene.group2027.position, { x: 0, y: 0, z: 0, duration: 2.0, ease: 'power4.out' }, 0.4);
    tl.to(scene.group2027.rotation, { x: 0, y: 0, z: 0, duration: 2.1, ease: 'power3.out' }, 0.4);
    tl.to(scene.group2027.scale, { x: 1, y: 1, z: 1, duration: 1.9, ease: 'back.out(1.18)' }, 0.4);
    tl.to(scene.mat2027, { opacity: 1, duration: 1.25, ease: 'power2.out' }, 0.46);

    tl.to(
      scene.fxState,
      {
        surge: 0,
        bloomStrength: preset.bloomStrength * 1.12,
        haloIntensity: 0.3,
        ringSpeed: 1.25,
        rippleBoost: 0.22,
        duration: 2.2,
        ease: 'power2.inOut',
      },
      1.3
    );

    tl.to(scene, { confettiActive: 0.72, duration: 1.6, ease: 'power2.out' }, 0.85);
    tl.add(() => scene.fireworks.launchSalvo(4), 0.9);
    tl.add(() => scene.fireworks.launchSalvo(4), 2.8);
    tl.to(scene.camera.position, { x: 0, y: 4.9, z: 27.8, duration: 2.5, ease: 'power2.inOut' }, 2.5);
  }

  function replayFrom2026Countdown() {
    setMenuOpen(false);
    killActiveTimeline();
    lastCountdownSecond = null;
    if (scene.labyrinth.active) scene.skipLabyrinthIntro();
    body.classList.remove('is-intro');
    scene.setInstantMode('2026');
    setPhase('2026');
    clock.startSimulation(6);
    updateCountdownUI();
  }

  function updateCountdownUI() {
    const parts = clock.getParts();

    // Auto-switch back to Coming soon... if page stays open past Jan 30th midnight!
    if (parts.stage === 'comingsoon') {
      if (clockInterval) clearInterval(clockInterval);
      killActiveTimeline();
      audio.dispose();
      scene.dispose();
      showComingSoon();
      return;
    }

    const showDays = parts.days > 0;
    unitDaysEl.hidden = !showDays;
    sepDaysEl.hidden = !showDays;
    cdDaysEl.textContent = pad2(parts.days);
    cdHoursEl.textContent = pad2(parts.hours);
    cdMinutesEl.textContent = pad2(parts.minutes);
    cdSecondsEl.textContent = pad2(parts.seconds);

    if (parts.isReached) {
      if (currentPhase === '2026' || currentPhase === 'countdown') {
        playMidnightTransition();
      }
      return;
    }

    if (parts.totalSeconds <= 10) {
      if (currentPhase !== 'countdown') {
        setPhase('countdown');
        scene.fireworks.setMode('finale');
      }
      if (parts.totalSeconds !== lastCountdownSecond) {
        lastCountdownSecond = parts.totalSeconds;
        finaleNumEl.textContent = String(parts.totalSeconds);
        audio.playTick(parts.totalSeconds);

        const tension = (11 - parts.totalSeconds) / 10;
        gsap.to(scene.fxState, {
          tension,
          ringSpeed: 1 + tension * 2.1,
          haloIntensity: 0.22 + tension * 0.3,
          bloomStrength: preset.bloomStrength + tension * 0.16,
          duration: 0.45,
          ease: 'power2.out',
        });

        gsap.fromTo(finaleNumEl, { scale: 1.22, opacity: 0.94 }, { scale: 1.0, opacity: 0.7, duration: 0.65, ease: 'power3.out' });
      }
    } else if (currentPhase === 'countdown') {
      setPhase('2026');
      scene.fireworks.setMode('ambient');
    }
  }

  updateCountdownUI();
  clockInterval = window.setInterval(updateCountdownUI, 120);

  // Skip Intro button
  btnSkipIntro.addEventListener('click', () => {
    scene.skipLabyrinthIntro();
  });

  // Hamburger popup interactions (click toggle, close btn, outside click, Escape key)
  btnMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    setMenuOpen(sceneMenu.hidden);
  });

  btnMenuClose.addEventListener('click', () => setMenuOpen(false));

  document.addEventListener('pointerdown', (e) => {
    if (!sceneMenu.hidden && !sceneMenu.contains(e.target) && !btnMenu.contains(e.target)) {
      setMenuOpen(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !sceneMenu.hidden) {
      setMenuOpen(false);
      btnMenu.focus();
    }
  });

  // Menu control buttons
  btnSound.addEventListener('click', async () => {
    const on = await audio.toggle();
    btnSound.setAttribute('aria-pressed', String(on));
    btnSoundLabel.textContent = on ? 'Sound On' : 'Sound Off';
  });

  btnSalvo.addEventListener('click', () => {
    scene.fireworks.launchSalvo(4);
    setMenuOpen(false);
  });

  btnJourney.addEventListener('click', () => {
    runIntroJourney();
  });

  btnTrigger.addEventListener('click', () => {
    setMenuOpen(false);
    if (currentPhase === '2026' || currentPhase === 'countdown') {
      clock.startSimulation(0.05);
      updateCountdownUI();
    } else if (currentPhase === '2027') {
      replayFrom2026Countdown();
    }
  });

  btnQuality.addEventListener('click', () => {
    const nextIdx = (TIER_ORDER.indexOf(preset.name) + 1) % TIER_ORDER.length;
    const nextTier = TIER_ORDER[nextIdx];
    saveQualityTier(nextTier);
    const url = new URL(window.location.href);
    url.searchParams.set('quality', nextTier);
    window.location.href = url.toString();
  });

  btnMotion.addEventListener('click', () => {
    isPaused = !isPaused;
    scene.setPaused(isPaused);
    body.classList.toggle('is-paused', isPaused);
    btnMotionLabel.textContent = isPaused ? 'Resume Motion' : 'Pause Motion';
  });

  window.addEventListener('beforeunload', () => {
    if (clockInterval) clearInterval(clockInterval);
    killActiveTimeline();
    audio.dispose();
    scene.dispose();
  });
}

init().catch((err) => {
  console.error('Failed to initialize 3D New Year experience:', err);
  fallbackEl.hidden = false;
  setPhase('2026');
});
