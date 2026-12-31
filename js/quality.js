// Adaptive graphics quality tier detector for desktop cinema AA vs fast mobile rendering.
// Supports manual override via ?quality=high|medium|low.

export const QUALITY_PRESETS = {
  high: {
    name: 'high',
    label: 'Ultra AA',
    dprCap: 2.0,
    useComposer: true,
    useSMAA: true,
    msaaSamples: 8,
    useRealReflector: true,
    reflectorScale: 0.85,
    reflectorMaxSize: 1536,
    reflectorSamples: 4,
    textCurveSegments: 22,
    textBevelSegments: 10,
    skySegments: [64, 40],
    ringSegments: [24, 192],
    tickCount: 60,
    starCount: 1800,
    dustCount: 140,
    lanternCount: 16,
    confettiCount: 150,
    shardCount: 1050,
    maxParticles: 14000,
    maxTrailSegments: 9000,
    flashLights: 3,
    fireworkScale: 1.0,
    autoBurstsPerWave: 2,
    bloomStrength: 0.22,
    bloomRadius: 0.30,
    bloomThreshold: 0.98,
    fontTimeoutMs: 6500,
    usePhysicalMetal: true,
    useBrushedTexture: true,
  },
  medium: {
    name: 'medium',
    label: 'Balanced',
    dprCap: 1.6,
    useComposer: true,
    useSMAA: false,
    msaaSamples: 4,
    useRealReflector: true,
    reflectorScale: 0.55,
    reflectorMaxSize: 896,
    reflectorSamples: 0,
    textCurveSegments: 14,
    textBevelSegments: 6,
    skySegments: [40, 24],
    ringSegments: [16, 128],
    tickCount: 48,
    starCount: 1100,
    dustCount: 80,
    lanternCount: 10,
    confettiCount: 90,
    shardCount: 620,
    maxParticles: 8500,
    maxTrailSegments: 5000,
    flashLights: 2,
    fireworkScale: 0.88,
    autoBurstsPerWave: 1,
    bloomStrength: 0.25,
    bloomRadius: 0.32,
    bloomThreshold: 0.95,
    fontTimeoutMs: 5000,
    usePhysicalMetal: true,
    useBrushedTexture: true,
  },
  low: {
    name: 'low',
    label: 'Mobile Fast',
    dprCap: 1.25,
    useComposer: false,
    useSMAA: false,
    msaaSamples: 0,
    useRealReflector: false,
    reflectorScale: 0,
    reflectorMaxSize: 0,
    reflectorSamples: 0,
    textCurveSegments: 7,
    textBevelSegments: 2,
    skySegments: [24, 16],
    ringSegments: [10, 84],
    tickCount: 24,
    starCount: 520,
    dustCount: 38,
    lanternCount: 7,
    confettiCount: 48,
    shardCount: 280,
    maxParticles: 3600,
    maxTrailSegments: 2200,
    flashLights: 1,
    fireworkScale: 0.85,
    autoBurstsPerWave: 1,
    bloomStrength: 0,
    bloomRadius: 0,
    bloomThreshold: 1,
    fontTimeoutMs: 3600,
    usePhysicalMetal: false,
    useBrushedTexture: false,
  },
};

export function detectQualityTier() {
  const params = new URLSearchParams(window.location.search);
  const override = (params.get('quality') || '').toLowerCase();
  if (override === 'high' || override === 'medium' || override === 'low') {
    return override;
  }

  const saved = safeReadStorage('ny2027-quality');
  if (saved === 'high' || saved === 'medium' || saved === 'low') {
    return saved;
  }

  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const isSmallScreen = Math.min(window.innerWidth, window.innerHeight) < 760;
  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (saveData || isMobileUA || (isCoarsePointer && isSmallScreen) || cores <= 2 || memory <= 2) {
    return 'low';
  }

  if (isCoarsePointer || isSmallScreen || cores <= 4 || memory <= 4 || reducedMotion) {
    return 'medium';
  }

  return 'high';
}

export function getQualityPreset(tier) {
  return QUALITY_PRESETS[tier] || QUALITY_PRESETS.medium;
}

export function saveQualityTier(tier) {
  try {
    localStorage.setItem('ny2027-quality', tier);
  } catch {
    // Storage unavailable (private browsing)
  }
}

function safeReadStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
