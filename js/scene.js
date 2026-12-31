// Three.js Master 3D Scene for the New Year 2026 -> 2027 Experience.
// Layered cleanly: renderer + post-processing (Bloom + OutputPass), custom
// night-gala PMREM studio env, aurora sky dome, true real-time liquid-mirror
// Reflector sea, sculpted beveled Cinzel 2026/2027 typography, celestial
// horological astrolabe, 1,400-shard shatter system, sky lanterns, foil
// confetti, golden energy ribbons, shockwave torus, and GPU fireworks.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import {
  createSkyShaderMaterial,
  createMirrorWaterShader,
  createStarMaterial,
  createHaloShaderMaterial,
} from './shaders.js';
import { FireworksEngine } from './fireworks.js';

const FONT_URL = 'https://cdn.jsdelivr.net/fontsource/fonts/cinzel@6.0.1/latin-900-normal.ttf';
const SHARD_COUNT = 1400;
const CONFETTI_COUNT = 650;
const LANTERN_COUNT = 52;
const DUST_COUNT = 900;

export class NewYearScene {
  constructor(canvas, audio) {
    this.canvas = canvas;
    this.audio = audio;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio, 2);

    this.paused = false;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.elapsed = 0;
    this.ringSpeedMultiplier = 1;
    this.celebration = 0; // 0 = 2026 farewell, 1 = 2027 celebration
    this.countdownTension = 0; // 0..1 during final 10 seconds
    this.confettiActive = 0; // 0..1 visibility/intensity
    this.shardsActive = false;
    this.shardsTime = 0;
    this.pointer = new THREE.Vector2(0, 0);
    this.pointerTarget = new THREE.Vector2(0, 0);
    this.cameraBaseOffset = new THREE.Vector3(0, 0, 0);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Scene & Camera (framed with generous headroom above astrolabe & below bottom HUD)
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, this.width / this.height, 0.15, 420);
    this.camera.position.set(0, 4.35, 23.8);

    // OrbitControls (clamped gracefully above mirror water)
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.target.set(0, 4.25, 0);
    this.controls.minDistance = 10.5;
    this.controls.maxDistance = 36;
    this.controls.minPolarAngle = Math.PI * 0.22;
    this.controls.maxPolarAngle = Math.PI * 0.492;
    this.controls.update();

    // Post-processing: high threshold so ONLY hot sparks/fireworks/jewels bloom — razor-sharp gold digits!
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(this.width, this.height);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      0.34, // strength
      0.36, // radius
      0.92  // threshold
    );
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    // Shared animation proxies driven by GSAP
    this.fxState = {
      bloomStrength: 0.34,
      celebration: 0,
      surge: 0,
      ringSpeed: 1,
      haloIntensity: 0.22,
      shockRadius: 0,
      shockStrength: 0,
      rippleBoost: 0,
      tension: 0,
    };

    // Reusable helpers (initialized before builders that populate InstancedMeshes)
    this.raycaster = new THREE.Raycaster();
    this.skyPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 16);
    this.tmpObj = new THREE.Object3D();
    this.tmpVec = new THREE.Vector3();
    this.tmpColor = new THREE.Color();
    this.clock = new THREE.Clock();

    // Environment & Lights
    this._setupEnvironment();
    this._setupLights();

    // Procedural brushed-metal surface textures
    this.brushedMaps = this._createBrushedMetalTextures();

    // Materials shared across hero elements
    this._createMaterials();

    // Scene Layers
    this._buildSkyAndStars();
    this._buildMirrorSea();
    this._buildHaloAndShockwave();
    this._buildAstrolabe();
    this._buildRibbons();
    this._buildSkyLanterns();
    this._buildStardust();
    this._buildShards();
    this._buildConfetti();

    // Hero year groups (populated once TTF font resolves)
    this.heroGroup = new THREE.Group();
    this.heroGroup.position.set(0, 4.15, 0);
    this.scene.add(this.heroGroup);

    this.group2026 = new THREE.Group();
    this.group2027 = new THREE.Group();
    this.heroGroup.add(this.group2026);
    this.heroGroup.add(this.group2027);
    this.digits2026 = [];
    this.digits2027 = [];
    this.glyphOrigins2026 = [];

    // Fireworks engine
    this.fireworks = new FireworksEngine(this.scene, this.audio);

    // Pointer listeners for parallax & click-to-launch fireworks
    this._bindEvents();
  }

  _setupEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();

    // Sculpted night-gala studio reflection scene so gold & titanium bevels gleam richly.
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x050814);

    const panels = [
      { pos: [0, 14, 10], rot: [Math.PI * 0.35, 0, 0], size: [26, 8], color: 0xffe4b3, power: 2.3 },
      { pos: [16, 4, 6], rot: [0, -Math.PI * 0.45, 0], size: [12, 18], color: 0xffc873, power: 2.1 },
      { pos: [-16, 5, 4], rot: [0, Math.PI * 0.45, 0], size: [12, 18], color: 0x6ec0ff, power: 1.9 },
      { pos: [0, 2, -16], rot: [0, 0, 0], size: [34, 12], color: 0xe68fb0, power: 1.5 },
      { pos: [0, -10, 0], rot: [-Math.PI / 2, 0, 0], size: [40, 40], color: 0x0e1428, power: 0.8 },
    ];

    for (const p of panels) {
      const geo = new THREE.PlaneGeometry(p.size[0], p.size[1]);
      const col = new THREE.Color(p.color).multiplyScalar(p.power);
      const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...p.pos);
      mesh.rotation.set(...p.rot);
      envScene.add(mesh);
    }

    this.envRT = pmrem.fromScene(envScene, 0.045);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight(0x8bb6ff, 0x2b1d14, 0.72);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xffe9c2, 1.95);
    this.keyLight.position.set(11, 14, 16);
    this.scene.add(this.keyLight);

    this.rimCool = new THREE.DirectionalLight(0x7fd4ff, 1.1);
    this.rimCool.position.set(-14, 9, -10);
    this.scene.add(this.rimCool);

    this.rimWarm = new THREE.DirectionalLight(0xffb8a0, 0.9);
    this.rimWarm.position.set(12, 4, -14);
    this.scene.add(this.rimWarm);

    this.corePoint = new THREE.PointLight(0xffcf73, 6.5, 28, 1.7);
    this.corePoint.position.set(0, 4.4, 5.2);
    this.scene.add(this.corePoint);

    this.backPoint = new THREE.PointLight(0x88ccff, 5.5, 26, 1.6);
    this.backPoint.position.set(0, 4.4, -4.2);
    this.scene.add(this.backPoint);
  }

  _createBrushedMetalTextures() {
    const w = 512;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);

    // Fine horizontal brushed grain streaks
    for (let y = 0; y < h; y++) {
      const shade = 108 + Math.floor(Math.random() * 44);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 650; i++) {
      const y = Math.random() * h;
      const x = Math.random() * w;
      const len = 40 + Math.random() * 180;
      const alpha = 0.04 + Math.random() * 0.09;
      ctx.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
      ctx.fillRect(x, y, len, 1);
    }

    const bump = new THREE.CanvasTexture(canvas);
    bump.wrapS = THREE.RepeatWrapping;
    bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.set(0.32, 0.32);

    return { bump };
  }

  _createMaterials() {
    // 2026: Smoked antique bronze-gold (high-contrast sculpted silhouette)
    this.mat2026 = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xc28f5e),
      metalness: 0.94,
      roughness: 0.28,
      bumpMap: this.brushedMaps.bump,
      bumpScale: 0.018,
      emissive: new THREE.Color(0x3a200e),
      emissiveIntensity: 0.16,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.15,
      transparent: true,
      opacity: 1,
    });

    // 2027: Rich molten royal champagne gold (gleaming bevels, zero blow-out!)
    this.mat2027 = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xe6b458),
      metalness: 0.96,
      roughness: 0.21,
      bumpMap: this.brushedMaps.bump,
      bumpScale: 0.014,
      emissive: new THREE.Color(0x6c4310),
      emissiveIntensity: 0.18,
      clearcoat: 0.72,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.32,
      transparent: true,
      opacity: 1,
    });

    // Inner gleaming trim for rings (restraint keeps focus on sculpture)
    this.matTrimGold = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xdcb466),
      metalness: 0.95,
      roughness: 0.22,
      emissive: new THREE.Color(0x422a0c),
      emissiveIntensity: 0.16,
      envMapIntensity: 1.15,
    });

    this.matTrimTitanium = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x9fb8db),
      metalness: 0.92,
      roughness: 0.26,
      emissive: new THREE.Color(0x13243b),
      emissiveIntensity: 0.16,
      envMapIntensity: 1.05,
    });
  }

  _buildSkyAndStars() {
    this.skyMat = createSkyShaderMaterial();
    const skyGeo = new THREE.SphereGeometry(200, 48, 32);
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(this.skyDome);

    // Multi-spectral twinkling 3D starfield
    const count = 2600;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const starHues = [
      new THREE.Color(0xfff8e6),
      new THREE.Color(0xffe3b8),
      new THREE.Color(0xd2e8ff),
      new THREE.Color(0xffd7e5),
      new THREE.Color(0xffffff),
    ];

    for (let i = 0; i < count; i++) {
      const r = 75 + Math.random() * 105;
      const theta = Math.random() * Math.PI * 2;
      const yBias = Math.pow(Math.random(), 0.72);
      const phi = Math.acos(0.03 + yBias * 0.97); // keep above horizon

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      sizes[i] = 0.75 + Math.pow(Math.random(), 3.2) * 3.4;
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

    this.starMat = createStarMaterial();
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.stars);
  }

  _buildMirrorSea() {
    const seaGeo = new THREE.PlaneGeometry(280, 280);
    const shader = createMirrorWaterShader();

    this.mirrorSea = new Reflector(seaGeo, {
      clipBias: 0.004,
      textureWidth: Math.min(1024, Math.floor(this.width * this.dpr * 0.65)),
      textureHeight: Math.min(1024, Math.floor(this.height * this.dpr * 0.65)),
      color: 0x3b425c,
      multisample: 0,
      shader,
    });
    this.mirrorSea.rotation.x = -Math.PI / 2;
    this.mirrorSea.position.y = 0;
    this.scene.add(this.mirrorSea);
  }

  _buildHaloAndShockwave() {
    // Volumetric celestial corona behind the numerals
    this.haloMat = createHaloShaderMaterial();
    const haloGeo = new THREE.PlaneGeometry(17.5, 17.5);
    this.haloMesh = new THREE.Mesh(haloGeo, this.haloMat);
    this.haloMesh.position.set(0, 4.15, -1.6);
    this.scene.add(this.haloMesh);

    // Expanding midnight supernova shockwave torus
    this.shockwaveMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffe099).multiplyScalar(2.2),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const swGeo = new THREE.TorusGeometry(1, 0.048, 16, 128);
    this.shockwave = new THREE.Mesh(swGeo, this.shockwaveMat);
    this.shockwave.position.set(0, 4.15, 0);
    this.scene.add(this.shockwave);

    // Secondary horizontal shockwave ring gliding across the sea surface
    this.shockwaveSeaMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffb866).multiplyScalar(2.0),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const swSeaGeo = new THREE.TorusGeometry(1, 0.036, 12, 128);
    this.shockwaveSea = new THREE.Mesh(swSeaGeo, this.shockwaveSeaMat);
    this.shockwaveSea.rotation.x = Math.PI / 2;
    this.shockwaveSea.position.y = 0.14;
    this.scene.add(this.shockwaveSea);
  }

  _buildAstrolabe() {
    this.astrolabe = new THREE.Group();
    this.astrolabe.position.set(0, 4.15, -1.65);
    this.astrolabe.scale.setScalar(0.86);
    this.scene.add(this.astrolabe);

    // Outer equatorial brushed-gold ring
    this.ringOuter = new THREE.Group();
    const outerMesh = new THREE.Mesh(new THREE.TorusGeometry(6.35, 0.068, 16, 128), this.matTrimGold);
    this.ringOuter.add(outerMesh);

    // 60 precision instanced horological dial tick marks
    const tickGeo = new THREE.BoxGeometry(0.038, 0.24, 0.08);
    const ticks = new THREE.InstancedMesh(tickGeo, this.matTrimGold, 60);
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const isMajor = i % 5 === 0;
      const r = isMajor ? 6.08 : 6.18;
      this.tmpObj.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      this.tmpObj.rotation.set(0, 0, a - Math.PI / 2);
      this.tmpObj.scale.set(isMajor ? 1.5 : 0.85, isMajor ? 1.45 : 0.72, 1);
      this.tmpObj.updateMatrix();
      ticks.setMatrixAt(i, this.tmpObj.matrix);
    }
    ticks.instanceMatrix.needsUpdate = true;
    this.ringOuter.add(ticks);

    // 12 glowing jewel bezel nodes
    const jewelGeo = new THREE.OctahedronGeometry(0.11, 0);
    const jewelMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xfff0c4).multiplyScalar(1.9),
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const jewel = new THREE.Mesh(jewelGeo, jewelMat);
      jewel.position.set(Math.cos(a) * 6.35, Math.sin(a) * 6.35, 0);
      jewel.rotation.set(0, 0, a);
      this.ringOuter.add(jewel);
    }
    this.ringOuter.rotation.set(0.28, -0.22, 0);
    this.astrolabe.add(this.ringOuter);

    // Second tilted meridian titanium ring
    this.ringMid = new THREE.Group();
    const midMesh = new THREE.Mesh(new THREE.TorusGeometry(5.55, 0.042, 12, 120), this.matTrimTitanium);
    this.ringMid.add(midMesh);
    this.ringMid.rotation.set(Math.PI * 0.36, 0.42, 0.25);
    this.astrolabe.add(this.ringMid);

    // Third delicate diagonal gold ring
    this.ringInner = new THREE.Group();
    const innerMesh = new THREE.Mesh(new THREE.TorusGeometry(4.92, 0.024, 12, 110), this.matTrimGold);
    this.ringInner.add(innerMesh);
    this.ringInner.rotation.set(-0.45, 0.2, 0.65);
    this.astrolabe.add(this.ringInner);

    // Orbiting luminous comet orbs on the outer & mid rings
    this.cometOrbs = [];
    const orbGeo = new THREE.SphereGeometry(0.11, 16, 16);
    const orbSpecs = [
      { radius: 6.35, speed: 0.55, phase: 0, tilt: [0.28, -0.22], color: 0xfff3cb },
      { radius: 6.35, speed: 0.55, phase: Math.PI, tilt: [0.28, -0.22], color: 0x92ddff },
      { radius: 5.55, speed: -0.78, phase: 1.2, tilt: [Math.PI * 0.36, 0.42], color: 0xffb3cb },
      { radius: 4.92, speed: 1.05, phase: 2.5, tilt: [-0.45, 0.2], color: 0xffe49e },
    ];
    for (const s of orbSpecs) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(s.color).multiplyScalar(2.4),
      });
      const mesh = new THREE.Mesh(orbGeo, mat);
      const pivot = new THREE.Group();
      pivot.rotation.set(s.tilt[0], s.tilt[1], 0);
      pivot.add(mesh);
      this.astrolabe.add(pivot);
      this.cometOrbs.push({ mesh, pivot, ...s });
    }

    // Subtle floating sculpted iridescent diamond prism behind the sculpture center
    const crystalGeo = new THREE.OctahedronGeometry(1.18, 0);
    this.crystalMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xcff0ff),
      metalness: 0.38,
      roughness: 0.06,
      transparent: true,
      opacity: 0.56,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      iridescence: 1.0,
      iridescenceIOR: 1.45,
      emissive: new THREE.Color(0x6b4b22),
      emissiveIntensity: 0.32,
      envMapIntensity: 2.2,
      side: THREE.DoubleSide,
    });
    this.crystalCore = new THREE.Mesh(crystalGeo, this.crystalMat);
    this.crystalCore.position.set(0, 0, -1.85);
    this.crystalCore.scale.set(0.95, 1.38, 0.95);
    this.astrolabe.add(this.crystalCore);

    // Sculpted obsidian-and-gold low ceremonial pedestal ring hovering just above the sea
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.05, 16, 96), this.matTrimGold);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.set(0, 0.28, 0);
    this.scene.add(baseRing);

    this.baseHaloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffd785).multiplyScalar(1.35),
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const baseGlow = new THREE.Mesh(new THREE.RingGeometry(4.15, 4.75, 96), this.baseHaloMat);
    baseGlow.rotation.x = -Math.PI / 2;
    baseGlow.position.set(0, 0.08, 0);
    this.scene.add(baseGlow);
  }

  _buildRibbons() {
    this.ribbonsGroup = new THREE.Group();
    this.ribbonsGroup.position.set(0, 4.15, -1.2);
    this.scene.add(this.ribbonsGroup);

    const ribbonConfigs = [
      { radius: 7.4, amp: 0.95, lobes: 3, tube: 0.013, color: 0xf0be66, tiltX: 0.18, tiltZ: 0.08 },
      { radius: 8.1, amp: 1.25, lobes: 4, tube: 0.011, color: 0x6ac8ff, tiltX: -0.22, tiltZ: -0.14 },
      { radius: 6.9, amp: 0.72, lobes: 5, tube: 0.010, color: 0xf58ab0, tiltX: 0.32, tiltZ: -0.18 },
    ];

    this.ribbons = [];
    for (const cfg of ribbonConfigs) {
      const pts = [];
      const steps = 96;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const r = cfg.radius + Math.sin(a * cfg.lobes) * 0.42;
        const y = Math.cos(a * (cfg.lobes - 1)) * cfg.amp;
        pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * 0.55));
      }
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const geo = new THREE.TubeGeometry(curve, 128, cfg.tube, 6, true);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(cfg.color).multiplyScalar(0.85),
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.set(cfg.tiltX, 0, cfg.tiltZ);
      this.ribbonsGroup.add(mesh);
      this.ribbons.push({ mesh, mat, baseOpacity: 0.48 });
    }
  }

  _buildSkyLanterns() {
    const geo = new THREE.CylinderGeometry(0.18, 0.13, 0.38, 10, 1, false);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffb562).multiplyScalar(1.65),
      transparent: true,
      opacity: 0.9,
    });
    this.lanterns = new THREE.InstancedMesh(geo, mat, LANTERN_COUNT);
    this.lanternData = [];

    for (let i = 0; i < LANTERN_COUNT; i++) {
      const angle = Math.PI * 0.1 + Math.random() * Math.PI * 0.8;
      const dist = 24 + Math.random() * 44;
      this.lanternData.push({
        x: Math.cos(angle) * dist * (Math.random() < 0.5 ? 1 : -1) * 0.9,
        y: 1.5 + Math.random() * 28,
        z: -16 - Math.sin(angle) * dist * 0.85,
        speed: 0.28 + Math.random() * 0.45,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 0.4 + Math.random() * 0.7,
        scale: 0.65 + Math.random() * 1.15,
      });
    }
    this.scene.add(this.lanterns);
  }

  _buildStardust() {
    const positions = new Float32Array(DUST_COUNT * 3);
    const sizes = new Float32Array(DUST_COUNT);
    const phases = new Float32Array(DUST_COUNT);
    const colors = new Float32Array(DUST_COUNT * 3);

    this.dustBase = [];
    const hues = [new THREE.Color(0xffe6ad), new THREE.Color(0xffc9da), new THREE.Color(0xa6e1ff)];

    for (let i = 0; i < DUST_COUNT; i++) {
      const r = 3.2 + Math.random() * 15;
      const a = Math.random() * Math.PI * 2;
      const y = 0.4 + Math.random() * 11;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r * 0.85;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      sizes[i] = 0.65 + Math.random() * 1.35;
      phases[i] = Math.random() * 10;

      const c = hues[i % hues.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      this.dustBase.push({ r, a, y, speed: 0.04 + Math.random() * 0.12 });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    this.dustMat = createStarMaterial();
    this.dust = new THREE.Points(geo, this.dustMat);
    this.scene.add(this.dust);
  }

  _buildShards() {
    // 1,400 faceted champagne-gold & bronze shards that explode out of "2026" at midnight
    const shardGeo = new THREE.TetrahedronGeometry(0.16, 0);
    this.shardMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.96,
      roughness: 0.14,
      emissive: new THREE.Color(0x9b6b28),
      emissiveIntensity: 0.55,
      envMapIntensity: 1.9,
      transparent: true,
      opacity: 0,
    });
    this.shards = new THREE.InstancedMesh(shardGeo, this.shardMat, SHARD_COUNT);
    this.shards.visible = false;

    const palette = [0xfff0c4, 0xe8bc6b, 0xc9925c, 0xffc6d6, 0xa8e0ff];
    this.shardData = [];
    for (let i = 0; i < SHARD_COUNT; i++) {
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
        vrx: (Math.random() - 0.5) * 9,
        vry: (Math.random() - 0.5) * 9,
        vrz: (Math.random() - 0.5) * 9,
        scale: 0.45 + Math.random() * 1.15,
      });
    }
    this.shards.instanceColor.needsUpdate = true;
    this.scene.add(this.shards);
  }

  _buildConfetti() {
    const geo = new THREE.PlaneGeometry(0.19, 0.085);
    this.confettiMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.88,
      roughness: 0.22,
      emissive: new THREE.Color(0x3a2a12),
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    });
    this.confetti = new THREE.InstancedMesh(geo, this.confettiMat, CONFETTI_COUNT);
    this.confetti.visible = false;

    const palette = [0xfff2c9, 0xf2c162, 0xffa6bd, 0x87dbff, 0xd8b3ff, 0xffffff];
    this.confettiData = [];
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      this.tmpColor.setHex(palette[i % palette.length]);
      this.confetti.setColorAt(i, this.tmpColor);
      this.confettiData.push({
        x: (Math.random() - 0.5) * 28,
        y: 4 + Math.random() * 18,
        z: (Math.random() - 0.5) * 16 - 2,
        vy: -(0.85 + Math.random() * 1.15),
        swayPhase: Math.random() * Math.PI * 2,
        swayFreq: 1.2 + Math.random() * 1.6,
        swayAmp: 0.6 + Math.random() * 1.4,
        rotX: Math.random() * Math.PI,
        rotY: Math.random() * Math.PI,
        rotSpeedX: (Math.random() - 0.5) * 4.5,
        rotSpeedY: (Math.random() - 0.5) * 4.5,
        scale: 0.7 + Math.random() * 0.9,
      });
    }
    this.confetti.instanceColor.needsUpdate = true;
    this.scene.add(this.confetti);
  }

  async loadTypography() {
    let font = null;
    try {
      const loader = new TTFLoader();
      const json = await loader.loadAsync(FONT_URL);
      font = new Font(json);
    } catch (err) {
      console.warn('Display TTF font failed to load; using geometric fallback sculpture.', err);
    }

    if (font) {
      this._buildYearDigits(font, '2026', this.group2026, this.mat2026, this.digits2026);
      this._buildYearDigits(font, '2027', this.group2027, this.mat2027, this.digits2027);
    } else {
      this._buildFallbackYear(this.group2026, this.mat2026, this.digits2026);
      this._buildFallbackYear(this.group2027, this.mat2027, this.digits2027);
    }

    // Store initial positions for final-countdown tremor
    this.glyphOrigins2026 = this.digits2026.map((m) => m.position.clone());
  }

  _buildYearDigits(font, text, group, material, targetList) {
    const size = 2.65;
    const depth = 0.62;
    const letterSpacing = 0.34;
    const chars = Array.from(text);
    const meshes = [];
    const widths = [];

    for (const ch of chars) {
      const geo = new TextGeometry(ch, {
        font,
        size,
        depth,
        curveSegments: 16,
        bevelEnabled: true,
        bevelThickness: 0.14,
        bevelSize: 0.068,
        bevelSegments: 8,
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
    // Sleek sculptural monument bars if offline/blocked from font CDN
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(new THREE.TorusKnotGeometry(0.65, 0.16, 96, 16), material);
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

    // Scatter shards evenly across the 2026 silhouette volume
    for (let i = 0; i < SHARD_COUNT; i++) {
      const d = this.shardData[i];
      const digitSlot = i % 4;
      const baseX = (digitSlot - 1.5) * 2.15 + (Math.random() - 0.5) * 1.4;
      const baseY = 4.15 + (Math.random() - 0.5) * 2.65;
      const baseZ = (Math.random() - 0.5) * 0.8;

      d.x = baseX;
      d.y = baseY;
      d.z = baseZ;

      const angle = Math.atan2(baseY - 4.15, baseX) + (Math.random() - 0.5) * 0.9;
      const speed = 4.5 + Math.random() * 11.5;
      d.vx = Math.cos(angle) * speed + (Math.random() - 0.5) * 3;
      d.vy = Math.sin(angle) * speed + 2.8 + Math.random() * 5.2;
      d.vz = (Math.random() - 0.35) * 12.5;
    }
  }

  setInstantMode(mode) {
    if (mode === '2027') {
      this.fxState.celebration = 1;
      this.fxState.haloIntensity = 0.36;
      this.fxState.ringSpeed = 1.35;
      this.fxState.bloomStrength = 0.42;
      this.fxState.tension = 0;
      this.fxState.surge = 0;
      this.group2026.visible = false;
      this.group2027.visible = true;
      this.group2027.scale.setScalar(1);
      this.group2027.position.y = 0;
      this.mat2027.opacity = 1;
      this.shards.visible = false;
      this.shardsActive = false;
      this.confetti.visible = true;
      this.confettiActive = 0.78;
      this.confettiMat.opacity = 0.78;
      this.fireworks.setMode('celebration');
    } else {
      this.fxState.celebration = 0;
      this.fxState.haloIntensity = 0.22;
      this.fxState.ringSpeed = 0.9;
      this.fxState.bloomStrength = 0.32;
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

  launchInteractiveFirework(clientX, clientY) {
    const ndcX = (clientX / this.width) * 2 - 1;
    const ndcY = -(clientY / this.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hit = new THREE.Vector3();
    const ok = this.raycaster.ray.intersectPlane(this.skyPlane, hit);
    if (!ok) return;

    const clampedX = Math.max(-24, Math.min(24, hit.x));
    const clampedY = Math.max(6.5, Math.min(22, hit.y));
    this.fireworks.launchRocket({
      targetX: clampedX,
      targetY: clampedY,
      targetZ: -13 - Math.random() * 6,
      scale: 0.95 + Math.random() * 0.4,
    });
  }

  _bindEvents() {
    this._onResize = () => {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio, 2);
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(this.width, this.height);
      this.renderer.setPixelRatio(this.dpr);
      this.composer.setSize(this.width, this.height);
      this.composer.setPixelRatio(this.dpr);
      this.bloomPass.setSize(this.width, this.height);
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
      this.composer.render();
    };
    tick();
  }

  _update(dt, t) {
    // Sync animated shader uniforms from GSAP fxState
    const fx = this.fxState;
    this.bloomPass.strength = fx.bloomStrength;
    this.skyMat.uniforms.uTime.value = t;
    this.skyMat.uniforms.uCelebration.value = fx.celebration;
    this.skyMat.uniforms.uSurge.value = fx.surge;
    this.starMat.uniforms.uTime.value = t;
    this.dustMat.uniforms.uTime.value = t;
    this.haloMat.uniforms.uTime.value = t;
    this.haloMat.uniforms.uIntensity.value = fx.haloIntensity;

    const seaUniforms = this.mirrorSea.material.uniforms;
    seaUniforms.uTime.value = t;
    seaUniforms.uCelebration.value = fx.celebration;
    seaUniforms.uShockRadius.value = fx.shockRadius;
    seaUniforms.uShockStrength.value = fx.shockStrength;
    seaUniforms.uRippleBoost.value = fx.rippleBoost;

    // Gentle floating hero sculpture + subtle final-10s tremor
    this.heroGroup.position.y = 4.15 + Math.sin(t * 0.72) * 0.16;
    this.heroGroup.rotation.y = Math.sin(t * 0.28) * 0.06 + this.pointer.x * 0.065;

    if (fx.tension > 0.01 && this.group2026.visible) {
      this.digits2026.forEach((mesh, idx) => {
        const origin = this.glyphOrigins2026[idx];
        if (!origin) return;
        const j = fx.tension * 0.085;
        mesh.position.set(
          origin.x + Math.sin(t * 28 + idx * 1.9) * j,
          origin.y + Math.cos(t * 24 + idx * 2.7) * j * 0.8,
          origin.z + Math.sin(t * 20 + idx * 1.3) * j * 0.5
        );
      });
      this.mat2026.emissiveIntensity = 0.16 + fx.tension * 0.85;
    } else {
      this.mat2026.emissiveIntensity = 0.16;
      if (this.glyphOrigins2026.length === this.digits2026.length) {
        this.digits2026.forEach((mesh, idx) => {
          mesh.position.copy(this.glyphOrigins2026[idx]);
        });
      }
    }

    // Subtle gleaming light pulse on 2027 numerals (zero hotspot blowout)
    this.mat2027.emissiveIntensity = 0.18 + Math.sin(t * 1.45) * 0.04 + fx.surge * 0.45;
    this.corePoint.position.x = Math.sin(t * 0.65) * 5.2;
    this.corePoint.position.y = 4.6 + Math.cos(t * 0.5) * 1.1;
    this.corePoint.intensity = 6.2 + fx.celebration * 2.4 + fx.surge * 10;

    // Celestial astrolabe counter-rotation
    const rs = fx.ringSpeed;
    this.ringOuter.rotation.z += dt * 0.085 * rs;
    this.ringMid.rotation.y += dt * 0.16 * rs;
    this.ringMid.rotation.x = Math.PI * 0.36 + Math.sin(t * 0.25) * 0.14;
    this.ringInner.rotation.z -= dt * 0.22 * rs;
    this.ringInner.rotation.y -= dt * 0.11 * rs;
    this.crystalCore.rotation.y += dt * 0.42 * rs;
    this.crystalCore.rotation.x = Math.sin(t * 0.5) * 0.22;
    this.crystalMat.emissiveIntensity = 0.28 + fx.celebration * 0.4 + fx.surge * 1.1;
    this.baseHaloMat.opacity = 0.16 + fx.celebration * 0.14 + fx.surge * 0.32;

    for (const orb of this.cometOrbs) {
      const a = t * orb.speed * rs + orb.phase;
      orb.mesh.position.set(Math.cos(a) * orb.radius, Math.sin(a) * orb.radius, 0);
    }

    // Orbiting energy ribbons (subtle luxury framing)
    this.ribbons.forEach((r, idx) => {
      r.mesh.rotation.y += dt * (0.14 + idx * 0.05) * (idx % 2 === 0 ? 1 : -1) * rs;
      r.mesh.rotation.z += dt * 0.03 * (idx % 2 === 0 ? 1 : -1);
      r.mat.opacity = 0.14 + fx.celebration * 0.12 + fx.tension * 0.18 + fx.surge * 0.25;
    });

    // Slowly ascending warm sky lanterns
    for (let i = 0; i < LANTERN_COUNT; i++) {
      const l = this.lanternData[i];
      l.y += l.speed * dt;
      if (l.y > 30) {
        l.y = 0.8 + Math.random() * 2;
      }
      const sway = Math.sin(t * 0.65 + l.swayPhase) * l.swayAmp;
      this.tmpObj.position.set(l.x + sway, l.y, l.z);
      this.tmpObj.rotation.set(0, t * 0.2 + l.swayPhase, sway * 0.06);
      this.tmpObj.scale.setScalar(l.scale);
      this.tmpObj.updateMatrix();
      this.lanterns.setMatrixAt(i, this.tmpObj.matrix);
    }
    this.lanterns.instanceMatrix.needsUpdate = true;

    // Drifting ambient stardust
    const dustPos = this.dust.geometry.attributes.position.array;
    for (let i = 0; i < DUST_COUNT; i++) {
      const b = this.dustBase[i];
      const ang = b.a + t * b.speed * (1 + fx.tension * 2.2);
      const rad = b.r * (1 - fx.tension * 0.28);
      dustPos[i * 3] = Math.cos(ang) * rad;
      dustPos[i * 3 + 1] = b.y + Math.sin(t * 0.6 + i) * 0.32;
      dustPos[i * 3 + 2] = Math.sin(ang) * rad * 0.85;
    }
    this.dust.geometry.attributes.position.needsUpdate = true;

    // Exploding 2026 metallic shards physics
    if (this.shardsActive) {
      this.shardsTime += dt;
      const g = -11.5;
      for (let i = 0; i < SHARD_COUNT; i++) {
        const d = this.shardData[i];
        d.vy += g * dt;
        const drag = Math.exp(-0.55 * dt);
        d.vx *= drag;
        d.vy *= drag;
        d.vz *= drag;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;

        // Bounce off mirror sea
        if (d.y < 0.08) {
          d.y = 0.08;
          d.vy *= -0.34;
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

    // Cascading 3D foil confetti in 2027 mode
    if (this.confettiActive > 0.01) {
      this.confetti.visible = true;
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const c = this.confettiData[i];
        c.y += c.vy * dt;
        if (c.y < 0.15) {
          c.y = 17 + Math.random() * 5;
          c.x = (Math.random() - 0.5) * 28;
          c.z = (Math.random() - 0.5) * 16 - 2;
        }
        const swayX = Math.sin(t * c.swayFreq + c.swayPhase) * c.swayAmp;
        const swayZ = Math.cos(t * c.swayFreq * 0.8 + c.swayPhase) * c.swayAmp * 0.5;
        c.rotX += c.rotSpeedX * dt;
        c.rotY += c.rotSpeedY * dt;

        this.tmpObj.position.set(c.x + swayX, c.y, c.z + swayZ);
        this.tmpObj.rotation.set(c.rotX, c.rotY, c.swayPhase);
        this.tmpObj.scale.setScalar(c.scale);
        this.tmpObj.updateMatrix();
        this.confetti.setMatrixAt(i, this.tmpObj.matrix);
      }
      this.confetti.instanceMatrix.needsUpdate = true;
      this.confettiMat.opacity = Math.min(0.78, this.confettiActive * 0.78);
    }

    // Subtle smoothed pointer parallax
    this.pointer.lerp(this.pointerTarget, Math.min(1, dt * 3.5 + 0.02));
    this.controls.update();

    // Update GPU fireworks
    this.fireworks.update(dt, t);
  }

  dispose() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.fireworks.dispose();
    this.mirrorSea.dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
