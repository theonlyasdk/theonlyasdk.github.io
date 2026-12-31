// Application Orchestrator (Quality Tiers + Time + Audio + Three.js + GSAP + HUD).

import gsap from 'gsap';
import { NewYearClock, pad2 } from './time.js';
import { CelebrationAudio } from './audio.js';
import { NewYearScene } from './scene.js';
import { detectQualityTier, getQualityPreset, saveQualityTier } from './quality.js';

const body = document.body;
const canvas = document.getElementById('scene-canvas');
const fallbackEl = document.getElementById('webgl-fallback');
const eyebrowEl = document.getElementById('phase-eyebrow');
const finaleNumEl = document.getElementById('finale-number');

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

function setPhase(phase) {
  currentPhase = phase;
  body.dataset.phase = phase;

  if (phase === '2026') {
    eyebrowEl.textContent = 'Farewell Edition · Dec 31, 2026';
    btnTriggerLabel.textContent = 'Preview 2027';
    btnTrigger.title = 'Preview the midnight 2026 to 2027 transition';
  } else if (phase === 'countdown') {
    eyebrowEl.textContent = 'Final Countdown · Welcome 2027';
    btnTriggerLabel.textContent = 'Skip to 2027';
  } else if (phase === 'transition') {
    eyebrowEl.textContent = 'Midnight · Jan 1, 2027';
  } else if (phase === '2027') {
    eyebrowEl.textContent = 'Celebration Edition · Jan 1, 2027';
    btnTriggerLabel.textContent = 'Replay 2026→2027';
    btnTrigger.title = 'Replay the midnight transition';
  }
}

async function init() {
  if (!hasWebGL()) {
    fallbackEl.hidden = false;
    setPhase('2026');
    return;
  }

  const tier = detectQualityTier();
  const preset = getQualityPreset(tier);
  body.dataset.quality = preset.name;
  btnQualityLabel.textContent = preset.label;
  btnQuality.title = `Graphics: ${preset.label} (click to switch)`;

  const clock = new NewYearClock();
  const audio = new CelebrationAudio();
  const scene = new NewYearScene(canvas, audio, preset);

  await scene.loadTypography();
  scene.start();

  countdownCaptionEl.textContent = `Until Jan 1, 2027 · ${clock.timeZone.replaceAll('_', ' ')} · New minimal site coming soon`;

  const initialParts = clock.getParts();
  if (initialParts.isReached) {
    scene.setInstantMode('2027');
    setPhase('2027');
    // Clean, choreographed welcome salvo on flanks
    setTimeout(() => scene.fireworks.launchSalvo(4), 450);
  } else {
    scene.setInstantMode('2026');
    setPhase('2026');
    scene.heroGroup.scale.setScalar(0.94);
    gsap.to(scene.heroGroup.scale, {
      x: 1,
      y: 1,
      z: 1,
      duration: 1.5,
      ease: 'power3.out',
    });
  }

  function playMidnightTransition() {
    killActiveTimeline();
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

    // 1. Clean shatter of 2026 + symmetrical flanking fireworks (strictly clear of header text!)
    tl.add(() => {
      scene.group2026.visible = false;
      scene.triggerShardExplosion();
      scene.fireworks.explodeAt(-13.5, 12.2, -16, 'ring', null, 1.1);
      scene.fireworks.explodeAt(13.5, 12.2, -16, 'willow', null, 1.1);
      scene.fireworks.explodeAt(-17.5, 14.8, -19, 'chrysanthemum', null, 1.0);
      scene.fireworks.explodeAt(17.5, 14.8, -19, 'palm', null, 1.0);
    }, 0);

    // 2. Refined surge (zero milky blowout)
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

    // 3. Expanding vertical & sea-level shockwaves
    tl.fromTo(
      scene.shockwave.scale,
      { x: 0.8, y: 0.8, z: 0.8 },
      { x: 24, y: 24, z: 24, duration: 2.3, ease: 'power3.out' },
      0
    );
    tl.fromTo(
      scene.shockwaveMat,
      { opacity: 0.82 },
      { opacity: 0, duration: 2.0, ease: 'power2.out' },
      0
    );
    tl.fromTo(
      scene.shockwaveSea.scale,
      { x: 1, y: 1, z: 1 },
      { x: 38, y: 38, z: 38, duration: 2.8, ease: 'power2.out' },
      0
    );
    tl.fromTo(
      scene.shockwaveSeaMat,
      { opacity: 0.76 },
      { opacity: 0, duration: 2.5, ease: 'power2.out' },
      0
    );
    tl.fromTo(
      scene.fxState,
      { shockRadius: 0.5, shockStrength: 1.05 },
      { shockRadius: 68, shockStrength: 0, duration: 3.3, ease: 'power2.out' },
      0
    );

    // 4. Subtle majestic camera crane pull-back
    tl.to(
      scene.camera.position,
      {
        x: 0,
        y: 5.5,
        z: 29.8,
        duration: 2.1,
        ease: 'power2.inOut',
      },
      0
    );

    // 5. Regal rise of 2027
    tl.to(
      scene.fxState,
      { celebration: 1, duration: 2.4, ease: 'power2.inOut' },
      0.22
    );
    tl.to(
      scene.group2027.position,
      { x: 0, y: 0, z: 0, duration: 2.0, ease: 'power4.out' },
      0.4
    );
    tl.to(
      scene.group2027.rotation,
      { x: 0, y: 0, z: 0, duration: 2.1, ease: 'power3.out' },
      0.4
    );
    tl.to(
      scene.group2027.scale,
      { x: 1, y: 1, z: 1, duration: 1.9, ease: 'back.out(1.18)' },
      0.4
    );
    tl.to(
      scene.mat2027,
      { opacity: 1, duration: 1.25, ease: 'power2.out' },
      0.46
    );

    // 6. Settle into serene high-contrast celebration state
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

    // 7. Gentle peripheral foil confetti + balanced celebration salvo
    tl.to(scene, { confettiActive: 0.72, duration: 1.6, ease: 'power2.out' }, 0.85);
    tl.add(() => scene.fireworks.launchSalvo(4), 0.9);
    tl.add(() => scene.fireworks.launchSalvo(4), 2.8);
    tl.to(
      scene.camera.position,
      { x: 0, y: 4.9, z: 27.8, duration: 2.5, ease: 'power2.inOut' },
      2.5
    );
  }

  function replayFrom2026Countdown() {
    killActiveTimeline();
    lastCountdownSecond = null;
    scene.setInstantMode('2026');
    setPhase('2026');
    clock.startSimulation(6);
    updateCountdownUI();
  }

  function updateCountdownUI() {
    const parts = clock.getParts();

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

        gsap.fromTo(
          finaleNumEl,
          { scale: 1.22, opacity: 0.94 },
          { scale: 1.0, opacity: 0.7, duration: 0.65, ease: 'power3.out' }
        );
      }
    } else if (currentPhase === 'countdown') {
      setPhase('2026');
      scene.fireworks.setMode('ambient');
    }
  }

  updateCountdownUI();
  clockInterval = window.setInterval(updateCountdownUI, 120);

  // Controls
  btnSound.addEventListener('click', async () => {
    const on = await audio.toggle();
    btnSound.setAttribute('aria-pressed', String(on));
    btnSoundLabel.textContent = on ? 'Sound On' : 'Sound';
  });

  btnSalvo.addEventListener('click', () => {
    scene.fireworks.launchSalvo(4);
  });

  btnTrigger.addEventListener('click', () => {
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
    btnMotionLabel.textContent = isPaused ? 'Play' : 'Pause';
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
