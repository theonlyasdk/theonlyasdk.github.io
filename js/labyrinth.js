// Sculptural Obsidian & Champagne-Gold Architectural Labyrinth Intro.
// Camera flies along an S-curve CatmullRomCurve3 spline through colonnade gates,
// staggered maze baffle walls, glowing gold portals, and a counter-rotating
// tourbillon tunnel before bursting out cleanly at (0, 4.9, 27.8) for the grand
// 2026 / 2027 monument reveal. Hides completely once finished so 360° orbiting
// stays completely unobstructed.

import * as THREE from 'three';

export class LabyrinthIntro {
  constructor(scene, preset) {
    this.scene = scene;
    this.preset = preset;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.scene.add(this.group);

    this.active = false;
    this.progress = 0;
    this.duration = preset.name === 'low' ? 5.8 : 7.8;

    this.wallMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x050812),
      metalness: 0.48,
      roughness: 0.24,
      envMapIntensity: 0.65,
      transparent: true,
      opacity: 1,
    });

    this.goldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xe6be73),
      metalness: 0.94,
      roughness: 0.2,
      emissive: new THREE.Color(0x52340f),
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 1,
    });

    this.glowStripMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffe09c).multiplyScalar(preset.name === 'low' ? 1.45 : 1.7),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.coolStripMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x7ccfff).multiplyScalar(preset.name === 'low' ? 1.2 : 1.35),
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Camera flight spline ending precisely at the resting vantage point (0, 4.9, 27.8)
    this.path = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.0, 3.9, 92.0),  // Grand outer entry gate
        new THREE.Vector3(0.0, 3.7, 79.5),  // Colonnade runway
        new THREE.Vector3(-6.2, 3.5, 70.0), // Bank LEFT around Baffle #1
        new THREE.Vector3(-6.4, 3.6, 61.0), // Through Left Gold Portal Arch
        new THREE.Vector3(0.0, 4.3, 52.5),  // Diagonal center crossover under lintel
        new THREE.Vector3(6.4, 3.5, 45.5),  // Bank RIGHT around Baffle #2
        new THREE.Vector3(6.2, 3.7, 38.2),  // Through Right Gold Portal Arch
        new THREE.Vector3(0.0, 4.7, 32.8),  // Enter Tourbillon Tunnel
        new THREE.Vector3(0.0, 4.9, 27.8),  // Grand Breakout -> Reveal!
      ],
      false,
      'catmullrom',
      0.45
    );

    this.lookAheadPos = new THREE.Vector3();
    this.currPos = new THREE.Vector3();
    this.heroTarget = new THREE.Vector3(0, 4.85, -0.8);
    this.tunnelFrames = [];

    this._buildColonnade();
    this._buildMazeBaffles();
    this._buildPortalArches();
    this._buildTourbillonTunnel();
    this._buildRunwayPathLights();
  }

  _addSlab(w, h, d, x, y, z, edgeGold = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.wallMat);
    mesh.position.set(x, y, z);
    this.group.add(mesh);

    if (edgeGold) {
      // Glowing warm floor-line strip kissing the reflective water
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.08, 0.07, d + 0.08),
        this.glowStripMat
      );
      strip.position.set(x, 0.14, z);
      this.group.add(strip);

      // Subtle golden cap lintel
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.12, 0.12, d + 0.12),
        this.goldMat
      );
      cap.position.set(x, y + h / 2 + 0.04, z);
      this.group.add(cap);
    }
    return mesh;
  }

  _buildColonnade() {
    // Two monumental pairs of dark monolith pillars framing the entry runway
    const zRows = [84, 77];
    for (const z of zRows) {
      for (const side of [-1, 1]) {
        const px = side * 6.8;
        this._addSlab(1.2, 13.0, 1.4, px, 6.5, z, true);

        // Vertical luminous gold slit on inner pillar face
        const slit = new THREE.Mesh(new THREE.BoxGeometry(0.08, 11.2, 0.12), this.glowStripMat);
        slit.position.set(px - side * 0.64, 6.0, z + 0.4);
        this.group.add(slit);
      }

      // Sculpted overhead crossbeam lintel
      const beam = new THREE.Mesh(new THREE.BoxGeometry(15.0, 0.75, 1.6), this.wallMat);
      beam.position.set(0, 13.2, z);
      this.group.add(beam);

      const underGold = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.08, 0.24), this.glowStripMat);
      underGold.position.set(0, 12.78, z);
      this.group.add(underGold);
    }
  }

  _buildMazeBaffles() {
    // Baffle #1 (z=71): Forces crisp LEFT bank around center-right wall
    this._addSlab(13.8, 12.0, 1.3, 5.4, 6.0, 71.0, true);
    // Vertical glowing chevron slit signaling the turn LEFT
    const cueL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 9.4, 0.14), this.coolStripMat);
    cueL.position.set(-1.55, 5.2, 71.68);
    this.group.add(cueL);

    // Outer LEFT canyon wall framing the first weave
    this._addSlab(1.1, 11.5, 14.0, -11.4, 5.75, 64.5, true);
    // Horizontal guiding light band along left canyon wall
    const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 12.6), this.glowStripMat);
    bandL.position.set(-10.8, 3.5, 64.5);
    this.group.add(bandL);

    // Diagonal overhead beam at crossover (z=52.5) for kinetic parallax sweep
    const beamCross = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.65, 1.25), this.wallMat);
    beamCross.position.set(0, 8.9, 52.5);
    this.group.add(beamCross);
    const beamCrossLight = new THREE.Mesh(new THREE.BoxGeometry(21.0, 0.07, 0.2), this.glowStripMat);
    beamCrossLight.position.set(0, 8.54, 52.5);
    this.group.add(beamCrossLight);

    // Baffle #2 (z=46): Forces crisp RIGHT bank around center-left wall
    this._addSlab(13.8, 12.0, 1.3, -5.4, 6.0, 46.0, true);
    const cueR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 9.4, 0.14), this.coolStripMat);
    cueR.position.set(1.55, 5.2, 46.68);
    this.group.add(cueR);

    // Outer RIGHT canyon wall framing the second weave
    this._addSlab(1.1, 11.5, 14.0, 11.4, 5.75, 41.5, true);
    const bandR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 12.6), this.glowStripMat);
    bandR.position.set(10.8, 3.5, 41.5);
    this.group.add(bandR);
  }

  _buildPortalArches() {
    // Sleek octagonal/rectangular gold-lit portal doorways the camera threads through
    const portals = [
      { x: -6.4, y: 4.3, z: 61.0, w: 6.6, h: 8.6 },
      { x: 6.2, y: 4.3, z: 38.5, w: 6.6, h: 8.6 },
    ];

    for (const p of portals) {
      const frame = new THREE.Group();
      frame.position.set(p.x, p.y, p.z);

      const postGeo = new THREE.BoxGeometry(0.22, p.h, 0.36);
      const left = new THREE.Mesh(postGeo, this.goldMat);
      left.position.x = -p.w / 2;
      const right = new THREE.Mesh(postGeo, this.goldMat);
      right.position.x = p.w / 2;

      const top = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.22, 0.24, 0.38), this.goldMat);
      top.position.y = p.h / 2;

      const glowL = new THREE.Mesh(new THREE.BoxGeometry(0.08, p.h - 0.5, 0.08), this.glowStripMat);
      glowL.position.set(-p.w / 2 + 0.18, 0, 0.14);
      const glowR = glowL.clone();
      glowR.position.x = p.w / 2 - 0.18;

      const glowTop = new THREE.Mesh(new THREE.BoxGeometry(p.w - 0.4, 0.08, 0.08), this.glowStripMat);
      glowTop.position.set(0, p.h / 2 - 0.18, 0.14);

      frame.add(left, right, top, glowL, glowR, glowTop);
      this.group.add(frame);
    }
  }

  _buildTourbillonTunnel() {
    // Three grand counter-rotating Swiss-tourbillon gold portal frames before the breakout!
    const zStops = [35.4, 33.2, 31.0];
    const radii = [5.1, 4.45, 3.85];
    const segs = this.preset.name === 'low' ? 6 : 4; // diamond/octagonal crisp frames

    zStops.forEach((z, idx) => {
      const ring = new THREE.Group();
      ring.position.set(0, 4.75, z);

      const frame = new THREE.Mesh(
        new THREE.TorusGeometry(radii[idx], 0.09, 10, segs === 4 ? 4 : 6),
        idx % 2 === 0 ? this.goldMat : this.wallMat
      );
      ring.add(frame);

      const glowInner = new THREE.Mesh(
        new THREE.TorusGeometry(radii[idx] - 0.18, 0.032, 6, 4),
        idx % 2 === 0 ? this.glowStripMat : this.coolStripMat
      );
      ring.add(glowInner);

      ring.rotation.z = idx * 0.55;
      this.group.add(ring);
      this.tunnelFrames.push({ ring, speed: (idx % 2 === 0 ? 1 : -1) * (0.45 + idx * 0.18) });
    });
  }

  _buildRunwayPathLights() {
    // Illuminated gold guide line sweeping gracefully along the maze floor spline
    const floorPts = this.path.getPoints(48).map((p) => new THREE.Vector3(p.x, 0.12, p.z));
    const curve = new THREE.CatmullRomCurve3(floorPts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, this.preset.name === 'low' ? 40 : 80, 0.055, 4, false),
      this.glowStripMat
    );
    this.group.add(tube);
  }

  start() {
    this.active = true;
    this.progress = 0;
    this.group.visible = true;
    this.group.position.y = 0;
    this._setOpacity(1);
  }

  skip(camera, controls) {
    this.active = false;
    this.progress = 1;
    this.group.visible = false;
    camera.fov = 44;
    camera.position.set(0, 4.9, 27.8);
    camera.rotation.set(0, 0, 0);
    camera.updateProjectionMatrix();
    controls.target.copy(this.heroTarget);
    controls.enabled = true;
    controls.update();
  }

  _setOpacity(alpha) {
    const a = Math.max(0, Math.min(1, alpha));
    this.wallMat.opacity = a;
    this.goldMat.opacity = a;
    this.glowStripMat.opacity = 0.92 * a;
    this.coolStripMat.opacity = 0.72 * a;
  }

  /**
   * Advances camera flight along the labyrinth spline.
   * Returns `{ done, progress, justRevealed }`.
   */
  update(dt, elapsed, camera, controls) {
    if (!this.active) return { done: true, progress: 1, justRevealed: false };

    const prev = this.progress;
    this.progress = Math.min(1, this.progress + dt / this.duration);

    // Smooth ease-in-out S-curve timing so departure and grand reveal feel cinematic
    const u = this.progress;
    const eased = u < 0.5
      ? 4 * u * u * u
      : 1 - Math.pow(-2 * u + 2, 3) / 2;

    this.path.getPointAt(eased, this.currPos);
    const lookT = Math.min(1, eased + 0.075);
    this.path.getPointAt(lookT, this.lookAheadPos);

    // Blend camera target smoothly from corridor look-ahead to the grand year monument on final stretch
    const revealBlend = THREE.MathUtils.smoothstep(eased, 0.72, 1.0);
    const aimX = THREE.MathUtils.lerp(this.lookAheadPos.x, this.heroTarget.x, revealBlend);
    const aimY = THREE.MathUtils.lerp(this.lookAheadPos.y, this.heroTarget.y, revealBlend);
    const aimZ = THREE.MathUtils.lerp(this.lookAheadPos.z, this.heroTarget.z, revealBlend);

    camera.position.copy(this.currPos);
    controls.target.set(aimX, aimY, aimZ);
    camera.lookAt(aimX, aimY, aimZ);

    // Subtle kinetic banking roll during S-curve turns
    const bank = Math.sin(eased * Math.PI * 2.5) * 0.065 * (1 - revealBlend);
    camera.rotation.z += bank;

    // Dynamic wide-to-editorial FOV pull (56° inside maze -> 44° at grand reveal!)
    const targetFov = THREE.MathUtils.lerp(56, 44, THREE.MathUtils.smoothstep(eased, 0.65, 1.0));
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }

    // Spin the Swiss-tourbillon portal frames dramatically
    for (const tf of this.tunnelFrames) {
      tf.ring.rotation.z += dt * tf.speed * (1 + Math.sin(elapsed * 0.6) * 0.25);
    }

    // Gracefully dissolve & sink the maze walls right after exiting the tunnel
    if (u > 0.84) {
      const fade = 1 - (u - 0.84) / 0.16;
      this._setOpacity(fade);
      this.group.position.y = -(1 - fade) * 4.5;
    }

    const justRevealed = prev < 0.86 && u >= 0.86;

    if (this.progress >= 1) {
      this.active = false;
      this.group.visible = false;
      camera.fov = 44;
      camera.updateProjectionMatrix();
      controls.target.copy(this.heroTarget);
      controls.enabled = true;
      controls.update();
      return { done: true, progress: 1, justRevealed };
    }

    return { done: false, progress: u, justRevealed };
  }

  dispose() {
    this.scene.remove(this.group);
    this.wallMat.dispose();
    this.goldMat.dispose();
    this.glowStripMat.dispose();
    this.coolStripMat.dispose();
  }
}
