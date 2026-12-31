// Museum-Grade 3D New Year 2026 -> 2027 Scene.
// Composition: serene dark sanctuary around sculpted beveled Cinzel numerals,
// architectural obsidian-and-gold plinth, clean 2-ring horological astrolabe
// behind the year (never slicing through text), seamless horizon mist veil,
// WebGL2 MSAA (up to 8x) + SMAA post-processing on Desktop, and a blazingly
// fast direct-rendered single-pass tier on Mobile.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import {
  createSkyShaderMaterial,
  createMirrorWaterShader,
  createFastMirrorWaterMaterial,
  createStarMaterial,
  createHaloShaderMaterial,
} from './shaders.js';
import { FireworksEngine } from './fireworks.js';
import { LabyrinthIntro } from './labyrinth.js';

const FONT_URL = 'https://cdn.jsdelivr.net/fontsource/fonts/cinzel@6.0.1/latin-900-normal.ttf';

export class NewYearScene {
  constructor(canvas, audio, preset) {
    this.canvas = canvas;
    this.audio = audio;
    this.preset = preset;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, preset.dprCap);

    this.paused = false;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.elapsed = 0;
    this.confettiActive = 0;
    this.shardsActive = false;
    this.shardsTime = 0;
    this.pointer = new THREE.Vector2(0, 0);
    this.pointerTarget = new THREE.Vector2(0, 0);

    // Reusable math helpers initialized before any builder runs
    this.raycaster = new THREE.Raycaster();
    this.skyPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 18);
    this.tmpObj = new THREE.Object3D();
    this.tmpColor = new THREE.Color();
    this.clock = new THREE.Clock();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: preset.name === 'low' ? 'default' : 'high-performance',
      alpha: false,
    });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Query true GPU MSAA capability on WebGL2
    const gl = this.renderer.getContext();
    this.maxSamples = this.renderer.capabilities.isWebGL2 ? gl.getParameter(gl.MAX_SAMPLES) || 0 : 0;

    // Scene & Camera (generous headroom above raised grand astrolabe & below bottom HUD)
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, this.width / this.height, 0.2, 420);
    this.camera.position.set(0, 4.9, 27.8);

    // OrbitControls gracefully clamped above the mirror sea
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.target.set(0, 4.85, -0.8);
    this.controls.minDistance = 12;
    this.controls.maxDistance = 38;
    this.controls.minPolarAngle = Math.PI * 0.24;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.update();

    // Post-processing pipeline (WebGL2 MSAA HalfFloat RT + Bloom + SMAA + OutputPass)
    this.composer = null;
    this.bloomPass = null;
    this.smaaPass = null;
    this._setupPostProcessing();

    // Animation state proxies driven by GSAP
    this.fxState = {
      bloomStrength: preset.bloomStrength,
      celebration: 0,
      surge: 0,
      ringSpeed: 1,
      haloIntensity: 0.22,
      shockRadius: 0,
      shockStrength: 0,
      rippleBoost: 0,
      tension: 0,
    };

    // Environment, lighting & brushed metal textures
    this._setupEnvironment();
    this._setupLights();
    this.brushedMaps = preset.useBrushedTexture ? this._createBrushedMetalTextures() : null;
    this._createMaterials();

    // Scene Layers (clean, architectural, uncrowded)
    this._buildSkyAndStars();
    this._buildMirrorSea();
    this._buildPlinth();
    this._buildHaloAndShockwave();
    this._buildAstrolabe();
    this._buildSkyLanterns();
    this._buildStardust();
    this._buildShards();
    this._buildConfetti();

    // Sculpted Year Monoliths (harmoniously centered inside the upper halo ring!)
    this.heroGroup = new THREE.Group();
    this.heroGroup.position.set(0, 4.15, 0.25);
    this.heroGroup.scale.setScalar(0.92);
    this.scene.add(this.heroGroup);

    this.group2026 = new THREE.Group();
    this.group2027 = new THREE.Group();
    this.heroGroup.add(this.group2026);
    this.heroGroup.add(this.group2027);
    this.digits2026 = [];
    this.digits2027 = [];
    this.glyphOrigins2026 = [];

    // GPU Fireworks Symphony with velocity-aligned silky streak trails
    this.fireworks = new FireworksEngine(this.scene, this.audio, preset);

    // Architectural Obsidian & Gold Labyrinth Intro Fly-Through
    this.labyrinth = new LabyrinthIntro(this.scene, preset);
    this.onReveal = null;
    this.userInteracting = false;
    this.lastOrbitTime = 0;

    this.controls.addEventListener('start', () => {
      this.userInteracting = true;
      this.lastOrbitTime = this.elapsed;
    });
    this.controls.addEventListener('end', () => {
      this.userInteracting = false;
      this.lastOrbitTime = this.elapsed;
    });

    this._bindEvents();
  }

  _setupPostProcessing() {
    if (!this.preset.useComposer) return;

    const samples = this.renderer.capabilities.isWebGL2
      ? Math.min(this.preset.msaaSamples, this.maxSamples)
      : 0;

    // Crucial: multisampled HalfFloat render target keeps thin gold rings & serif edges razor-smooth!
    const rt = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(this.width * this.dpr)),
      Math.max(1, Math.floor(this.height * this.dpr)),
      {
        type: THREE.HalfFloatType,
        samples,
      }
    );

    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(this.width, this.height);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      this.preset.bloomStrength,
      this.preset.bloomRadius,
      this.preset.bloomThreshold
    );

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);

    // SMAA executes in linear-sRGB right BEFORE OutputPass in Three.js 0.188+
    if (this.preset.useSMAA) {
      this.smaaPass = new SMAAPass();
      this.composer.addPass(this.smaaPass);
    }

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  _setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();

    // Pure midnight-navy & champagne gallery softboxes (ZERO pink cast on obsidian plinth or bevels!)
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x030610);

    const panels = [
      { pos: [0, 15, 11], rot: [Math.PI * 0.36, 0, 0], size: [26, 6], color: 0xffebb8, power: 2.1 },
      { pos: [17, 5, 7], rot: [0, -Math.PI * 0.45, 0], size: [10, 16], color: 0xf0c272, power: 1.85 },
      { pos: [-17, 6, 5], rot: [0, Math.PI * 0.45, 0], size: [10, 16], color: 0x6eaee8, power: 1.45 },
      { pos: [0, 4, -18], rot: [0, 0, 0], size: [34, 12], color: 0x162442, power: 0.7 },
      { pos: [0, -10, 0], rot: [-Math.PI / 2, 0, 0], size: [40, 40], color: 0x060a16, power: 0.5 },
    ];

    for (const p of panels) {
      const geo = new THREE.PlaneGeometry(p.size[0], p.size[1]);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(p.color).multiplyScalar(p.power),
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...p.pos);
      mesh.rotation.set(...p.rot);
      envScene.add(mesh);
    }

    this.envRT = pmrem.fromScene(envScene, 0.05);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight(0x88b0f0, 0x20150d, 0.65);
    this.scene.add(hemi);

    // Crisp museum key light
    this.keyLight = new THREE.DirectionalLight(0xffebc8, 1.85);
    this.keyLight.position.set(12, 13, 18);
    this.scene.add(this.keyLight);

    // Cool sapphire architectural rim edge
    this.rimCool = new THREE.DirectionalLight(0x7acbff, 1.05);
    this.rimCool.position.set(-14, 9, -12);
    this.scene.add(this.rimCool);

    // Warm champagne back rim edge (replaces dusty pink)
    this.rimWarm = new THREE.DirectionalLight(0xf5cf90, 0.72);
    this.rimWarm.position.set(14, 4, -14);
    this.scene.add(this.rimWarm);

    // Two slow gliding softbox sweep lights (refined intensity — zero blown-out flares)
    this.sweepLightA = new THREE.PointLight(0xffe1a6, 5.8, 24, 1.7);
    this.sweepLightA.position.set(-6, 5.6, 6.2);
    this.scene.add(this.sweepLightA);

    this.sweepLightB = new THREE.PointLight(0x88c8ff, 3.6, 22, 1.8);
    this.sweepLightB.position.set(6, 3.2, 5.4);
    this.scene.add(this.sweepLightB);
  }

  _createBrushedMetalTextures() {
    const w = 256;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y++) {
      const shade = 112 + Math.floor(Math.random() * 32);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 320; i++) {
      const y = Math.random() * h;
      const x = Math.random() * w;
      const len = 28 + Math.random() * 110;
      const alpha = 0.035 + Math.random() * 0.07;
      ctx.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
      ctx.fillRect(x, y, len, 1);
    }

    const bump = new THREE.CanvasTexture(canvas);
    bump.wrapS = THREE.RepeatWrapping;
    bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.set(0.36, 0.36);
    return { bump };
  }

  _createMaterials() {
    const usePhysical = this.preset.usePhysicalMetal;
    const bump = this.brushedMaps ? this.brushedMaps.bump : null;

    if (usePhysical) {
      // 2026: Smoked antique rose-bronze titanium (dignified farewell tone)
      this.mat2026 = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0xbd8d69),
        metalness: 0.94,
        roughness: 0.25,
        bumpMap: bump,
        bumpScale: 0.014,
        emissive: new THREE.Color(0x321b0c),
        emissiveIntensity: 0.14,
        clearcoat: 0.55,
        clearcoatRoughness: 0.18,
        envMapIntensity: 1.18,
        transparent: true,
        opacity: 1,
      });

      // 2027: Satin molten royal champagne gold (razor-crisp bevels, zero washout)
      this.mat2027 = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0xebbb64),
        metalness: 0.96,
        roughness: 0.19,
        bumpMap: bump,
        bumpScale: 0.011,
        emissive: new THREE.Color(0x633c0c),
        emissiveIntensity: 0.15,
        clearcoat: 0.78,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.38,
        transparent: true,
        opacity: 1,
      });

      this.matObsidian = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0x03050a),
        metalness: 0.22,
        roughness: 0.24,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
        envMapIntensity: 0.36,
      });
    } else {
      // Mobile fast materials (zero clearcoat/bump overhead, still gleaming metallic!)
      this.mat2026 = new THREE.MeshStandardMaterial({
        color: new THREE.Color(0xc4946e),
        metalness: 0.92,
        roughness: 0.27,
        emissive: new THREE.Color(0x382010),
        emissiveIntensity: 0.22,
        envMapIntensity: 1.25,
        transparent: true,
        opacity: 1,
      });

      this.mat2027 = new THREE.MeshStandardMaterial({
        color: new THREE.Color(0xf0c26b),
        metalness: 0.94,
        roughness: 0.21,
        emissive: new THREE.Color(0x6b420f),
        emissiveIntensity: 0.24,
        envMapIntensity: 1.4,
        transparent: true,
        opacity: 1,
      });

      this.matObsidian = new THREE.MeshStandardMaterial({
        color: new THREE.Color(0x04060d),
        metalness: 0.22,
        roughness: 0.26,
        envMapIntensity: 0.32,
      });
    }

    this.matTrimGold = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xe0b96b),
      metalness: 0.96,
      roughness: 0.2,
      emissive: new THREE.Color(0x3b2408),
      emissiveIntensity: 0.14,
      envMapIntensity: 1.18,
    });

    this.matTrimPlatinum = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x8899b3),
      metalness: 0.92,
      roughness: 0.28,
      emissive: new THREE.Color(0x101c2d),
      emissiveIntensity: 0.12,
      envMapIntensity: 1.0,
    });
  }

  _buildSkyAndStars() {
    this.skyMat = createSkyShaderMaterial();
    const [ws, hs] = this.preset.skySegments;
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(200, ws, hs), this.skyMat);
    this.scene.add(this.skyDome);

    // Crisp astronomy-grade pinpoint starfield
    const count = this.preset.starCount;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const starHues = [
      new THREE.Color(0xfff8e6),
      new THREE.Color(0xffe6bf),
      new THREE.Color(0xd2e8ff),
      new THREE.Color(0xffffff),
    ];

    for (let i = 0; i < count; i++) {
      const r = 82 + Math.random() * 100;
      const theta = Math.random() * Math.PI * 2;
      const yBias = Math.pow(Math.random(), 0.7);
      const phi = Math.acos(0.06 + yBias * 0.94);

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      sizes[i] = 0.65 + Math.pow(Math.random(), 3.6) * 2.2;
      phases[i] = Math.random() * 10;

      const c = starHues[Math.floor(Math.random() * starHues.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    this.starMat = createStarMaterial(132.0);
    this.starMat.uniforms.uPixelRatio.value = this.dpr;
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.stars);
  }

  _buildMirrorSea() {
    const seaGeo = new THREE.PlaneGeometry(240, 240);

    if (this.preset.useRealReflector) {
      const targetW = Math.min(
        this.preset.reflectorMaxSize,
        Math.max(256, Math.floor(this.width * this.dpr * this.preset.reflectorScale))
      );
      const targetH = Math.min(
        this.preset.reflectorMaxSize,
        Math.max(256, Math.floor(this.height * this.dpr * this.preset.reflectorScale))
      );
      const samples = this.renderer.capabilities.isWebGL2
        ? Math.min(this.preset.reflectorSamples, this.maxSamples)
        : 0;

      this.mirrorSea = new Reflector(seaGeo, {
        clipBias: 0.004,
        textureWidth: targetW,
        textureHeight: targetH,
        color: 0x3b4258,
        multisample: samples,
        shader: createMirrorWaterShader(),
      });
      this.isRealReflector = true;
    } else {
      this.fastSeaMat = createFastMirrorWaterMaterial();
      this.mirrorSea = new THREE.Mesh(seaGeo, this.fastSeaMat);
      this.isRealReflector = false;
    }

    this.mirrorSea.rotation.x = -Math.PI / 2;
    this.mirrorSea.position.y = 0;
    this.scene.add(this.mirrorSea);
  }

  _buildPlinth() {
    // Sculpted floating obsidian marble ceremonial dais with inlaid champagne-gold bezels
    const segs = this.preset.name === 'low' ? 48 : 96;
    const plinthGroup = new THREE.Group();
    plinthGroup.position.set(0, 0.14, 0);

    // Lower wide dark slab
    const slab = new THREE.Mesh(
      new THREE.CylinderGeometry(5.85, 6.22, 0.24, segs),
      this.matObsidian
    );
    plinthGroup.add(slab);

    // Subtle upper recessed tier
    const tier = new THREE.Mesh(
      new THREE.CylinderGeometry(4.95, 5.18, 0.12, segs),
      this.matObsidian
    );
    tier.position.y = 0.18;
    plinthGroup.add(tier);

    // Two razor-fine inlaid champagne-gold trim rings
    const rimOuter = new THREE.Mesh(
      new THREE.TorusGeometry(5.86, 0.028, 12, segs),
      this.matTrimGold
    );
    rimOuter.rotation.x = Math.PI / 2;
    rimOuter.position.y = 0.12;
    plinthGroup.add(rimOuter);

    const rimInner = new THREE.Mesh(
      new THREE.TorusGeometry(4.96, 0.02, 12, segs),
      this.matTrimGold
    );
    rimInner.rotation.x = Math.PI / 2;
    rimInner.position.y = 0.245;
    plinthGroup.add(rimInner);

    // Whisper-soft warm gold underglow kissing the obsidian water
    this.baseHaloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xe6ba6b),
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const underGlow = new THREE.Mesh(new THREE.RingGeometry(5.8, 7.1, segs), this.baseHaloMat);
    underGlow.rotation.x = -Math.PI / 2;
    underGlow.position.y = -0.06;
    plinthGroup.add(underGlow);

    this.scene.add(plinthGroup);
  }

  _buildHaloAndShockwave() {
    this.haloMat = createHaloShaderMaterial();
    const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 15.5), this.haloMat);
    haloMesh.position.set(0, 5.2, -4.4);
    this.scene.add(haloMesh);

    const swSegs = this.preset.name === 'low' ? 64 : 128;
    this.shockwaveMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffe099).multiplyScalar(1.8),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shockwave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.042, 12, swSegs), this.shockwaveMat);
    this.shockwave.position.set(0, 4.0, 0.25);
    this.scene.add(this.shockwave);

    this.shockwaveSeaMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffb866).multiplyScalar(1.6),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shockwaveSea = new THREE.Mesh(new THREE.TorusGeometry(1, 0.032, 10, swSegs), this.shockwaveSeaMat);
    this.shockwaveSea.rotation.x = Math.PI / 2;
    this.shockwaveSea.position.y = 0.16;
    this.scene.add(this.shockwaveSea);
  }

  _buildAstrolabe() {
    // Clean, iconic 2-ring horological halo resting WITH MILLIMETER PRECISION on the plinth (y = 0.38)
    // and strictly behind the year numerals — never cutting through the digits or plunging into the dais!
    const [tubularSegs, radialSegs] = this.preset.ringSegments;
    const outerRadius = 5.35;
    const plinthTopY = 0.38;
    this.astrolabe = new THREE.Group();
    this.astrolabe.position.set(0, plinthTopY + outerRadius, -3.55);
    this.scene.add(this.astrolabe);

    // 1. Grand champagne-gold precision meridian ring
    this.ringOuter = new THREE.Group();
    const outerMesh = new THREE.Mesh(
      new THREE.TorusGeometry(outerRadius, this.preset.name === 'low' ? 0.056 : 0.048, tubularSegs, radialSegs),
      this.matTrimGold
    );
    this.ringOuter.add(outerMesh);

    // Precision watchmaker dial ticks (instanced)
    const tickCount = this.preset.tickCount;
    const majorEvery = tickCount / 12;
    const tickGeo = new THREE.BoxGeometry(0.026, 0.2, 0.04);
    const ticks = new THREE.InstancedMesh(tickGeo, this.matTrimGold, tickCount);
    for (let i = 0; i < tickCount; i++) {
      const a = (i / tickCount) * Math.PI * 2;
      const isMajor = i % majorEvery === 0;
      const r = isMajor ? outerRadius - 0.28 : outerRadius - 0.19;
      this.tmpObj.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      this.tmpObj.rotation.set(0, 0, a - Math.PI / 2);
      this.tmpObj.scale.set(isMajor ? 1.4 : 0.72, isMajor ? 1.32 : 0.65, 1);
      this.tmpObj.updateMatrix();
      ticks.setMatrixAt(i, this.tmpObj.matrix);
    }
    ticks.instanceMatrix.needsUpdate = true;
    this.ringOuter.add(ticks);

    // 4 Cardinal diamond stars
    const starGeo = new THREE.OctahedronGeometry(0.105, 0);
    const starMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xfff0c8).multiplyScalar(1.55),
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const jewel = new THREE.Mesh(starGeo, starMat);
      jewel.position.set(Math.cos(a) * outerRadius, Math.sin(a) * outerRadius, 0);
      jewel.rotation.set(0, 0, a);
      this.ringOuter.add(jewel);
    }
    this.astrolabe.add(this.ringOuter);

    // 2. Single clean dark platinum tilted gimbal ring hovering comfortably ABOVE the plinth!
    this.ringMid = new THREE.Group();
    const midMesh = new THREE.Mesh(
      new THREE.TorusGeometry(4.78, this.preset.name === 'low' ? 0.036 : 0.028, Math.max(8, Math.floor(tubularSegs * 0.75)), radialSegs),
      this.matTrimPlatinum
    );
    this.ringMid.add(midMesh);
    this.ringMid.rotation.set(0.32, 0.48, 0.12);
    this.astrolabe.add(this.ringMid);

    // Two graceful orbiting comet pearls on outer ring
    this.cometOrbs = [];
    const orbGeo = new THREE.SphereGeometry(0.085, 16, 16);
    const orbSpecs = [
      { radius: outerRadius, speed: 0.28, phase: 0.6, color: 0xfff0c4 },
      { radius: outerRadius, speed: 0.28, phase: 0.6 + Math.PI, color: 0x9cd8ff },
    ];
    for (const s of orbSpecs) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(s.color).multiplyScalar(1.75),
      });
      const mesh = new THREE.Mesh(orbGeo, mat);
      this.astrolabe.add(mesh);
      this.cometOrbs.push({ mesh, ...s });
    }

    // Subtle faceted smoky sapphire diamond medallion centered behind the sculpture gap
    const crystalGeo = new THREE.OctahedronGeometry(0.88, 0);
    this.crystalMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xcde8ff),
      metalness: 0.45,
      roughness: 0.06,
      transparent: true,
      opacity: 0.32,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      emissive: new THREE.Color(0x4c3416),
      emissiveIntensity: 0.16,
      envMapIntensity: 1.85,
      side: THREE.DoubleSide,
    });
    this.crystalCore = new THREE.Mesh(crystalGeo, this.crystalMat);
    this.crystalCore.position.set(0, -1.58, -0.7);
    this.crystalCore.scale.set(0.92, 1.38, 0.92);
    this.astrolabe.add(this.crystalCore);

    // Minimalist bronze mounting collar seated precisely where the grand ring meets the dais
    const socket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.38, 0.14, 24),
      this.matTrimGold
    );
    socket.position.set(0, plinthTopY + 0.03, -3.55);
    this.scene.add(socket);
  }

  _buildSkyLanterns() {
    // Distant serene horizon lanterns framing the left & right flanks only
    const count = this.preset.lanternCount;
    const geo = new THREE.CylinderGeometry(0.16, 0.11, 0.34, 8, 1, false);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffb45c).multiplyScalar(1.38),
      transparent: true,
      opacity: 0.8,
    });
    this.lanterns = new THREE.InstancedMesh(geo, mat, count);
    this.lanternData = [];

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.lanternData.push({
        x: side * (13 + Math.random() * 26),
        y: 1.5 + Math.random() * 22,
        z: -28 - Math.random() * 34,
        speed: 0.2 + Math.random() * 0.32,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 0.3 + Math.random() * 0.55,
        scale: 0.6 + Math.random() * 0.85,
      });
    }
    this.scene.add(this.lanterns);
  }

  _buildStardust() {
    // Sparse micro-glints orbiting softly OUTSIDE the central monolith corridor
    const count = this.preset.dustCount;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    this.dustBase = [];
    const hues = [new THREE.Color(0xffe6ad), new THREE.Color(0xd2eaff), new THREE.Color(0xffd0df)];

    for (let i = 0; i < count; i++) {
      const r = 8.2 + Math.random() * 14;
      const a = Math.random() * Math.PI * 2;
      const y = 1.0 + Math.random() * 11.5;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(a) * r * 0.72 - 2.0;
      sizes[i] = 0.5 + Math.random() * 0.85;
      phases[i] = Math.random() * 10;

      const c = hues[i % hues.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      this.dustBase.push({ r, a, y, speed: 0.03 + Math.random() * 0.08 });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    this.dustMat = createStarMaterial(115.0);
    this.dustMat.uniforms.uPixelRatio.value = this.dpr;
    this.dust = new THREE.Points(geo, this.dustMat);
    this.scene.add(this.dust);
  }

  _buildShards() {
    const count = this.preset.shardCount;
    const shardGeo = new THREE.TetrahedronGeometry(0.14, 0);
    this.shardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.94,
      roughness: 0.16,
      emissive: new THREE.Color(0x8a5e22),
      emissiveIntensity: 0.4,
      envMapIntensity: 1.6,
      transparent: true,
      opacity: 0,
    });
    this.shards = new THREE.InstancedMesh(shardGeo, this.shardMat, count);
    this.shards.visible = false;

    const palette = [0xfff0c4, 0xe8bc6b, 0xc9925c, 0xffc6d6, 0xa8e0ff];
    this.shardData = [];
    for (let i = 0; i < count; i++) {
      this.tmpColor.setHex(palette[i % palette.length]);
      this.shards.setColorAt(i, this.tmpColor);
      this.shardData.push({
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
        rz: Math.random() * Math.PI,
        vrx: (Math.random() - 0.5) * 8,
        vry: (Math.random() - 0.5) * 8,
        vrz: (Math.random() - 0.5) * 8,
        scale: 0.45 + Math.random() * 1.0,
      });
    }
    this.shards.instanceColor.needsUpdate = true;
    this.scene.add(this.shards);
  }

  _buildConfetti() {
    // Ultra-delicate metallic foil slivers drifting along the LEFT & RIGHT curtains (clean center!)
    const count = this.preset.confettiCount;
    const geo = new THREE.PlaneGeometry(0.15, 0.042);
    this.confettiMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.9,
      roughness: 0.2,
      emissive: new THREE.Color(0x3a2a10),
      emissiveIntensity: 0.24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    });
    this.confetti = new THREE.InstancedMesh(geo, this.confettiMat, count);
    this.confetti.visible = false;

    const palette = [0xfff2c9, 0xecc068, 0xf2b3c5, 0xaadfff, 0xf5f5f5];
    this.confettiData = [];
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (5.2 + Math.random() * 14.5);
      this.tmpColor.setHex(palette[i % palette.length]);
      this.confetti.setColorAt(i, this.tmpColor);
      this.confettiData.push({
        x,
        side,
        y: 3 + Math.random() * 18,
        z: (Math.random() - 0.5) * 14 - 2.5,
        vy: -(0.7 + Math.random() * 0.95),
        swayPhase: Math.random() * Math.PI * 2,
        swayFreq: 1.0 + Math.random() * 1.3,
        swayAmp: 0.45 + Math.random() * 0.95,
        rotX: Math.random() * Math.PI,
        rotY: Math.random() * Math.PI,
        rotSpeedX: (Math.random() - 0.5) * 4.2,
        rotSpeedY: (Math.random() - 0.5) * 4.2,
        scale: 0.75 + Math.random() * 0.7,
      });
    }
    this.confetti.instanceColor.needsUpdate = true;
    this.scene.add(this.confetti);
  }

  async loadTypography() {
    let font = null;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.preset.fontTimeoutMs);
      const res = await fetch(FONT_URL, { signal: controller.signal, mode: 'cors' });
      clearTimeout(timeout);
      if (res.ok) {
        const buffer = await res.arrayBuffer();
        const ttfLoader = new TTFLoader();
        font = new Font(ttfLoader.parse(buffer));
      }
    } catch (err) {
      console.warn('Display TTF font fetch timed out or failed; using fallback sculpture.', err);
    }

    if (font) {
      this._buildYearDigits(font, '2026', this.group2026, this.mat2026, this.digits2026);
      this._buildYearDigits(font, '2027', this.group2027, this.mat2027, this.digits2027);
    } else {
      this._buildFallbackYear(this.group2026, this.mat2026, this.digits2026);
      this._buildFallbackYear(this.group2027, this.mat2027, this.digits2027);
    }

    this.glyphOrigins2026 = this.digits2026.map((m) => m.position.clone());
  }

  _buildYearDigits(font, text, group, material, targetList) {
    const size = 2.68;
    const depth = 0.64;
    const letterSpacing = 0.36;
    const chars = Array.from(text);
    const meshes = [];
    const widths = [];

    for (const ch of chars) {
      const geo = new TextGeometry(ch, {
        font,
        size,
        depth,
        curveSegments: this.preset.textCurveSegments,
        bevelEnabled: true,
        bevelThickness: 0.145,
        bevelSize: 0.068,
        bevelSegments: this.preset.textBevelSegments,
      });
      geo.computeBoundingBox();
      const bb = geo.boundingBox;
      const w = bb.max.x - bb.min.x;
      const h = bb.max.y - bb.min.y;
      geo.translate(-bb.min.x - w / 2, -bb.min.y - h / 2, -depth / 2);

      const mesh = new THREE.Mesh(geo, material);
      meshes.push(mesh);
      widths.push(w);
    }

    const totalWidth = widths.reduce((a, b) => a + b, 0) + letterSpacing * (chars.length - 1);
    let cursorX = -totalWidth / 2;

    meshes.forEach((mesh, idx) => {
      const w = widths[idx];
      mesh.position.set(cursorX + w / 2, 0, 0);
      group.add(mesh);
      targetList.push(mesh);
      cursorX += w + letterSpacing;
    });
  }

  _buildFallbackYear(group, material, targetList) {
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(new THREE.TorusKnotGeometry(0.62, 0.14, 64, 12), material);
      mesh.position.set((i - 1.5) * 2.1, 0, 0);
      group.add(mesh);
      targetList.push(mesh);
    }
  }

  triggerShardExplosion() {
    this.shards.visible = true;
    this.shardMat.opacity = 1;
    this.shardsActive = true;
    this.shardsTime = 0;

    for (let i = 0; i < this.shardData.length; i++) {
      const d = this.shardData[i];
      const digitSlot = i % 4;
      d.x = (digitSlot - 1.5) * 2.15 + (Math.random() - 0.5) * 1.35;
      d.y = 4.0 + (Math.random() - 0.5) * 2.55;
      d.z = 0.25 + (Math.random() - 0.5) * 0.7;

      const angle = Math.atan2(d.y - 4.0, d.x) + (Math.random() - 0.5) * 0.85;
      const speed = 4.5 + Math.random() * 11.0;
      d.vx = Math.cos(angle) * speed + (Math.random() - 0.5) * 2.6;
      d.vy = Math.sin(angle) * speed + 2.6 + Math.random() * 4.8;
      d.vz = (Math.random() - 0.35) * 11.0;
    }
  }

  setInstantMode(mode) {
    if (mode === '2027') {
      this.fxState.celebration = 1;
      this.fxState.haloIntensity = 0.3;
      this.fxState.ringSpeed = 1.25;
      this.fxState.bloomStrength = this.preset.bloomStrength * 1.12;
      this.fxState.tension = 0;
      this.fxState.surge = 0;
      this.group2026.visible = false;
      this.group2027.visible = true;
      this.group2027.scale.setScalar(1);
      this.group2027.position.set(0, 0, 0);
      this.group2027.rotation.set(0, 0, 0);
      this.mat2027.opacity = 1;
      this.shards.visible = false;
      this.shardsActive = false;
      this.confetti.visible = true;
      this.confettiActive = 0.72;
      this.confettiMat.opacity = 0.72;
      this.fireworks.setMode('celebration');
    } else {
      this.fxState.celebration = 0;
      this.fxState.haloIntensity = 0.2;
      this.fxState.ringSpeed = 0.85;
      this.fxState.bloomStrength = this.preset.bloomStrength;
      this.fxState.tension = 0;
      this.fxState.surge = 0;
      this.group2026.visible = true;
      this.group2026.scale.setScalar(1);
      this.mat2026.opacity = 1;
      this.group2027.visible = false;
      this.mat2027.opacity = 0;
      this.shards.visible = false;
      this.shardsActive = false;
      this.confetti.visible = false;
      this.confettiActive = 0;
      this.confettiMat.opacity = 0;
      this.fireworks.setMode('ambient');
    }
  }

  setPaused(paused) {
    this.paused = paused;
  }

  startLabyrinthIntro(onReveal = null) {
    this.onReveal = onReveal;
    this.controls.enabled = false;
    this.labyrinth.start();
  }

  skipLabyrinthIntro() {
    this.labyrinth.skip(this.camera, this.controls);
    if (this.onReveal) {
      const cb = this.onReveal;
      this.onReveal = null;
      cb();
    }
  }

  launchInteractiveFirework(clientX, clientY) {
    const ndcX = (clientX / this.width) * 2 - 1;
    const ndcY = -(clientY / this.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.skyPlane, hit)) return;

    this.fireworks.launchRocket({
      targetX: Math.max(-24, Math.min(24, hit.x)),
      targetY: Math.max(8.5, Math.min(23, hit.y)),
      targetZ: -17 - Math.random() * 6,
      scale: 0.95 + Math.random() * 0.35,
    });
  }

  _bindEvents() {
    this._onResize = () => {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, this.preset.dprCap);
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(this.width, this.height);
      this.renderer.setPixelRatio(this.dpr);

      if (this.composer) {
        this.composer.setPixelRatio(this.dpr);
        this.composer.setSize(this.width, this.height);
        this.bloomPass.setSize(this.width, this.height);
        if (this.smaaPass) {
          this.smaaPass.setSize(this.width * this.dpr, this.height * this.dpr);
        }
      }

      this.starMat.uniforms.uPixelRatio.value = this.dpr;
      this.dustMat.uniforms.uPixelRatio.value = this.dpr;
      this.fireworks.setPixelRatio(this.dpr);
    };

    this._onPointerMove = (e) => {
      this.pointerTarget.x = (e.clientX / this.width) * 2 - 1;
      this.pointerTarget.y = -(e.clientY / this.height) * 2 + 1;
    };

    let downX = 0;
    let downY = 0;
    let downTime = 0;
    this._onPointerDown = (e) => {
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
    };
    this._onPointerUp = (e) => {
      if (e.target !== this.canvas) return;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const dt = performance.now() - downTime;
      if (dist < 8 && dt < 320) {
        this.launchInteractiveFirework(e.clientX, e.clientY);
      }
    };

    window.addEventListener('resize', this._onResize);
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
  }

  start() {
    this.clock.start();
    const tick = () => {
      this._rafId = requestAnimationFrame(tick);
      const rawDt = Math.min(0.05, this.clock.getDelta());
      const motionScale = this.paused ? 0 : this.reducedMotion ? 0.32 : 1;
      const dt = rawDt * motionScale;

      this.elapsed += dt;
      this._update(dt, this.elapsed);

      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    };
    tick();
  }

  _update(dt, t) {
    const fx = this.fxState;
    if (this.bloomPass) {
      this.bloomPass.strength = fx.bloomStrength;
    }

    this.skyMat.uniforms.uTime.value = t;
    this.skyMat.uniforms.uCelebration.value = fx.celebration;
    this.skyMat.uniforms.uSurge.value = fx.surge;
    this.starMat.uniforms.uTime.value = t;
    this.dustMat.uniforms.uTime.value = t;
    this.haloMat.uniforms.uTime.value = t;
    this.haloMat.uniforms.uIntensity.value = fx.haloIntensity;

    if (this.isRealReflector) {
      const seaUniforms = this.mirrorSea.material.uniforms;
      seaUniforms.uTime.value = t;
      seaUniforms.uCelebration.value = fx.celebration;
      seaUniforms.uShockRadius.value = fx.shockRadius;
      seaUniforms.uShockStrength.value = fx.shockStrength;
      seaUniforms.uRippleBoost.value = fx.rippleBoost;
    } else if (this.fastSeaMat) {
      this.fastSeaMat.uniforms.uTime.value = t;
      this.fastSeaMat.uniforms.uCelebration.value = fx.celebration;
      this.fastSeaMat.uniforms.uShockRadius.value = fx.shockRadius;
      this.fastSeaMat.uniforms.uShockStrength.value = fx.shockStrength;
      this.fastSeaMat.uniforms.uFlashIntensity.value = this.fireworks.lastFlashIntensity;
      this.fastSeaMat.uniforms.uFlashColor.value.copy(this.fireworks.lastFlashColor);
    }

    // Poised, calm monument float + subtle parallax
    this.heroGroup.position.y = 4.0 + Math.sin(t * 0.65) * 0.12;
    this.heroGroup.rotation.y = Math.sin(t * 0.22) * 0.045 + this.pointer.x * 0.055;

    // Gentle liquid watchmaker specular sweep across beveled digits (tasteful peak)
    this.sweepLightA.position.x = Math.sin(t * 0.42) * 7.8;
    this.sweepLightA.position.y = 4.9 + Math.cos(t * 0.34) * 1.1;
    this.sweepLightA.intensity = 4.8 + fx.celebration * 1.4 + fx.surge * 8.5;

    this.sweepLightB.position.x = -Math.sin(t * 0.31) * 7.2;
    this.sweepLightB.position.y = 2.8 + Math.sin(t * 0.26) * 0.8;

    if (fx.tension > 0.01 && this.group2026.visible) {
      this.digits2026.forEach((mesh, idx) => {
        const origin = this.glyphOrigins2026[idx];
        if (!origin) return;
        const j = fx.tension * 0.08;
        mesh.position.set(
          origin.x + Math.sin(t * 28 + idx * 1.9) * j,
          origin.y + Math.cos(t * 24 + idx * 2.7) * j * 0.8,
          origin.z + Math.sin(t * 20 + idx * 1.3) * j * 0.45
        );
      });
      this.mat2026.emissiveIntensity = 0.14 + fx.tension * 0.72;
    } else {
      this.mat2026.emissiveIntensity = 0.14;
      if (this.glyphOrigins2026.length === this.digits2026.length) {
        this.digits2026.forEach((mesh, idx) => mesh.position.copy(this.glyphOrigins2026[idx]));
      }
    }

    this.mat2027.emissiveIntensity = 0.15 + Math.sin(t * 1.2) * 0.03 + fx.surge * 0.45;
    this.baseHaloMat.opacity = 0.11 + fx.celebration * 0.09 + fx.surge * 0.25;

    // Serene precision watch-movement astrolabe rotation (strictly behind sculpture!)
    const rs = fx.ringSpeed;
    this.ringOuter.rotation.z += dt * 0.045 * rs;
    this.ringMid.rotation.y += dt * 0.11 * rs;
    this.ringMid.rotation.x = 0.32 + Math.sin(t * 0.2) * 0.08;
    this.crystalCore.rotation.y += dt * 0.32 * rs;
    this.crystalMat.emissiveIntensity = 0.18 + fx.celebration * 0.28 + fx.surge * 0.65;

    for (const orb of this.cometOrbs) {
      const a = t * orb.speed * rs + orb.phase;
      orb.mesh.position.set(Math.cos(a) * orb.radius, Math.sin(a) * orb.radius, 0);
    }

    // Distant flank sky lanterns
    for (let i = 0; i < this.lanternData.length; i++) {
      const l = this.lanternData[i];
      l.y += l.speed * dt;
      if (l.y > 26) l.y = 1.0 + Math.random() * 1.5;
      const sway = Math.sin(t * 0.55 + l.swayPhase) * l.swayAmp;
      this.tmpObj.position.set(l.x + sway, l.y, l.z);
      this.tmpObj.rotation.set(0, t * 0.15 + l.swayPhase, sway * 0.05);
      this.tmpObj.scale.setScalar(l.scale);
      this.tmpObj.updateMatrix();
      this.lanterns.setMatrixAt(i, this.tmpObj.matrix);
    }
    this.lanterns.instanceMatrix.needsUpdate = true;

    // Peripheral stardust motes
    const dustPos = this.dust.geometry.attributes.position.array;
    for (let i = 0; i < this.dustBase.length; i++) {
      const b = this.dustBase[i];
      const ang = b.a + t * b.speed * (1 + fx.tension * 1.8);
      const rad = b.r * (1 - fx.tension * 0.18);
      dustPos[i * 3] = Math.cos(ang) * rad;
      dustPos[i * 3 + 1] = b.y + Math.sin(t * 0.55 + i) * 0.25;
      dustPos[i * 3 + 2] = Math.sin(ang) * rad * 0.72 - 2.0;
    }
    this.dust.geometry.attributes.position.needsUpdate = true;

    // Midnight shatter shards physics
    if (this.shardsActive) {
      this.shardsTime += dt;
      const g = -11.5;
      for (let i = 0; i < this.shardData.length; i++) {
        const d = this.shardData[i];
        d.vy += g * dt;
        const drag = Math.exp(-0.55 * dt);
        d.vx *= drag;
        d.vy *= drag;
        d.vz *= drag;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;

        if (d.y < 0.08) {
          d.y = 0.08;
          d.vy *= -0.32;
          d.vx *= 0.72;
          d.vz *= 0.72;
        }
        d.rx += d.vrx * dt;
        d.ry += d.vry * dt;
        d.rz += d.vrz * dt;

        this.tmpObj.position.set(d.x, d.y, d.z);
        this.tmpObj.rotation.set(d.rx, d.ry, d.rz);
        const shrink = Math.max(0.01, 1 - Math.max(0, this.shardsTime - 2.2) / 2.2);
        this.tmpObj.scale.setScalar(d.scale * shrink);
        this.tmpObj.updateMatrix();
        this.shards.setMatrixAt(i, this.tmpObj.matrix);
      }
      this.shards.instanceMatrix.needsUpdate = true;
      this.shardMat.opacity = Math.max(0, 1 - Math.max(0, this.shardsTime - 1.8) / 2.6);
      if (this.shardsTime > 4.6) {
        this.shardsActive = false;
        this.shards.visible = false;
      }
    }

    // Peripheral champagne foil confetti slivers (center sculpture corridor stays pristine!)
    if (this.confettiActive > 0.01) {
      this.confetti.visible = true;
      for (let i = 0; i < this.confettiData.length; i++) {
        const c = this.confettiData[i];
        c.y += c.vy * dt;
        if (c.y < 0.15) {
          c.y = 17 + Math.random() * 5;
          c.x = c.side * (5.2 + Math.random() * 14.5);
          c.z = (Math.random() - 0.5) * 14 - 2.5;
        }
        const swayX = Math.sin(t * c.swayFreq + c.swayPhase) * c.swayAmp;
        const swayZ = Math.cos(t * c.swayFreq * 0.8 + c.swayPhase) * c.swayAmp * 0.4;
        c.rotX += c.rotSpeedX * dt;
        c.rotY += c.rotSpeedY * dt;

        this.tmpObj.position.set(c.x + swayX, c.y, c.z + swayZ);
        this.tmpObj.rotation.set(c.rotX, c.rotY, c.swayPhase);
        this.tmpObj.scale.setScalar(c.scale);
        this.tmpObj.updateMatrix();
        this.confetti.setMatrixAt(i, this.tmpObj.matrix);
      }
      this.confetti.instanceMatrix.needsUpdate = true;
      this.confettiMat.opacity = Math.min(0.76, this.confettiActive * 0.76);
    }

    this.pointer.lerp(this.pointerTarget, Math.min(1, dt * 3.5 + 0.02));

    // Active labyrinth fly-through takes full camera control until breakout
    if (this.labyrinth.active) {
      const state = this.labyrinth.update(dt, t, this.camera, this.controls);
      if (state.justRevealed && this.onReveal) {
        const cb = this.onReveal;
        this.onReveal = null;
        cb();
      }
      if (state.done && this.onReveal) {
        const cb = this.onReveal;
        this.onReveal = null;
        cb();
      }
    } else {
      // Subtle living camera breathing drift after reveal (yields whenever user drags!)
      if (!this.userInteracting && t - this.lastOrbitTime > 4.0 && !this.reducedMotion) {
        const base = this.camera.position;
        base.x += (Math.sin(t * 0.22) * 0.012);
        base.y += (Math.cos(t * 0.18) * 0.006);
      }
      this.controls.update();
    }

    this.fireworks.update(dt, t);
  }

  dispose() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.labyrinth.dispose();
    this.fireworks.dispose();
    if (this.isRealReflector && this.mirrorSea.dispose) {
      this.mirrorSea.dispose();
    }
    if (this.composer) {
      this.composer.dispose();
    }
    this.controls.dispose();
    this.renderer.dispose();
  }
}
