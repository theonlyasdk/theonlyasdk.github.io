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
      p = rot * p * 2.03 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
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

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.15, 1.0);

        // Deep obsidian midnight sapphire zenith -> rich dark indigo horizon (zero milky wash)
        vec3 zenith = mix(vec3(0.004, 0.006, 0.018), vec3(0.007, 0.009, 0.028), uCelebration);
        vec3 midSky = mix(vec3(0.010, 0.016, 0.044), vec3(0.018, 0.020, 0.062), uCelebration);
        vec3 horizon = mix(vec3(0.026, 0.022, 0.048), vec3(0.042, 0.030, 0.064), uCelebration);

        vec3 col = mix(horizon, midSky, smoothstep(-0.04, 0.28, h));
        col = mix(col, zenith, smoothstep(0.22, 0.85, h));

        // Central warm golden horizon glow behind the sculpture (-Z direction)
        float centerAzimuth = max(0.0, dot(normalize(vec3(dir.x, 0.0, dir.z)), vec3(0.0, 0.0, -1.0)));
        float backGlow = pow(centerAzimuth, 3.6) * exp(-abs(h - 0.03) * 7.2);
        vec3 glowHue = mix(vec3(0.32, 0.18, 0.08), vec3(0.46, 0.26, 0.10), uCelebration);
        col += glowHue * backGlow * (0.22 + 0.18 * uCelebration + 0.55 * uSurge);

        // Flowing cosmic aurora curtains high overhead
        float auroraMask = smoothstep(0.08, 0.34, h) * smoothstep(0.95, 0.26, h);
        vec2 aUv = dir.xz / (max(dir.y, 0.08) + 0.35);
        float ribbonA = fbm(aUv * 1.65 + vec2(uTime * 0.035, -uTime * 0.02));
        float ribbonB = fbm(aUv * 2.45 - vec2(uTime * 0.025, uTime * 0.032) + ribbonA * 1.4);
        float curtain = smoothstep(0.48, 0.88, ribbonB) * auroraMask;

        vec3 auroraCool = vec3(0.04, 0.26, 0.46);
        vec3 auroraWarm = vec3(0.48, 0.14, 0.32);
        vec3 auroraGold = vec3(0.58, 0.38, 0.12);
        vec3 auroraCol = mix(auroraCool, auroraWarm, smoothstep(0.35, 0.72, ribbonA));
        auroraCol = mix(auroraCol, auroraGold, 0.24 + 0.28 * uCelebration);
        col += auroraCol * curtain * (0.18 + 0.20 * uCelebration + 0.35 * uSurge);

        // Subtle atmospheric star nebula dust band
        float band = exp(-pow((dir.y - 0.36 - dir.x * 0.28) * 3.6, 2.0));
        float dust = fbm(dir.xz * 4.2 + vec2(uTime * 0.008, 2.1));
        col += vec3(0.08, 0.11, 0.24) * band * smoothstep(0.40, 0.80, dust) * 0.24;

        // Soft midnight radial corona surge (brief, never washed out)
        float surgeGlow = pow(centerAzimuth, 2.2) * exp(-abs(h - 0.16) * 3.8) * uSurge;
        col += vec3(0.68, 0.46, 0.18) * surgeGlow * 0.55;

        // Subtle anti-banding dither
        col += (hash(gl_FragCoord.xy) - 0.5) * 0.003;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Custom HDR-linear shader passed to three/addons/objects/Reflector.js.
 * Omits tonemapping_fragment and colorspace_fragment so EffectComposer's
 * OutputPass applies ACES tone mapping once at the very end.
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

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(p);
        float camDist = length(cameraPosition - vWorldPos);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);

        // Multi-octave organic midnight water ripples
        float w1 = sin(p.x * 0.48 + uTime * 0.9 + noise(p * 0.16) * 2.2);
        float w2 = cos(p.y * 0.62 - uTime * 0.72 + noise(p * 0.24 + 4.3) * 1.9);
        float w3 = noise(p * 0.85 + vec2(uTime * 0.16, -uTime * 0.12)) - 0.5;
        vec2 normalOffset = vec2(w1 + w3 * 1.6, w2 + w3 * 1.4);

        // Concentric shockwave ring traveling outward across the mirror sea
        float shockBand = exp(-pow((dist - uShockRadius) * 0.42, 2.0)) * uShockStrength;
        vec2 radialDir = dist > 0.001 ? p / dist : vec2(0.0, 1.0);
        normalOffset += radialDir * shockBand * 4.5 * sin((dist - uShockRadius) * 3.4);

        // Projective ripple distortion scaled smoothly by distance
        float distortAmp = (0.012 + uRippleBoost * 0.022 + shockBand * 0.045) * clamp(camDist / 16.0, 0.25, 1.6);
        vec4 distortedUv = vProjUv;
        distortedUv.xy += normalOffset * distortAmp * distortedUv.w;

        vec3 refl = texture2DProj(tDiffuse, distortedUv).rgb;

        // Slight vertical soften approximation for calm obsidian water
        vec4 reflUvB = distortedUv;
        reflUvB.y += 0.014 * reflUvB.w;
        vec3 reflSoft = texture2DProj(tDiffuse, reflUvB).rgb;
        refl = mix(refl, reflSoft, 0.28);

        // Physical Fresnel curve
        float ndotv = clamp(viewDir.y, 0.0, 1.0);
        float fresnel = mix(0.22, 0.86, pow(1.0 - ndotv, 3.2));

        // Deep obsidian sea base + subtle golden horizon glint
        vec3 deepBase = mix(vec3(0.007, 0.010, 0.022), vec3(0.012, 0.015, 0.032), uCelebration);
        vec3 col = mix(deepBase, refl * (color * 1.38), fresnel);

        // Subtle sculpted golden wave shimmer along the central axis
        float shimmerAxis = exp(-abs(p.x) * 0.085) * smoothstep(5.0, -32.0, p.y);
        float sparkle = pow(max(0.0, sin(p.y * 1.4 - uTime * 1.3 + w3 * 5.0)), 10.0);
        vec3 shimmerTint = mix(vec3(0.45, 0.30, 0.16), vec3(0.95, 0.72, 0.36), uCelebration);
        col += shimmerTint * shimmerAxis * sparkle * (0.14 + 0.16 * uCelebration);

        // Glowing concentric wave crest during midnight shockwave
        col += vec3(1.1, 0.82, 0.42) * shockBand * 0.85;

        // Gentle concentric inlaid horizon ring right beneath the sculpture
        float ringA = smoothstep(0.08, 0.0, abs(dist - 8.6));
        float ringB = smoothstep(0.06, 0.0, abs(dist - 12.2));
        col += vec3(0.75, 0.56, 0.28) * (ringA * 0.16 + ringB * 0.08) * (0.7 + 0.5 * uCelebration);

        // Seamless fog melt matched strictly to sky horizon color (eliminates sharp seam)
        vec3 fogColor = mix(vec3(0.026, 0.022, 0.048), vec3(0.042, 0.030, 0.064), uCelebration);
        float fogFactor = smoothstep(18.0, 96.0, dist);
        col = mix(col, fogColor, fogFactor);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  };
}

export function createStarMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float twinkle = 0.62 + 0.38 * sin(uTime * (0.9 + fract(aPhase) * 1.4) + aPhase * 6.2831);
        vAlpha = twinkle;
        vColor = aColor;
        gl_PointSize = clamp(aSize * uPixelRatio * (185.0 / -mvPosition.z), 1.0, 12.0);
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
        float core = exp(-d * d * 26.0);
        float halo = smoothstep(0.5, 0.0, d) * 0.45;
        float a = (core + halo) * vAlpha;
        gl_FragColor = vec4(vColor * (1.2 + core * 0.8), a);
      }
    `,
  });
}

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
        float distScale = 240.0 / max(1.0, -mvPosition.z);
        gl_PointSize = clamp(aSize * uPixelRatio * distScale, 0.0, 46.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;

      void main() {
        if (vAlpha <= 0.004) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        // Crisp incandescent core surrounded by tight vivid chromatic aura
        float core = exp(-d * d * 42.0);
        float glow = exp(-d * 6.8) * 0.82;
        vec3 hotCore = mix(vColor * 1.45, vec3(1.0, 0.98, 0.92), core * 0.7);
        float intensity = (core * 2.15 + glow * 1.1) * vAlpha;
        gl_FragColor = vec4(hotCore * intensity, clamp(intensity, 0.0, 1.0));
      }
    `,
  });
}

export function createHaloShaderMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.5 },
      uColorA: { value: new THREE.Color(0xffdfa0) },
      uColorB: { value: new THREE.Color(0x94d8ff) },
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
        float rays = 0.72 + 0.28 * sin(angle * 12.0 + uTime * 0.35) * cos(angle * 5.0 - uTime * 0.2);
        float core = exp(-r * r * 5.8) * 0.55;
        float ring = exp(-pow((r - 0.56) * 14.0, 2.0)) * 0.65 * rays;
        float outerRing = exp(-pow((r - 0.84) * 26.0, 2.0)) * 0.25;

        float mixWave = 0.5 + 0.5 * sin(angle * 3.0 - uTime * 0.25 + r * 3.0);
        vec3 col = mix(uColorA, uColorB, mixWave * 0.28);
        float a = (core + ring + outerRing) * uIntensity * smoothstep(1.0, 0.78, r);
        gl_FragColor = vec4(col * a * 1.4, a);
      }
    `,
  });
}
