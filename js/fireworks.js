// Pooled GPU-friendly 3D Fireworks Symphony with silky velocity-aligned streak trails.
// Framed specifically in the upper sky flanks & high crown so the sculpted 2026/2027
// monument always stays crisp, calm, and completely unobstructed.

import * as THREE from 'three';
import {
  createFireworkParticleMaterial,
  createFireworkTrailMaterial,
} from './shaders.js';

const GRAVITY = -6.2;

const PALETTES = [
  // Liquid Champagne & Ivory
  [new THREE.Color(0xfff5d8), new THREE.Color(0xf2be5c), new THREE.Color(0xb87e28)],
  // Rose Quartz & Pearl
  [new THREE.Color(0xfff0f5), new THREE.Color(0xff9bb5), new THREE.Color(0xc9527a)],
  // Sapphire Ice & Platinum
  [new THREE.Color(0xeaf9ff), new THREE.Color(0x70d0ff), new THREE.Color(0x3a70f0)],
  // Imperial Gold & Amethyst
  [new THREE.Color(0xffeab8), new THREE.Color(0xd292ff), new THREE.Color(0x7250e8)],
  // Emerald Mist & Champagne
  [new THREE.Color(0xf0fff8), new THREE.Color(0x72e8c8), new THREE.Color(0xecc87c)],
];

const SHELL_TYPES = ['chrysanthemum', 'willow', 'palm', 'ring', 'crossette'];

export class FireworksEngine {
  constructor(scene, audio, preset) {
    this.scene = scene;
    this.audio = audio;
    this.preset = preset;
    this.maxParticles = preset.maxParticles;
    this.maxTrailSegments = preset.maxTrailSegments;
    this.scaleFactor = preset.fireworkScale;

    // Pooled particle arrays (zero per-frame allocations)
    const N = this.maxParticles;
    this.positions = new Float32Array(N * 3);
    this.colors = new Float32Array(N * 3);
    this.sizes = new Float32Array(N);
    this.alphas = new Float32Array(N);

    this.vx = new Float32Array(N);
    this.vy = new Float32Array(N);
    this.vz = new Float32Array(N);
    this.life = new Float32Array(N);
    this.maxLife = new Float32Array(N);
    this.drag = new Float32Array(N);
    this.gravScale = new Float32Array(N);
    this.baseSize = new Float32Array(N);
    this.twinkle = new Float32Array(N);
    this.trailLen = new Float32Array(N);
    this.r0 = new Float32Array(N);
    this.g0 = new Float32Array(N);
    this.b0 = new Float32Array(N);
    this.isCrossette = new Uint8Array(N);

    this.cursor = 0;
    this.rockets = [];

    // Pinpoint luminous spark heads
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 14, -18), 140);

    this.material = createFireworkParticleMaterial();
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);

    // Silky velocity-aligned spark streak trails (LineSegments)
    const T = this.maxTrailSegments;
    this.trailPos = new Float32Array(T * 2 * 3);
    this.trailCol = new Float32Array(T * 2 * 3);
    this.trailAlpha = new Float32Array(T * 2);

    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPos, 3));
    this.trailGeo.setAttribute('aColor', new THREE.BufferAttribute(this.trailCol, 3));
    this.trailGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.trailAlpha, 1));
    this.trailGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 14, -18), 140);

    this.trailMat = createFireworkTrailMaterial(preset.name === 'low' ? 2.2 : 1.55);
    this.trails = new THREE.LineSegments(this.trailGeo, this.trailMat);
    this.trails.frustumCulled = false;
    this.scene.add(this.trails);

    // Flash point lights that cast warm burst colors onto the gold monument & water
    this.flashLights = [];
    this.lastFlashColor = new THREE.Color(0xffd080);
    this.lastFlashIntensity = 0;

    for (let i = 0; i < preset.flashLights; i++) {
      const light = new THREE.PointLight(0xffd790, 0, 68, 1.5);
      light.position.set(0, 16, -14);
      this.scene.add(light);
      this.flashLights.push({ light, life: 0 });
    }
    this.flashIdx = 0;

    this.autoTimer = 0.6;
    this.intensityMode = 'ambient';
    this.tmpColor = new THREE.Color();
  }

  setMode(mode) {
    this.intensityMode = mode;
    if (mode === 'celebration') {
      this.autoTimer = 0.35;
    } else if (mode === 'ambient') {
      this.autoTimer = 2.8;
    }
  }

  setPixelRatio(dpr) {
    this.material.uniforms.uPixelRatio.value = dpr;
  }

  /** Pick clean sky coordinates strictly on the LEFT & RIGHT flanks — never behind header text or year digits! */
  _pickFlankTarget() {
    const side = Math.random() < 0.5 ? -1 : 1;
    return {
      x: side * (11.5 + Math.random() * 13.5),
      y: 9.8 + Math.random() * 7.2,
      z: -16 - Math.random() * 14,
    };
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
    trailLen = 0.085,
    isCrossette = 0
  ) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.maxParticles;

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
    this.trailLen[i] = trailLen;
    this.isCrossette[i] = isCrossette;
  }

  launchRocket({
    targetX = null,
    targetY = null,
    targetZ = null,
    shellType = SHELL_TYPES[Math.floor(Math.random() * SHELL_TYPES.length)],
    palette = PALETTES[Math.floor(Math.random() * PALETTES.length)],
    scale = 0.95 + Math.random() * 0.35,
    silent = false,
  } = {}) {
    const spot = this._pickFlankTarget();
    const tx = targetX ?? spot.x;
    const ty = targetY ?? spot.y;
    const tz = targetZ ?? spot.z;

    const startX = tx * 0.92 + (Math.random() - 0.5) * 3;
    const startY = 0.25;
    const startZ = tz + (Math.random() - 0.5) * 2;

    const flightTime = 0.85 + Math.random() * 0.38;
    const vx = (tx - startX) / flightTime;
    const vz = (tz - startZ) / flightTime;
    const vy = (ty - startY - 0.5 * GRAVITY * flightTime * flightTime) / flightTime;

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
      scale: scale * this.scaleFactor,
      trailAccum: 0,
    });

    if (!silent && this.audio) {
      const pan = Math.max(-1, Math.min(1, tx / 22));
      this.audio.playLaunch(pan);
    }
  }

  launchSalvo(count = 4) {
    const effective = this.preset.name === 'low' ? Math.max(2, Math.round(count * 0.6)) : count;
    for (let i = 0; i < effective; i++) {
      const delay = i * 200 + Math.random() * 90;
      const side = i % 2 === 0 ? -1 : 1;
      const tier = Math.floor(i / 2);
      const x = side * (11.5 + tier * 5.2 + Math.random() * 2.5);
      const y = 10.2 + tier * 2.8 + Math.random() * 2.5;
      setTimeout(() => {
        this.launchRocket({
          targetX: x,
          targetY: y,
          targetZ: -16 - Math.random() * 10,
          palette: PALETTES[i % PALETTES.length],
          scale: 0.98 + Math.random() * 0.24,
          shellType: SHELL_TYPES[i % SHELL_TYPES.length],
        });
      }, delay);
    }
  }

  explodeAt(x, y, z, shellType = 'chrysanthemum', palette = null, scale = 1.0) {
    const pal = palette || PALETTES[Math.floor(Math.random() * PALETTES.length)];
    this._detonate(x, y, z, shellType, pal, scale * this.scaleFactor);
  }

  _detonate(x, y, z, shellType, palette, scale) {
    const [cCore, cMid, cOuter] = palette;

    // Brief warm burst light
    if (this.flashLights.length > 0) {
      const fl = this.flashLights[this.flashIdx % this.flashLights.length];
      this.flashIdx++;
      fl.light.color.copy(cMid);
      fl.light.position.set(x, y, z);
      fl.light.intensity = 15 * scale;
      fl.life = 0.65;
    }
    this.lastFlashColor.copy(cMid);
    this.lastFlashIntensity = Math.min(1.5, scale);

    if (this.audio) {
      const pan = Math.max(-1, Math.min(1, x / 22));
      this.audio.playBurst(Math.min(1.2, 0.72 * scale), pan);
    }

    const density = this.preset.name === 'low' ? 0.55 : this.preset.name === 'medium' ? 0.78 : 1.0;

    if (shellType === 'chrysanthemum') {
      const count = Math.floor(170 * scale * density);
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = (7.4 + Math.random() * 2.2) * scale;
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
          1.75 + Math.random() * 0.75,
          0.62 + Math.random() * 0.28,
          1.85,
          0.52,
          0.3,
          0.115,
          0
        );
      }
      // Subtle golden core pistil
      const pistil = Math.floor(40 * density);
      for (let i = 0; i < pistil; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = (2.8 + Math.random() * 1.4) * scale;
        this._spawnParticle(
          x,
          y,
          z,
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed,
          Math.sin(phi) * Math.sin(theta) * speed,
          cCore,
          1.15 + Math.random() * 0.4,
          0.52,
          2.1,
          0.36,
          0.5,
          0.08,
          0
        );
      }
    } else if (shellType === 'willow') {
      // Iconic long weeping champagne-gold trails
      const count = Math.floor(135 * scale * density);
      const gold = new THREE.Color(0xffe099);
      const amber = new THREE.Color(0xcf872c);
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = (4.6 + Math.random() * 3.4) * scale;
        const col = Math.random() < 0.52 ? gold : amber;
        this._spawnParticle(
          x,
          y,
          z,
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed + 1.0,
          Math.sin(phi) * Math.sin(theta) * speed,
          col,
          2.9 + Math.random() * 1.0,
          0.58 + Math.random() * 0.25,
          1.35,
          0.72,
          0.65,
          0.22,
          0
        );
      }
    } else if (shellType === 'palm') {
      const fronds = this.preset.name === 'low' ? 8 : 12;
      for (let f = 0; f < fronds; f++) {
        const theta = (f / fronds) * Math.PI * 2 + Math.random() * 0.16;
        const elev = 0.24 + Math.random() * 0.88;
        const baseSpeed = (8.0 + Math.random() * 1.8) * scale;
        const vx = Math.cos(theta) * Math.cos(elev) * baseSpeed;
        const vy = Math.sin(elev) * baseSpeed + 1.6;
        const vz = Math.sin(theta) * Math.cos(elev) * baseSpeed;
        const steps = this.preset.name === 'low' ? 8 : 12;
        for (let k = 0; k < steps; k++) {
          const frac = 0.58 + (k / steps) * 0.48;
          this._spawnParticle(
            x,
            y,
            z,
            vx * frac + (Math.random() - 0.5) * 0.25,
            vy * frac + (Math.random() - 0.5) * 0.25,
            vz * frac + (Math.random() - 0.5) * 0.25,
            k > steps * 0.65 ? cCore : cMid,
            1.65 + (k / steps) * 0.75,
            0.55 + (k / steps) * 0.28,
            1.55,
            0.66,
            0.35,
            0.145,
            0
          );
        }
      }
    } else if (shellType === 'ring') {
      // Razor-clean tilted Saturn halo ring
      const tiltX = (Math.random() - 0.5) * 0.75;
      const tiltZ = (Math.random() - 0.5) * 0.75;
      const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, 0, tiltZ));
      const v = new THREE.Vector3();
      const ringCount = Math.floor(110 * scale * density);
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2;
        const sp = (8.6 + (Math.random() - 0.5) * 0.45) * scale;
        v.set(Math.cos(a) * sp, (Math.random() - 0.5) * 0.22, Math.sin(a) * sp).applyQuaternion(quat);
        this._spawnParticle(
          x,
          y,
          z,
          v.x,
          v.y,
          v.z,
          i % 2 === 0 ? cMid : cCore,
          1.95 + Math.random() * 0.35,
          0.66,
          1.75,
          0.32,
          0.35,
          0.13,
          0
        );
      }
      const coreCount = Math.floor(42 * density);
      for (let i = 0; i < coreCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const sp = (3.2 + Math.random() * 1.1) * scale;
        this._spawnParticle(
          x,
          y,
          z,
          Math.sin(phi) * Math.cos(theta) * sp,
          Math.cos(phi) * sp,
          Math.sin(phi) * Math.sin(theta) * sp,
          cOuter,
          1.45 + Math.random() * 0.3,
          0.56,
          1.95,
          0.35,
          0.45,
          0.085,
          0
        );
      }
    } else {
      // Crossette: elegant splitting stars
      const count = Math.floor(18 * density);
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const sp = (7.4 + Math.random() * 1.9) * scale;
        this._spawnParticle(
          x,
          y,
          z,
          Math.sin(phi) * Math.cos(theta) * sp,
          Math.cos(phi) * sp,
          Math.sin(phi) * Math.sin(theta) * sp,
          cCore,
          0.76 + Math.random() * 0.16,
          0.85,
          1.55,
          0.4,
          0.1,
          0.135,
          1
        );
      }
    }
  }

  _spawnSecondaryBurst(x, y, z, color) {
    const count = this.preset.name === 'low' ? 10 : 16;
    for (let k = 0; k < count; k++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const sp = 3.0 + Math.random() * 1.9;
      this._spawnParticle(
        x,
        y,
        z,
        Math.sin(phi) * Math.cos(theta) * sp,
        Math.cos(phi) * sp,
        Math.sin(phi) * Math.sin(theta) * sp,
        color,
        0.9 + Math.random() * 0.38,
        0.5,
        2.0,
        0.55,
        0.65,
        0.095,
        0
      );
    }
  }

  update(dt, elapsed) {
    // Graceful, uncrowded launch rhythm
    this.autoTimer -= dt;
    if (this.autoTimer <= 0) {
      if (this.intensityMode === 'celebration') {
        const maxBurst = this.preset.autoBurstsPerWave;
        const burst = maxBurst > 1 && Math.random() < 0.42 ? maxBurst : 1;
        for (let b = 0; b < burst; b++) {
          this.launchRocket({
            scale: 0.92 + Math.random() * 0.34,
          });
        }
        this.autoTimer = this.preset.name === 'low' ? 1.8 + Math.random() * 1.1 : 1.05 + Math.random() * 0.95;
      } else if (this.intensityMode === 'ambient') {
        this.launchRocket({
          scale: 0.65 + Math.random() * 0.22,
          palette: PALETTES[Math.random() < 0.65 ? 0 : 2],
          silent: true,
        });
        this.autoTimer = 3.8 + Math.random() * 2.8;
      } else {
        this.autoTimer = 0.6;
      }
    }

    // Update ascending rockets & leave delicate golden ascent streaks
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.age += dt;
      r.vy += GRAVITY * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;

      r.trailAccum += dt;
      while (r.trailAccum >= 0.024) {
        r.trailAccum -= 0.024;
        this.tmpColor.setHex(0xffd289);
        this._spawnParticle(
          r.x + (Math.random() - 0.5) * 0.08,
          r.y,
          r.z + (Math.random() - 0.5) * 0.08,
          (Math.random() - 0.5) * 0.25,
          -0.65,
          (Math.random() - 0.5) * 0.25,
          this.tmpColor,
          0.28 + Math.random() * 0.14,
          0.32,
          2.6,
          0.12,
          0.2,
          0.06,
          0
        );
      }

      if (r.age >= r.flightTime || r.y <= 0.15) {
        this._detonate(r.x, Math.max(8, r.y), r.z, r.shellType, r.palette, r.scale);
        this.rockets.splice(i, 1);
      }
    }

    // Update particles AND build velocity-aligned trail segments in one single pass
    const pos = this.positions;
    const col = this.colors;
    const sizes = this.sizes;
    const alphas = this.alphas;
    const tPos = this.trailPos;
    const tCol = this.trailCol;
    const tAlpha = this.trailAlpha;
    let trailIdx = 0;

    for (let i = 0; i < this.maxParticles; i++) {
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
      const vx = this.vx[i] * damping;
      const vy = this.vy[i] * damping + GRAVITY * this.gravScale[i] * dt;
      const vz = this.vz[i] * damping;
      this.vx[i] = vx;
      this.vy[i] = vy;
      this.vz[i] = vz;

      const px = pos[i3] + vx * dt;
      let py = pos[i3 + 1] + vy * dt;
      const pz = pos[i3 + 2] + vz * dt;

      if (py < 0.1) {
        py = 0.1;
        this.vy[i] *= -0.18;
        this.vx[i] *= 0.6;
        this.vz[i] *= 0.6;
      }

      pos[i3] = px;
      pos[i3 + 1] = py;
      pos[i3 + 2] = pz;

      const progress = 1 - l / this.maxLife[i];
      const fade = Math.pow(Math.max(0, 1 - progress), 1.48);
      const flick = this.twinkle[i] > 0 && progress > 0.38
        ? 0.62 + 0.38 * Math.sin(elapsed * 10 + i * 2.17)
        : 1.0;

      const cool = progress * progress * 0.36;
      const cr = this.r0[i] * (1 - cool * 0.15) + cool * 0.24;
      const cg = this.g0[i] * (1 - cool * 0.36);
      const cb = this.b0[i] * (1 - cool * 0.65);

      col[i3] = cr;
      col[i3 + 1] = cg;
      col[i3 + 2] = cb;

      const alpha = fade * flick;
      alphas[i] = alpha;
      sizes[i] = this.baseSize[i] * (1.0 - progress * 0.45);

      // Emit velocity-aligned streak segment (head bright -> tail transparent)
      if (trailIdx < this.maxTrailSegments) {
        const len = this.trailLen[i];
        const v2 = trailIdx * 2;
        const v6 = v2 * 3;

        tPos[v6] = px;
        tPos[v6 + 1] = py;
        tPos[v6 + 2] = pz;
        tPos[v6 + 3] = px - vx * len;
        tPos[v6 + 4] = py - vy * len;
        tPos[v6 + 5] = pz - vz * len;

        tCol[v6] = cr;
        tCol[v6 + 1] = cg;
        tCol[v6 + 2] = cb;
        tCol[v6 + 3] = cr * 0.85;
        tCol[v6 + 4] = cg * 0.65;
        tCol[v6 + 5] = cb * 0.45;

        tAlpha[v2] = Math.min(1, alpha * (this.preset.name === 'low' ? 1.0 : 0.9));
        tAlpha[v2 + 1] = 0.0;
        trailIdx++;
      }
    }

    this.trailGeo.setDrawRange(0, trailIdx * 2);

    // Decay lights smoothly
    for (const fl of this.flashLights) {
      if (fl.life > 0) {
        fl.life = Math.max(0, fl.life - dt);
        fl.light.intensity *= Math.exp(-dt * 4.5);
      } else {
        fl.light.intensity = 0;
      }
    }
    this.lastFlashIntensity *= Math.exp(-dt * 3.8);

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aColor.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
    this.geometry.attributes.aAlpha.needsUpdate = true;
    this.trailGeo.attributes.position.needsUpdate = true;
    this.trailGeo.attributes.aColor.needsUpdate = true;
    this.trailGeo.attributes.aAlpha.needsUpdate = true;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.trailGeo.dispose();
    this.trailMat.dispose();
    this.scene.remove(this.points);
    this.scene.remove(this.trails);
    for (const fl of this.flashLights) {
      this.scene.remove(fl.light);
    }
  }
}
