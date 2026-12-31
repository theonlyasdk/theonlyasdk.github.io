import * as THREE from 'three';

const NOISE_GLSL = /* glsl */ `
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.02 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }
`;

// Shared exact midnight-navy horizon color so sky and sea fuse with zero seam.
const HORIZON_GLSL = /* glsl */ `
  vec3 getHorizonColor(float celebration) {
    return mix(vec3(0.008, 0.011, 0.024), vec3(0.013, 0.015, 0.032), celebration);
  }
`;

export function createSkyShaderMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uCelebration: { value: 0 },
      uSurge: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCelebration;
      uniform float uSurge;
      varying vec3 vWorldDir;
      ${NOISE_GLSL}
      ${HORIZON_GLSL}

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.15, 1.0);

        vec3 horizon = getHorizonColor(uCelebration);
        vec3 midSky = mix(vec3(0.005, 0.009, 0.024), vec3(0.009, 0.012, 0.032), uCelebration);
        vec3 zenith = mix(vec3(0.002, 0.004, 0.011), vec3(0.003, 0.005, 0.016), uCelebration);

        vec3 col = mix(horizon, midSky, smoothstep(0.02, 0.28, h));
        col = mix(col, zenith, smoothstep(0.22, 0.80, h));

        // Lift subtle warm glow strictly ABOVE h = 0 so the horizon line equals getHorizonColor EXACTLY
        float aboveHorizon = smoothstep(0.01, 0.16, h);
        float centerAzimuth = max(0.0, dot(normalize(vec3(dir.x, 0.0, dir.z) + 1e-5), vec3(0.0, 0.0, -1.0)));
        float backGlow = pow(centerAzimuth, 3.4) * exp(-pow((h - 0.19) * 5.2, 2.0)) * aboveHorizon;
        vec3 glowHue = mix(vec3(0.18, 0.12, 0.06), vec3(0.28, 0.18, 0.08), uCelebration);
        col += glowHue * backGlow * (0.28 + 0.20 * uCelebration + 0.55 * uSurge);

        // Serene aurora ribbons kept HIGH overhead so the focal center stays calm & velvety
        float auroraMask = smoothstep(0.20, 0.40, h) * smoothstep(0.95, 0.34, h);
        vec2 aUv = dir.xz / (max(dir.y, 0.1) + 0.35);
        float ribbonA = fbm(aUv * 1.45 + vec2(uTime * 0.028, -uTime * 0.018));
        float ribbonB = fbm(aUv * 2.2 - vec2(uTime * 0.02, uTime * 0.026) + ribbonA * 1.35);
        float curtain = smoothstep(0.50, 0.88, ribbonB) * auroraMask;

        vec3 auroraCool = vec3(0.03, 0.22, 0.40);
        vec3 auroraWarm = vec3(0.32, 0.12, 0.28);
        vec3 auroraGold = vec3(0.46, 0.32, 0.12);
        vec3 auroraCol = mix(auroraCool, auroraWarm, smoothstep(0.36, 0.74, ribbonA));
        auroraCol = mix(auroraCol, auroraGold, 0.18 + 0.22 * uCelebration);
        col += auroraCol * curtain * (0.14 + 0.16 * uCelebration + 0.28 * uSurge);

        // Midnight surge lifted cleanly above horizon
        float surgeGlow = pow(centerAzimuth, 2.2) * exp(-abs(h - 0.22) * 4.0) * aboveHorizon * uSurge;
        col += vec3(0.62, 0.42, 0.16) * surgeGlow * 0.45;

        // Subtle anti-banding dither (zero near horizon for exact match)
        col += (hash(gl_FragCoord.xy) - 0.5) * 0.0022 * aboveHorizon;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Custom HDR-linear shader passed to Reflector.js (desktop high/medium tiers).
 * Omits tonemapping_fragment and colorspace_fragment so EffectComposer's OutputPass
 * applies ACES Filmic tone mapping once at the end.
 */
export function createMirrorWaterShader() {
  return {
    name: 'ObsidianMirrorWaterShader',
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uTime: { value: 0 },
      uCelebration: { value: 0 },
      uShockRadius: { value: 0 },
      uShockStrength: { value: 0 },
      uRippleBoost: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vProjUv;
      varying vec3 vWorldPos;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vProjUv = textureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uCelebration;
      uniform float uShockRadius;
      uniform float uShockStrength;
      uniform float uRippleBoost;
      varying vec4 vProjUv;
      varying vec3 vWorldPos;
      ${NOISE_GLSL}
      ${HORIZON_GLSL}

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(p);
        float camDist = length(cameraPosition - vWorldPos);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);

        // Calm glass-like luxury ripples (subtle so reflections stay regal & legible)
        float w1 = sin(p.x * 0.42 + uTime * 0.65 + noise(p * 0.14) * 1.8);
        float w2 = cos(p.y * 0.56 - uTime * 0.52 + noise(p * 0.22 + 4.3) * 1.6);
        float w3 = noise(p * 0.72 + vec2(uTime * 0.12, -uTime * 0.09)) - 0.5;
        vec2 normalOffset = vec2(w1 + w3 * 1.2, w2 + w3 * 1.1);

        // Expanding concentric shockwave ring at midnight
        float shockBand = exp(-pow((dist - uShockRadius) * 0.44, 2.0)) * uShockStrength;
        vec2 radialDir = dist > 0.001 ? p / dist : vec2(0.0, 1.0);
        normalOffset += radialDir * shockBand * 4.2 * sin((dist - uShockRadius) * 3.2);

        float distortAmp = (0.0075 + uRippleBoost * 0.018 + shockBand * 0.04) * clamp(camDist / 18.0, 0.25, 1.5);
        vec4 distortedUv = vProjUv;
        distortedUv.xy += normalOffset * distortAmp * distortedUv.w;

        vec3 refl = texture2DProj(tDiffuse, distortedUv).rgb;

        // Soft vertical mirror blur for glassy obsidian sheen
        vec4 reflUvB = distortedUv;
        reflUvB.y += 0.010 * reflUvB.w;
        vec3 reflSoft = texture2DProj(tDiffuse, reflUvB).rgb;
        refl = mix(refl, reflSoft, 0.24);

        // Physical Fresnel
        float ndotv = clamp(viewDir.y, 0.0, 1.0);
        float fresnel = mix(0.24, 0.88, pow(1.0 - ndotv, 3.0));

        vec3 deepBase = mix(vec3(0.004, 0.006, 0.014), vec3(0.008, 0.010, 0.022), uCelebration);
        vec3 col = mix(deepBase, refl * (color * 1.48), fresnel);

        // Delicate golden shimmer path down the central axis
        float shimmerAxis = exp(-abs(p.x) * 0.11) * smoothstep(2.0, -34.0, p.y);
        float sparkle = pow(max(0.0, sin(p.y * 1.3 - uTime * 1.05 + w3 * 4.0)), 14.0);
        vec3 shimmerTint = mix(vec3(0.42, 0.28, 0.12), vec3(0.86, 0.62, 0.26), uCelebration);
        col += shimmerTint * shimmerAxis * sparkle * (0.14 + 0.12 * uCelebration);

        // Glowing concentric wave crest during midnight transition
        col += vec3(1.15, 0.84, 0.42) * shockBand * 0.85;

        // Single refined inlaid reflection ring around the obsidian plinth
        float ringA = smoothstep(0.06, 0.0, abs(dist - 8.4));
        col += vec3(0.72, 0.54, 0.26) * ringA * (0.12 + 0.10 * uCelebration);

        // Seamless exponential melt into exact sky horizon color
        vec3 horizon = getHorizonColor(uCelebration);
        float fogFactor = smoothstep(12.0, 56.0, dist);
        fogFactor = fogFactor * fogFactor * (3.0 - 2.0 * fogFactor);
        col = mix(col, horizon, fogFactor);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  };
}

/**
 * Single-pass ultra-fast procedural obsidian water shader for Mobile / Low tier.
 * Zero extra reflection render pass — keeps mobile at smooth 60fps & fast load.
 */
export function createFastMirrorWaterMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCelebration: { value: 0 },
      uShockRadius: { value: 0 },
      uShockStrength: { value: 0 },
      uFlashIntensity: { value: 0 },
      uFlashColor: { value: new THREE.Color(0xffd080) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCelebration;
      uniform float uShockRadius;
      uniform float uShockStrength;
      uniform float uFlashIntensity;
      uniform vec3 uFlashColor;
      varying vec3 vWorldPos;
      ${NOISE_GLSL}
      ${HORIZON_GLSL}

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(p);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(viewDir.y, 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.8);

        float ripple = sin(p.x * 0.45 + uTime * 0.7) * cos(p.y * 0.58 - uTime * 0.55);
        float micro = sin(p.y * 1.45 - uTime * 1.15 + noise(p * 0.35) * 3.0);

        vec3 horizon = getHorizonColor(uCelebration);
        vec3 deep = vec3(0.004, 0.006, 0.015);
        vec3 col = mix(deep, horizon * 1.25, fresnel);

        // Faux warm golden monument reflection streak right beneath the year
        float monumentRefl = exp(-pow(p.x * 0.24, 2.0)) * exp(-pow((p.y - 3.5) * 0.14, 2.0));
        vec3 goldTint = mix(vec3(0.45, 0.30, 0.16), vec3(0.75, 0.52, 0.22), uCelebration);
        col += goldTint * monumentRefl * (0.28 + 0.12 * ripple) * (0.7 + 0.3 * micro);

        // Subtle shimmering highlight along water axis
        float shimmer = exp(-abs(p.x) * 0.12) * pow(max(0.0, micro), 10.0) * smoothstep(2.0, -30.0, p.y);
        col += goldTint * shimmer * 0.28;

        // Reactive ambient tint from fireworks bursts
        col += uFlashColor * uFlashIntensity * 0.03 * fresnel;

        // Expanding midnight shockwave crest
        float shockBand = exp(-pow((dist - uShockRadius) * 0.45, 2.0)) * uShockStrength;
        col += vec3(1.0, 0.76, 0.36) * shockBand * 0.85;

        // Soft inlaid ring
        float ringA = smoothstep(0.08, 0.0, abs(dist - 8.4));
        col += vec3(0.68, 0.50, 0.24) * ringA * 0.15;

        float fogFactor = smoothstep(12.0, 54.0, dist);
        fogFactor = fogFactor * fogFactor * (3.0 - 2.0 * fogFactor);
        col = mix(col, horizon, fogFactor);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Soft horizon atmospheric silk veil cylinder that erases any perceived edge
 * between the mirror ocean and the midnight sky dome.
 */
export function createHorizonMistMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: {
      uCelebration: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uCelebration;
      varying vec2 vUv;
      ${HORIZON_GLSL}

      void main() {
        vec3 col = getHorizonColor(uCelebration);
        float vertical = exp(-pow((vUv.y - 0.16) * 4.8, 2.0));
        gl_FragColor = vec4(col * 1.15, vertical * 0.62);
      }
    `,
  });
}

/** Crisp astronomy-grade starfield / micro-stardust shader (zero blobby halos). */
export function createStarMaterial(pointScale = 140.0) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uPointScale: { value: pointScale },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uPointScale;
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float twinkle = 0.58 + 0.42 * sin(uTime * (0.75 + fract(aPhase) * 1.2) + aPhase * 6.2831);
        vAlpha = twinkle;
        vColor = aColor;
        gl_PointSize = clamp(aSize * uPixelRatio * (uPointScale / max(1.0, -mvPosition.z)), 0.85, 5.5);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float core = exp(-d * d * 42.0);
        float a = core * vAlpha;
        gl_FragColor = vec4(vColor * (1.15 + core * 0.45), a);
      }
    `,
  });
}

/** Sharp incandescent spark tips for fireworks. */
export function createFireworkParticleMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vAlpha = aAlpha;
        vColor = aColor;
        float distScale = 210.0 / max(1.0, -mvPosition.z);
        gl_PointSize = clamp(aSize * uPixelRatio * distScale, 0.0, 22.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        if (vAlpha <= 0.005) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float core = exp(-d * d * 48.0);
        float halo = exp(-d * 7.5) * 0.48;
        vec3 hotCore = mix(vColor * 1.4, vec3(1.0, 0.98, 0.92), core * 0.72);
        float intensity = (core * 2.0 + halo) * vAlpha;
        gl_FragColor = vec4(hotCore * intensity, clamp(intensity, 0.0, 1.0));
      }
    `,
  });
}

/** Silky velocity-aligned spark streak trails (LineSegments). */
export function createFireworkTrailMaterial(boost = 1.45) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uBoost: { value: boost },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBoost;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (vAlpha <= 0.004) discard;
        gl_FragColor = vec4(vColor * vAlpha * uBoost, clamp(vAlpha * uBoost * 0.85, 0.0, 1.0));
      }
    `,
  });
}

/** Restrained architectural halo glow behind the astrolabe medallion. */
export function createHaloShaderMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.22 },
      uColorA: { value: new THREE.Color(0xe6be72) },
      uColorB: { value: new THREE.Color(0x6bb8ff) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float softRays = 0.8 + 0.2 * sin(angle * 8.0 + uTime * 0.22);
        float core = exp(-r * r * 7.2) * 0.42;
        float ring = exp(-pow((r - 0.62) * 20.0, 2.0)) * 0.36 * softRays;
        vec3 col = mix(uColorA, uColorB, 0.2 * (0.5 + 0.5 * sin(angle * 2.0 - uTime * 0.16)));
        float a = (core + ring) * uIntensity * smoothstep(1.0, 0.78, r);
        gl_FragColor = vec4(col * a * 1.15, a);
      }
    `,
  });
}
