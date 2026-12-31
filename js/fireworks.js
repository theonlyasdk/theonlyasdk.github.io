// Pooled GPU-friendly 3D Fireworks Symphony.
// Features 5 realistic shell architectures: chrysanthemum, willow, palm, ring (Saturn),
// and crossette (secondary mini-bursts), plus curving rocket ascent trails and real-time
// sky interaction. Zero per-frame heap allocations for particles.

import * as THREE from 'three';
import { createFireworkParticleMaterial } from './shaders.js';

const MAX_PARTICLES = 18000;
const GRAVITY = -6.8;

const PALETTES = [
  // Champagne Gold & Ivory
  [new THREE.Color(0xfff5d6), new THREE.Color(0xf4c56a), new THREE.Color(0xc98a2f)],
  // Rose Quartz & Pearl
  [new THREE.Color(0xfff0f5), new THREE.Color(0xff9bb5), new THREE.Color(0xd95f86)],
  // Glacial Cyan & Electric Sapphire
  [new THREE.Color(0xe6f8ff), new THREE.Color(0x6cd3ff), new THREE.Color(0x3b7bff)],
  // Imperial Gold & Violet Aurora
  [new THREE.Color(0xffe8b0), new THREE.Color(0xd694ff), new THREE.Color(0x7c5cff)],
  // Mint Champagne & Silver
  [new THREE.Color(0xf2fff8), new THREE.Color(0x7df5d4), new THREE.Color(0xf5d48e)],
  // Sunset Copper & Crimson Silk
  [new THREE.Color(0xffe5b8), new THREE.Color(0xff8a5b), new THREE.Color(0xe64a6c)],
];

const SHELL_TYPES = ['chrysanthemum', 'willow', 'palm', 'ring', 'crossette'];

export class FireworksEngine {
  constructor(scene, audio) {
    this.scene = scene;
    this.audio = audio;

    // Typed-array particle pool
    this.positions = new Float32Array(MAX_PARTICLES * 3);
    this.colors = new Float32Array(MAX_PARTICLES * 3);
    this.sizes = new Float32Array(MAX_PARTICLES);
    this.alphas = new Float32Array(MAX_PARTICLES);

    this.vx = new Float32Array(MAX_PARTICLES);
    this.vy = new Float32Array(MAX_PARTICLES);
    this.vz = new Float32Array(MAX_PARTICLES);
    this.life = new Float32Array(MAX_PARTICLES);
    this.maxLife = new Float32Array(MAX_PARTICLES);
    this.drag = new Float32Array(MAX_PARTICLES);
    this.gravScale = new Float32Array(MAX_PARTICLES);
    this.baseSize = new Float32Array(MAX_PARTICLES);
    this.twinkle = new Float32Array(MAX_PARTICLES);
    this.r0 = new Float32Array(MAX_PARTICLES);
    this.g0 = new Float32Array(MAX_PARTICLES);
    this.b0 = new Float32Array(MAX_PARTICLES);
    this.isTrail = new Uint8Array(MAX_PARTICLES);
    this.isCrossette = new Uint8Array(MAX_PARTICLES);

    this.cursor = 0;
    this.rockets = [];

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 12, -16), 140);

    this.material = createFireworkParticleMaterial();
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);

    // Subtle flash lights that illuminate the metallic sculpture and mirror sea on bursts!
    this.flashLights = [];
    for (let i = 0; i < 3; i++) {
      const light = new THREE.PointLight(0xffd790, 0, 58, 1.5);
      light.position.set(0, 16, -12);
      this.scene.add(light);
      this.flashLights.push({ light, life: 0 });
    }
    this.flashIdx = 0;

    this.autoTimer = 0;
    this.intensityMode = 'ambient'; // 'ambient' | 'finale' | 'celebration'
    this.tmpColor = new THREE.Color();
  }

  setMode(mode) {
    this.intensityMode = mode;
    if (mode === 'celebration') {
      this.autoTimer = 0.2;
    } else if (mode === 'ambient') {
      this.autoTimer = 2.6;
    }
  }

  setPixelRatio(dpr) {
    this.material.uniforms.uPixelRatio.value = dpr;
  }

  _spawnParticle(
    x,
    y,
    z,
    vx,
    vy,
    vz,
    color,
    life,
    size,
    drag,
    gravScale,
    twinkle = 0,
    isTrail = 0,
    isCrossette = 0
  ) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;

    const i3 = i * 3;
    this.positions[i3] = x;
    this.positions[i3 + 1] = y;
    this.positions[i3 + 2] = z;

    this.r0[i] = color.r;
    this.g0[i] = color.g;
    this.b0[i] = color.b;
    this.colors[i3] = color.r;
    this.colors[i3 + 1] = color.g;
    this.colors[i3 + 2] = color.b;

    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.drag[i] = drag;
    this.gravScale[i] = gravScale;
    this.baseSize[i] = size;
    this.sizes[i] = size;
    this.alphas[i] = 1;
    this.twinkle[i] = twinkle;
    this.isTrail[i] = isTrail;
    this.isCrossette[i] = isCrossette;
  }

  launchRocket({
    targetX = (Math.random() - 0.5) * 34,
    targetY = 10.5 + Math.random() * 11,
    targetZ = -14 - Math.random() * 16,
    shellType = SHELL_TYPES[Math.floor(Math.random() * SHELL_TYPES.length)],
    palette = PALETTES[Math.floor(Math.random() * PALETTES.length)],
    scale = 0.9 + Math.random() * 0.4,
    silent = false,
  } = {}) {
    const startX = targetX + (Math.random() - 0.5) * 5;
    const startY = 0.2;
    const startZ = targetZ + (Math.random() - 0.5) * 3;

    const flightTime = 0.85 + Math.random() * 0.45;
    const vx = (targetX - startX) / flightTime;
    const vz = (targetZ - startZ) / flightTime;
    const vy = (targetY - startY - 0.5 * GRAVITY * flightTime * flightTime) / flightTime;

    this.rockets.push({
      x: startX,
      y: startY,
      z: startZ,
      vx,
      vy,
      vz,
      age: 0,
      flightTime,
      shellType,
      palette,
      scale,
      trailAccum: 0,
    });

    if (!silent && this.audio) {
      const pan = Math.max(-1, Math.min(1, targetX / 22));
      this.audio.playLaunch(pan);
    }
  }

  launchSalvo(count = 5) {
    const spread = Math.min(40, 18 + count * 3.5);
    for (let i = 0; i < count; i++) {
      const delay = i * 165 + Math.random() * 80;
      const norm = count > 1 ? i / (count - 1) - 0.5 : 0;
      setTimeout(() => {
        this.launchRocket({
          targetX: norm * spread + (Math.random() - 0.5) * 5,
          targetY: 11 + Math.random() * 9 + (1 - Math.abs(norm * 2)) * 3.5,
          targetZ: -12 - Math.random() * 14,
          palette: PALETTES[i % PALETTES.length],
          scale: 1.0 + Math.random() * 0.35,
          shellType: SHELL_TYPES[(i + Math.floor(Math.random() * 3)) % SHELL_TYPES.length],
        });
      }, delay);
    }
  }

  /** Direct burst at a specific 3D point (e.g., midnight shockwave sparkle or tap burst). */
  explodeAt(x, y, z, shellType = 'chrysanthemum', palette = null, scale = 1.0) {
    const pal = palette || PALETTES[Math.floor(Math.random() * PALETTES.length)];
    this._detonate(x, y, z, shellType, pal, scale);
  }

  _detonate(x, y, z, shellType, palette, scale) {
    const [cCore, cMid, cOuter] = palette;

    // Illuminate sculpture & water with a brief warm colored flash
    const fl = this.flashLights[this.flashIdx % this.flashLights.length];
    this.flashIdx++;
    fl.light.color.copy(cMid);
    fl.light.position.set(x, y, z);
    fl.light.intensity = 18 * scale;
    fl.life = 0.65;

    if (this.audio) {
      const pan = Math.max(-1, Math.min(1, x / 22));
      this.audio.playBurst(Math.min(1.25, 0.72 * scale), pan);
    }

    if (shellType === 'chrysanthemum') {
      const count = Math.floor(240 * scale);
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = (7.2 + Math.random() * 2.8) * scale;
        const dx = Math.sin(phi) * Math.cos(theta);
        const dy = Math.cos(phi);
        const dz = Math.sin(phi) * Math.sin(theta);
        const col = i % 3 === 0 ? cCore : i % 3 === 1 ? cMid : cOuter;
        this._spawnParticle(
          x,
          y,
          z,
          dx * speed,
          dy * speed,
          dz * speed,
          col,
          1.7 + Math.random() * 0.9,
          0.92 + Math.random() * 0.55,
          1.95,
          0.56,
          0.35,
          0,
          0
        );
      }
      // Dense golden inner pistil
      for (let i = 0; i < 65; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = (2.8 + Math.random() * 1.8) * scale;
        this._spawnParticle(
          x,
          y,
          z,
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed,
          Math.sin(phi) * Math.sin(theta) * speed,
          cCore,
          1.25 + Math.random() * 0.5,
          0.75,
          2.2,
          0.4,
          0.6,
          0,
          0
        );
      }
    } else if (shellType === 'willow') {
      const count = Math.floor(200 * scale);
      const gold = new THREE.Color(0xffe29e);
      const amber = new THREE.Color(0xd99238);
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = (4.8 + Math.random() * 3.8) * scale;
        const col = Math.random() < 0.5 ? gold : amber;
        this._spawnParticle(
          x,
          y,
          z,
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed + 1.2,
          Math.sin(phi) * Math.sin(theta) * speed,
          col,
          2.8 + Math.random() * 1.15,
          0.95 + Math.random() * 0.4,
          1.45,
          0.72,
          0.75,
          0,
          0
        );
      }
    } else if (shellType === 'palm') {
      const fronds = 14;
      for (let f = 0; f < fronds; f++) {
        const theta = (f / fronds) * Math.PI * 2 + Math.random() * 0.2;
        const elev = 0.2 + Math.random() * 0.95;
        const baseSpeed = (7.8 + Math.random() * 2.2) * scale;
        const vx = Math.cos(theta) * Math.cos(elev) * baseSpeed;
        const vy = Math.sin(elev) * baseSpeed + 1.8;
        const vz = Math.sin(theta) * Math.cos(elev) * baseSpeed;
        for (let k = 0; k < 18; k++) {
          const frac = 0.55 + (k / 18) * 0.52;
          this._spawnParticle(
            x,
            y,
            z,
            vx * frac + (Math.random() - 0.5) * 0.35,
            vy * frac + (Math.random() - 0.5) * 0.35,
            vz * frac + (Math.random() - 0.5) * 0.35,
            k > 11 ? cCore : cMid,
            1.65 + (k / 18) * 0.85,
            0.78 + (k / 18) * 0.55,
            1.6,
            0.66,
            0.4,
            0,
            0
          );
        }
      }
    } else if (shellType === 'ring') {
      // Tilted Saturn-style halo burst with glowing core sphere
      const tiltX = (Math.random() - 0.5) * 0.9;
      const tiltZ = (Math.random() - 0.5) * 0.9;
      const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, 0, tiltZ));
      const v = new THREE.Vector3();
      const ringCount = Math.floor(150 * scale);
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2;
        const sp = (8.8 + (Math.random() - 0.5) * 0.7) * scale;
        v.set(Math.cos(a) * sp, (Math.random() - 0.5) * 0.35, Math.sin(a) * sp).applyQuaternion(quat);
        this._spawnParticle(
          x,
          y,
          z,
          v.x,
          v.y,
          v.z,
          i % 2 === 0 ? cMid : cCore,
          2.0 + Math.random() * 0.45,
          1.05,
          1.8,
          0.35,
          0.45,
          0,
          0
        );
      }
      // Inner jewel core
      for (let i = 0; i < 80; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const sp = (3.4 + Math.random() * 1.4) * scale;
        this._spawnParticle(
          x,
          y,
          z,
          Math.sin(phi) * Math.cos(theta) * sp,
          Math.cos(phi) * sp,
          Math.sin(phi) * Math.sin(theta) * sp,
          cOuter,
          1.5 + Math.random() * 0.4,
          0.9,
          2.0,
          0.4,
          0.55,
          0,
          0
        );
      }
    } else {
      // Crossette: fast glowing stars that split into mini secondary bursts
      const count = 22;
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const sp = (7.4 + Math.random() * 2.2) * scale;
        this._spawnParticle(
          x,
          y,
          z,
          Math.sin(phi) * Math.cos(theta) * sp,
          Math.cos(phi) * sp,
          Math.sin(phi) * Math.sin(theta) * sp,
          cCore,
          0.78 + Math.random() * 0.18,
          1.45,
          1.6,
          0.42,
          0.1,
          0,
          1
        );
      }
    }
  }

  _spawnSecondaryBurst(x, y, z, color) {
    for (let k = 0; k < 22; k++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const sp = 3.2 + Math.random() * 2.2;
      this._spawnParticle(
        x,
        y,
        z,
        Math.sin(phi) * Math.cos(theta) * sp,
        Math.cos(phi) * sp,
        Math.sin(phi) * Math.sin(theta) * sp,
        color,
        0.95 + Math.random() * 0.45,
        0.78,
        2.1,
        0.6,
        0.8,
        0,
        0
      );
    }
  }

  update(dt, elapsed) {
    // Auto-launch cadence depends on phase
    this.autoTimer -= dt;
    if (this.autoTimer <= 0) {
      if (this.intensityMode === 'celebration') {
        const burst = Math.random() < 0.34 ? 3 : Math.random() < 0.7 ? 2 : 1;
        for (let b = 0; b < burst; b++) {
          this.launchRocket({
            targetX: (Math.random() - 0.5) * 42,
            targetY: 10.5 + Math.random() * 11.5,
            targetZ: -11 - Math.random() * 16,
            scale: 1.05 + Math.random() * 0.5,
          });
        }
        this.autoTimer = 0.6 + Math.random() * 0.8;
      } else if (this.intensityMode === 'ambient') {
        // Distant tasteful farewell bursts behind 2026
        this.launchRocket({
          targetX: (Math.random() - 0.5) * 36,
          targetY: 11 + Math.random() * 9,
          targetZ: -20 - Math.random() * 14,
          scale: 0.68 + Math.random() * 0.25,
          palette: PALETTES[Math.random() < 0.6 ? 0 : 2],
          silent: true,
        });
        this.autoTimer = 3.2 + Math.random() * 2.8;
      } else {
        this.autoTimer = 0.5;
      }
    }

    // Update ascending rockets & leave glowing amber spark trails
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.age += dt;
      r.vy += GRAVITY * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;

      r.trailAccum += dt;
      while (r.trailAccum >= 0.016) {
        r.trailAccum -= 0.016;
        this.tmpColor.setHex(0xffd289);
        this._spawnParticle(
          r.x + (Math.random() - 0.5) * 0.14,
          r.y,
          r.z + (Math.random() - 0.5) * 0.14,
          (Math.random() - 0.5) * 0.45,
          -0.8 + (Math.random() - 0.5) * 0.4,
          (Math.random() - 0.5) * 0.45,
          this.tmpColor,
          0.32 + Math.random() * 0.18,
          0.52,
          2.6,
          0.15,
          0.3,
          1,
          0
        );
      }

      if (r.age >= r.flightTime || r.y <= 0.1) {
        this._detonate(r.x, Math.max(4, r.y), r.z, r.shellType, r.palette, r.scale);
        this.rockets.splice(i, 1);
      }
    }

    // Update all pooled particles
    const pos = this.positions;
    const col = this.colors;
    const sizes = this.sizes;
    const alphas = this.alphas;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      let l = this.life[i];
      if (l <= 0) {
        if (alphas[i] !== 0) {
          alphas[i] = 0;
          sizes[i] = 0;
        }
        continue;
      }

      l -= dt;
      this.life[i] = l;
      const i3 = i * 3;

      if (l <= 0) {
        if (this.isCrossette[i]) {
          this.isCrossette[i] = 0;
          this.tmpColor.setRGB(this.r0[i], this.g0[i], this.b0[i]);
          this._spawnSecondaryBurst(pos[i3], pos[i3 + 1], pos[i3 + 2], this.tmpColor);
        }
        alphas[i] = 0;
        sizes[i] = 0;
        continue;
      }

      const damping = Math.exp(-this.drag[i] * dt);
      this.vx[i] *= damping;
      this.vy[i] = this.vy[i] * damping + GRAVITY * this.gravScale[i] * dt;
      this.vz[i] *= damping;

      pos[i3] += this.vx[i] * dt;
      pos[i3 + 1] += this.vy[i] * dt;
      pos[i3 + 2] += this.vz[i] * dt;

      // Soft mirror-sea bounce for weeping willow embers
      if (pos[i3 + 1] < 0.08) {
        pos[i3 + 1] = 0.08;
        this.vy[i] *= -0.22;
        this.vx[i] *= 0.65;
        this.vz[i] *= 0.65;
      }

      const progress = 1 - l / this.maxLife[i];
      const fade = Math.pow(Math.max(0, 1 - progress), 1.45);
      const flick = this.twinkle[i] > 0 && progress > 0.35
        ? 0.65 + 0.35 * Math.sin(elapsed * 11 + i * 2.17)
        : 1.0;

      // Slight thermal cooling shift toward warm amber late in life
      const cool = progress * progress * 0.4;
      col[i3] = this.r0[i] * (1 - cool * 0.15) + cool * 0.25;
      col[i3 + 1] = this.g0[i] * (1 - cool * 0.38);
      col[i3 + 2] = this.b0[i] * (1 - cool * 0.68);

      alphas[i] = fade * flick;
      sizes[i] = this.baseSize[i] * (1.0 - progress * 0.42);

      // Subtle trailing ember drop for large primary sparks
      if (!this.isTrail[i] && Math.random() < 0.045 && progress < 0.72) {
        this.tmpColor.setRGB(this.r0[i] * 0.9, this.g0[i] * 0.76, this.b0[i] * 0.55);
        this._spawnParticle(
          pos[i3],
          pos[i3 + 1],
          pos[i3 + 2],
          0,
          -0.25,
          0,
          this.tmpColor,
          0.22,
          this.baseSize[i] * 0.45,
          2.2,
          0.18,
          0,
          1,
          0
        );
      }
    }

    // Decay burst lights smoothly
    for (const fl of this.flashLights) {
      if (fl.life > 0) {
        fl.life = Math.max(0, fl.life - dt);
        fl.light.intensity *= Math.exp(-dt * 4.5);
      } else {
        fl.light.intensity = 0;
      }
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aColor.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
    this.geometry.attributes.aAlpha.needsUpdate = true;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.scene.remove(this.points);
    for (const fl of this.flashLights) {
      this.scene.remove(fl.light);
    }
  }
}
