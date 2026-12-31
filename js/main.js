// Application Orchestrator (Layered Separation: Time + Audio + Three.js + GSAP + UI).
// Drives the live countdown to Jan 1, 2027 00:00:00 local time, the dramatic final
// 10-second anticipation tightening, the midnight shatter-and-rebirth GSAP timeline,
// and interactive celebration controls.

import gsap from 'gsap';
import { NewYearClock, pad2 } from './time.js';
import { CelebrationAudio } from './audio.js';
import { NewYearScene } from './scene.js';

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
const btnMotion = document.getElementById('btn-motion');
const btnMotionLabel = document.getElementById('btn-motion-label');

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

  const clock = new NewYearClock();
  const audio = new CelebrationAudio();
  const scene = new NewYearScene(canvas, audio);

  await scene.loadTypography();
  scene.start();

  // Gentle localized caption hint
  countdownCaptionEl.textContent = `Until Jan 1, 2027 · ${clock.timeZone.replaceAll('_', ' ')} · New minimal site coming soon`;

  // Choreographed grand entrance
  const initialParts = clock.getParts();
  if (initialParts.isReached) {
    scene.setInstantMode('2027');
    setPhase('2027');
    // Welcome salvo right on arrival
    setTimeout(() => scene.fireworks.launchSalvo(6), 450);
  } else {
    scene.setInstantMode('2026');
    setPhase('2026');
    scene.heroGroup.scale.setScalar(0.92);
    gsap.to(scene.heroGroup.scale, {
      x: 1,
      y: 1,
      z: 1,
      duration: 1.8,
      ease: 'power3.out',
    });
  }

  // Trigger the signature Midnight 2026 -> 2027 shatter & rebirth timeline
  function playMidnightTransition() {
    killActiveTimeline();
    setPhase('transition');
    audio.playMidnightChime();

    // Reset shockwaves & 2027 hidden start state
    scene.shockwave.scale.setScalar(0.5);
    scene.shockwaveMat.opacity = 0;
    scene.shockwaveSea.scale.setScalar(0.5);
    scene.shockwaveSeaMat.opacity = 0;
    scene.group2026.visible = true;
    scene.group2027.visible = true;
    scene.group2027.scale.setScalar(0.32);
    scene.group2027.position.set(0, -1.8, -3.5);
    scene.group2027.rotation.set(0, -0.35, 0);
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

    // 1. Instant shatter of 2026 into 1,400 tumbling gold/crystal shards!
    tl.add(() => {
      scene.group2026.visible = false;
      scene.triggerShardExplosion();
      // Hero explosion burst right behind the sculpture + twin flank rockets
      scene.fireworks.explodeAt(0, 5.2, -4, 'chrysanthemum', null, 1.35);
      scene.fireworks.explodeAt(-6, 7.2, -9, 'ring', null, 1.15);
      scene.fireworks.explodeAt(6, 7.2, -9, 'willow', null, 1.15);
    }, 0);

    // 2. Smooth radiant bloom & sky aurora surge (no milky washout or rapid strobing)
    tl.to(
      scene.fxState,
      {
        surge: 0.78,
        bloomStrength: 0.68,
        haloIntensity: 0.72,
        ringSpeed: 3.1,
        rippleBoost: 0.9,
        duration: 0.55,
        ease: 'power2.out',
      },
      0
    );

    // 3. Expanding vertical & sea-level shockwave rings
    tl.fromTo(
      scene.shockwave.scale,
      { x: 0.8, y: 0.8, z: 0.8 },
      { x: 24, y: 24, z: 24, duration: 2.4, ease: 'power3.out' },
      0
    );
    tl.fromTo(
      scene.shockwaveMat,
      { opacity: 0.92 },
      { opacity: 0, duration: 2.1, ease: 'power2.out' },
      0
    );
    tl.fromTo(
      scene.shockwaveSea.scale,
      { x: 1, y: 1, z: 1 },
      { x: 38, y: 38, z: 38, duration: 2.9, ease: 'power2.out' },
      0
    );
    tl.fromTo(
      scene.shockwaveSeaMat,
      { opacity: 0.85 },
      { opacity: 0, duration: 2.6, ease: 'power2.out' },
      0
    );
    tl.fromTo(
      scene.fxState,
      { shockRadius: 0.5, shockStrength: 1.15 },
      { shockRadius: 68, shockStrength: 0, duration: 3.4, ease: 'power2.out' },
      0
    );

    // 4. Cinematic camera crane sweep
    tl.to(
      scene.camera.position,
      {
        x: 0,
        y: 5.2,
        z: 26.2,
        duration: 2.2,
        ease: 'power2.inOut',
      },
      0
    );

    // 5. Majestic rebirth of 2027 rising out of the stardust
    tl.to(
      scene.fxState,
      {
        celebration: 1,
        duration: 2.6,
        ease: 'power2.inOut',
      },
      0.25
    );
    tl.to(
      scene.group2027.position,
      {
        x: 0,
        y: 0,
        z: 0,
        duration: 2.1,
        ease: 'power4.out',
      },
      0.42
    );
    tl.to(
      scene.group2027.rotation,
      {
        x: 0,
        y: 0,
        z: 0,
        duration: 2.2,
        ease: 'power3.out',
      },
      0.42
    );
    tl.to(
      scene.group2027.scale,
      {
        x: 1,
        y: 1,
        z: 1,
        duration: 2.0,
        ease: 'back.out(1.25)',
      },
      0.42
    );
    tl.to(
      scene.mat2027,
      {
        opacity: 1,
        duration: 1.35,
        ease: 'power2.out',
      },
      0.48
    );

    // 6. Settle bloom & rings into crisp high-contrast celebration state
    tl.to(
      scene.fxState,
      {
        surge: 0,
        bloomStrength: 0.42,
        haloIntensity: 0.36,
        ringSpeed: 1.35,
        rippleBoost: 0.25,
        duration: 2.4,
        ease: 'power2.inOut',
      },
      1.35
    );

    // 7. Unleash fluttering metallic confetti & grand fireworks salvos!
    tl.to(
      scene,
      {
        confettiActive: 0.78,
        duration: 1.8,
        ease: 'power2.out',
      },
      0.85
    );
    tl.add(() => scene.fireworks.launchSalvo(7), 0.75);
    tl.add(() => scene.fireworks.launchSalvo(6), 2.5);
    tl.to(
      scene.camera.position,
      {
        x: 0,
        y: 4.35,
        z: 23.8,
        duration: 2.6,
        ease: 'power2.inOut',
      },
      2.6
    );
  }

  function replayFrom2026Countdown() {
    killActiveTimeline();
    lastCountdownSecond = null;
    scene.setInstantMode('2026');
    setPhase('2026');
    clock.startSimulation(6); // Fast 6-second theatrical preview before shatter!
    updateCountdownUI();
  }

  function updateCountdownUI() {
    const parts = clock.getParts();

    // Update glass HUD digits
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

    // Final 10 seconds anticipation mode!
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
          ringSpeed: 1 + tension * 2.4,
          haloIntensity: 0.24 + tension * 0.34,
          bloomStrength: 0.34 + tension * 0.24,
          duration: 0.45,
          ease: 'power2.out',
        });

        // Subtle pulse on the giant countdown digit
        gsap.fromTo(
          finaleNumEl,
          { scale: 1.24, opacity: 0.95 },
          { scale: 1.0, opacity: 0.72, duration: 0.65, ease: 'power3.out' }
        );
      }
    } else if (currentPhase === 'countdown') {
      setPhase('2026');
      scene.fireworks.setMode('ambient');
    }
  }

  // Run crisp 120ms clock poll so second flips feel instantaneous
  updateCountdownUI();
  clockInterval = window.setInterval(updateCountdownUI, 120);

  // Control buttons
  btnSound.addEventListener('click', async () => {
    const on = await audio.toggle();
    btnSound.setAttribute('aria-pressed', String(on));
    btnSoundLabel.textContent = on ? 'Sound On' : 'Sound';
  });

  btnSalvo.addEventListener('click', () => {
    scene.fireworks.launchSalvo(6);
  });

  btnTrigger.addEventListener('click', () => {
    if (currentPhase === '2026' || currentPhase === 'countdown') {
      clock.startSimulation(0.05);
      updateCountdownUI();
    } else if (currentPhase === '2027') {
      replayFrom2026Countdown();
    }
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
