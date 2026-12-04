/* Christmas Snowfall — December-only physics-based snowfall, granular accumulation, bounce, frost & thermal melt */
(function () {
  'use strict';

  /* Only run in December (getMonth() is 0-indexed: 11 === December) */
  if (new Date().getMonth() !== 11) {
    return;
  }

  var STORAGE_KEY = 'christmas-snow-paused';
  var SURFACE_SELECTOR =
    '#post-list .card-wrapper, main .card, main blockquote, main pre.highlight, article header .preview-img, #panel-wrapper section, #goodies-grid .goodie-card, .collection-card, .goodie-search, #search-wrapper';
  var BIN_COUNT = 88;
  var BOTTOM_BIN_COUNT = 128;
  var MAX_CARD_SNOW = 10.5;
  var MAX_BOTTOM_SNOW = 15;

  var canvas = null;
  var ctx = null;
  var frostCanvas = null;
  var cardFrostStamp = null;
  var toggleBtn = null;
  var rafId = null;
  var lastTime = 0;
  var width = 0;
  var height = 0;
  var dpr = 1;
  var flakes = [];
  var surfaces = [];
  var surfaceMap = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  var bottomBins = new Float32Array(BOTTOM_BIN_COUNT);
  var bottomRoughness = new Float32Array(BOTTOM_BIN_COUNT);
  var glints = [];
  var droplets = [];
  var isDark = false;
  var isPaused = false;
  var isClearing = false;
  var clearTimer = 0;
  var sprites = { dark: [], light: [] };

  /* Dynamic wind field with winter gusts */
  var wind = 8;
  var windTarget = 12;
  var windTimer = 0;
  var nextWindShift = 4;

  /* Interactive pointer air-wake & scroll-coupled draft */
  var pointer = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };
  var lastScrollY = window.scrollY || 0;
  var scrollImpulse = 0;

  var reducedMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  for (var br = 0; br < BOTTOM_BIN_COUNT; br++) {
    bottomRoughness[br] = (Math.random() - 0.5) * 1.6;
  }

  function readPausedPref() {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    } catch (e) {
      /* Ignore storage errors */
    }
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  function writePausedPref(val) {
    try {
      localStorage.setItem(STORAGE_KEY, val ? 'true' : 'false');
    } catch (e) {
      /* Ignore storage errors */
    }
  }

  function detectDarkTheme() {
    var root = document.documentElement;
    var bsTheme = root.getAttribute('data-bs-theme') || root.getAttribute('data-mode');
    if (bsTheme === 'dark') return true;
    if (bsTheme === 'light') return false;
    if (window.Theme && typeof window.Theme.isDark === 'boolean') {
      return window.Theme.isDark;
    }
    return window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false;
  }

  function buildSprites() {
    var sizes = [16, 22, 28, 38];
    var themes = ['dark', 'light'];

    for (var t = 0; t < themes.length; t++) {
      var mode = themes[t];
      sprites[mode] = [];
      for (var i = 0; i < sizes.length; i++) {
        var size = sizes[i];
        var off = document.createElement('canvas');
        off.width = size;
        off.height = size;
        var octx = off.getContext('2d');
        var half = size / 2;
        var grad = octx.createRadialGradient(half, half, 0, half, half, half);

        if (mode === 'dark') {
          grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
          grad.addColorStop(0.32, 'rgba(235, 245, 255, 0.80)');
          grad.addColorStop(0.68, 'rgba(210, 230, 255, 0.24)');
          grad.addColorStop(1, 'rgba(210, 230, 255, 0)');
        } else {
          grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
          grad.addColorStop(0.3, 'rgba(148, 184, 224, 0.78)');
          grad.addColorStop(0.68, 'rgba(128, 168, 214, 0.28)');
          grad.addColorStop(1, 'rgba(128, 168, 214, 0)');
        }

        octx.fillStyle = grad;
        octx.beginPath();
        octx.arc(half, half, half, 0, Math.PI * 2);
        octx.fill();
        sprites[mode].push(off);
      }
    }
  }

  /* Pre-render crystalline window frost along viewport corners */
  function buildFrostLayer() {
    if (!width || !height) return;
    if (!frostCanvas) {
      frostCanvas = document.createElement('canvas');
    }
    frostCanvas.width = Math.round(width * dpr);
    frostCanvas.height = Math.round(height * dpr);
    var fctx = frostCanvas.getContext('2d');
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fctx.clearRect(0, 0, width, height);

    var edgeSize = Math.min(width, height) * 0.2;
    var hazeColor = isDark ? 'rgba(195, 225, 255,' : 'rgba(155, 195, 235,';
    var corners = [
      [0, 0],
      [width, 0],
      [0, height],
      [width, height]
    ];

    for (var c = 0; c < corners.length; c++) {
      var cx = corners[c][0];
      var cy = corners[c][1];
      var r = edgeSize * 1.45;
      var grad = fctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, hazeColor + (isDark ? '0.16)' : '0.20)'));
      grad.addColorStop(0.45, hazeColor + (isDark ? '0.06)' : '0.08)'));
      grad.addColorStop(1, hazeColor + '0)');
      fctx.fillStyle = grad;
      fctx.fillRect(0, 0, width, height);
    }

    var seed = 1337;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }

    function drawFern(x, y, angle, len, depth) {
      if (depth <= 0 || len < 4) return;
      var nx = x + Math.cos(angle) * len;
      var ny = y + Math.sin(angle) * len;

      fctx.beginPath();
      fctx.moveTo(x, y);
      fctx.lineTo(nx, ny);
      fctx.stroke();

      var sub = len * (0.52 + rand() * 0.18);
      drawFern(nx, ny, angle + 0.55 + (rand() - 0.5) * 0.2, sub, depth - 1);
      drawFern(nx, ny, angle - 0.55 + (rand() - 0.5) * 0.2, sub, depth - 1);
      if (rand() > 0.35) {
        drawFern(
          (x + nx) * 0.5,
          (y + ny) * 0.5,
          angle + (rand() > 0.5 ? 0.72 : -0.72),
          sub * 0.72,
          depth - 2
        );
      }
    }

    fctx.strokeStyle = isDark ? 'rgba(220, 240, 255, 0.13)' : 'rgba(135, 175, 220, 0.20)';
    fctx.lineWidth = 1;
    fctx.lineCap = 'round';

    var baseAngles = [
      Math.PI * 0.25,
      Math.PI * 0.75,
      -Math.PI * 0.25,
      -Math.PI * 0.75
    ];

    for (var k = 0; k < corners.length; k++) {
      var kx = corners[k][0];
      var ky = corners[k][1];
      var ba = baseAngles[k];
      for (var b = 0; b < 5; b++) {
        var spread = (b - 2) * 0.28 + (rand() - 0.5) * 0.12;
        var stemLen = 26 + rand() * 40;
        drawFern(kx, ky, ba + spread, stemLen, 4);
      }
    }

    fctx.fillStyle = isDark ? 'rgba(240, 248, 255, 0.20)' : 'rgba(255, 255, 255, 0.42)';
    for (var p = 0; p < 140; p++) {
      var cornerIdx = p % 4;
      var px =
        corners[cornerIdx][0] +
        (corners[cornerIdx][0] === 0 ? 1 : -1) * Math.pow(rand(), 1.8) * edgeSize;
      var py =
        corners[cornerIdx][1] +
        (corners[cornerIdx][1] === 0 ? 1 : -1) * Math.pow(rand(), 1.8) * edgeSize;
      var pr = 0.6 + rand() * 1.2;
      fctx.beginPath();
      fctx.arc(px, py, pr, 0, Math.PI * 2);
      fctx.fill();
    }

    buildCardFrostStamp();
  }

  /* Pre-render a crisp icy-corner frost stamp (stipple + crystalline needles) for blog cards */
  function buildCardFrostStamp() {
    var size = 150;
    if (!cardFrostStamp) {
      cardFrostStamp = document.createElement('canvas');
    }
    cardFrostStamp.width = size;
    cardFrostStamp.height = size;
    var sctx = cardFrostStamp.getContext('2d');
    sctx.clearRect(0, 0, size, size);

    var grad = sctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.92);
    if (isDark) {
      grad.addColorStop(0, 'rgba(225, 238, 255, 0.24)');
      grad.addColorStop(0.35, 'rgba(205, 226, 250, 0.10)');
      grad.addColorStop(0.75, 'rgba(190, 215, 245, 0.03)');
      grad.addColorStop(1, 'rgba(190, 215, 245, 0)');
    } else {
      grad.addColorStop(0, 'rgba(175, 208, 242, 0.30)');
      grad.addColorStop(0.4, 'rgba(195, 222, 248, 0.14)');
      grad.addColorStop(1, 'rgba(195, 222, 248, 0)');
    }
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, size, size);

    var seed = 4242;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }

    sctx.strokeStyle = isDark ? 'rgba(235, 245, 255, 0.18)' : 'rgba(140, 180, 222, 0.24)';
    sctx.lineWidth = 0.75;
    for (var n = 0; n < 38; n++) {
      var dist = Math.pow(rand(), 1.6) * (size * 0.72);
      var ang = rand() * Math.PI * 0.5;
      var sx = Math.cos(ang) * dist;
      var sy = Math.sin(ang) * dist;
      var len = 8 + rand() * 24;
      var dir = (rand() - 0.5) * Math.PI;
      sctx.beginPath();
      sctx.moveTo(sx, sy);
      sctx.lineTo(sx + Math.cos(dir) * len, sy + Math.sin(dir) * len);
      sctx.stroke();
    }

    for (var g = 0; g < 620; g++) {
      var gx = Math.pow(rand(), 1.85) * size * 0.92;
      var gy = Math.pow(rand(), 1.85) * size * 0.92;
      if (g % 3 === 0) {
        gx = rand() * size * 0.85;
        gy = Math.pow(rand(), 3.2) * size * 0.45;
      } else if (g % 3 === 1) {
        gx = Math.pow(rand(), 3.2) * size * 0.45;
        gy = rand() * size * 0.85;
      }
      var fade = Math.max(0, 1 - Math.hypot(gx, gy) / (size * 0.95));
      var alpha = (0.12 + rand() * 0.36) * fade;
      sctx.fillStyle = isDark
        ? 'rgba(240, 248, 255, ' + alpha.toFixed(3) + ')'
        : 'rgba(255, 255, 255, ' + (alpha * 1.15).toFixed(3) + ')';
      var r = 0.45 + rand() * 0.95;
      sctx.fillRect(gx, gy, r, r);
    }
  }

  function drawCardFrost(rect, borderRadius, alphaScale) {
    if (!cardFrostStamp || rect.width < 60 || rect.height < 36 || alphaScale <= 0.02) return;
    var stampW = Math.min(135, rect.width * 0.32, rect.height * 0.72);
    var stampH = stampW;
    var rad = Math.min(borderRadius, rect.width * 0.5, rect.height * 0.5);

    ctx.save();
    ctx.globalAlpha *= alphaScale;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(rect.left, rect.top, rect.width, rect.height, rad);
    } else {
      ctx.rect(rect.left, rect.top, rect.width, rect.height);
    }
    ctx.clip();

    ctx.drawImage(cardFrostStamp, rect.left, rect.top, stampW, stampH);

    ctx.save();
    ctx.translate(rect.right, rect.top);
    ctx.scale(-1, 1);
    ctx.drawImage(cardFrostStamp, 0, 0, stampW, stampH);
    ctx.restore();

    ctx.save();
    ctx.translate(rect.left, rect.bottom);
    ctx.scale(1, -1);
    ctx.drawImage(cardFrostStamp, 0, 0, stampW, stampH);
    ctx.restore();

    ctx.save();
    ctx.translate(rect.right, rect.bottom);
    ctx.scale(-1, -1);
    ctx.drawImage(cardFrostStamp, 0, 0, stampW, stampH);
    ctx.restore();

    ctx.restore();
  }

  function createFlake(randomY) {
    var z = 0.15 + Math.pow(Math.random(), 1.35) * 0.85;
    var spriteIndex = Math.min(3, Math.floor(z * 4));
    var radius = 1.4 + z * 3.8;
    var vTerminal = 26 + z * 68;
    var margin = 40;

    return {
      x: -margin + Math.random() * (width + margin * 2),
      y: randomY ? Math.random() * (height + margin * 2) - margin : -margin - Math.random() * 40,
      prevY: 0,
      vx: wind * (0.45 + 0.55 * z),
      vy: vTerminal * (0.7 + Math.random() * 0.4),
      z: z,
      radius: radius,
      vTerminal: vTerminal,
      drag: 2.2 + (1 - z) * 1.4,
      swayAmp: 8 + (1 - z) * 10 + Math.random() * 14,
      swayFreq: 0.6 + Math.random() * 1.2,
      swayPhase: Math.random() * Math.PI * 2,
      swayPhase2: Math.random() * Math.PI * 2,
      tumbleFreq: 0.8 + Math.random() * 1.6,
      tumblePhase: Math.random() * Math.PI * 2,
      alpha: 0.32 + z * 0.62,
      spriteIndex: spriteIndex,
      bounced: false
    };
  }

  function spawnBounceParticles(x, y, count, upwardMin, upwardMax, spreadX) {
    for (var k = 0; k < count; k++) {
      if (flakes.length >= 230) break;
      var f = createFlake(false);
      f.x = x + (Math.random() - 0.5) * 14;
      f.y = y - 1 - Math.random() * 3;
      f.prevY = f.y;
      f.vx = (Math.random() - 0.5) * spreadX + wind * 0.35;
      f.vy = -(upwardMin + Math.random() * (upwardMax - upwardMin));
      f.z = 0.45 + Math.random() * 0.55;
      f.radius = 1.3 + f.z * 2.2;
      f.drag = 3.2;
      f.bounced = true;
      f.spriteIndex = Math.min(3, Math.floor(f.z * 4));
      flakes.push(f);
    }
  }

  /* Liquid water droplets spawned when typing heats up a search box */
  function spawnLiquidDroplet(x, y, maxDropY) {
    if (droplets.length >= 65) return;
    droplets.push({
      x: x,
      y: y,
      vx: (Math.random() - 0.5) * 28,
      vy: 15 + Math.random() * 35,
      r: 1.4 + Math.random() * 1.8,
      alpha: 0.78 + Math.random() * 0.2,
      maxY: maxDropY + 18 + Math.random() * 24
    });
  }

  function updateAndDrawDroplets(dt) {
    for (var i = droplets.length - 1; i >= 0; i--) {
      var d = droplets[i];
      d.vy += 260 * dt;
      d.vx *= Math.pow(0.25, dt);
      d.x += d.vx * dt;
      d.y += d.vy * dt;

      if (d.y > d.maxY) {
        d.alpha -= dt * 2.6;
      } else {
        d.alpha -= dt * 0.45;
      }

      if (d.alpha <= 0.02 || d.y > height + 20) {
        droplets.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = d.alpha;
      ctx.fillStyle = isDark ? 'rgba(175, 220, 255, 0.85)' : 'rgba(110, 170, 230, 0.85)';
      ctx.beginPath();
      /* Teardrop elongation under gravity */
      ctx.ellipse(d.x, d.y, d.r * 0.8, d.r * 1.45, 0, 0, Math.PI * 2);
      ctx.fill();
      /* Specular highlight */
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(d.x - d.r * 0.22, d.y - d.r * 0.35, d.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function shedSurfaceSnow(surface) {
    if (!surface || !surface.rect || surface.rect.width < 40) return;
    var rect = surface.rect;
    var totalShed = 0;

    for (var i = 0; i < surface.bins.length; i++) {
      if (surface.bins[i] > 0.5) {
        totalShed += surface.bins[i] * 0.72;
        surface.bins[i] *= 0.22;
      }
    }

    if (totalShed < 1.2 || isPaused) return;

    var burstCount = Math.min(20, Math.max(6, Math.floor(totalShed * 0.22)));
    for (var k = 0; k < burstCount; k++) {
      var sx = rect.left + 10 + Math.random() * Math.max(10, rect.width - 20);
      spawnBounceParticles(sx, rect.top, 1, 35, 95, 160);
    }
  }

  function triggerClearBounce() {
    isClearing = true;
    clearTimer = 0.7;

    for (var s = 0; s < surfaces.length; s++) {
      var surf = surfaces[s];
      if (surf.visible && surf.rect) {
        for (var k = 0; k < 8; k++) {
          var sx = surf.rect.left + 10 + Math.random() * Math.max(10, surf.rect.width - 20);
          spawnBounceParticles(sx, surf.rect.top, 1, 55, 120, 190);
        }
      }
      for (var b = 0; b < surf.bins.length; b++) {
        surf.bins[b] *= 0.25;
      }
    }

    for (var j = 0; j < 14; j++) {
      spawnBounceParticles(Math.random() * width, height - 2, 1, 70, 145, 180);
    }
    for (var bb = 0; bb < bottomBins.length; bb++) {
      bottomBins[bb] *= 0.2;
    }
  }

  function refreshSurfaces() {
    var nodes = document.querySelectorAll(SURFACE_SELECTOR);
    var nextSurfaces = [];

    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var existing = surfaceMap ? surfaceMap.get(el) : null;
      if (!existing) {
        var bins = new Float32Array(BIN_COUNT);
        var roughness = new Float32Array(BIN_COUNT);
        for (var b = 3; b < BIN_COUNT - 3; b++) {
          roughness[b] = (Math.random() - 0.5) * 1.4;
          var clump = Math.random() < 0.35 ? Math.random() * 1.8 : Math.random() * 0.7;
          bins[b] = clump;
        }
        var isSearch = el.matches('.goodie-search, #search-wrapper') || Boolean(el.querySelector('input[type="search"], input'));
        existing = {
          el: el,
          bins: bins,
          roughness: roughness,
          rect: null,
          visible: false,
          opacity: 1,
          borderRadius: 10,
          isSearchBox: isSearch,
          heat: 0
        };
        if (surfaceMap) {
          surfaceMap.set(el, existing);
        }
        (function (surf) {
          el.addEventListener(
            'mouseenter',
            function () {
              shedSurfaceSnow(surf);
            },
            { passive: true }
          );
          el.addEventListener(
            'click',
            function () {
              shedSurfaceSnow(surf);
            },
            { passive: true }
          );
          if (surf.isSearchBox) {
            var inputEl = el.querySelector('input');
            if (inputEl) {
              var onType = function () {
                surf.heat = Math.min(1, surf.heat + 0.42);
              };
              inputEl.addEventListener('input', onType, { passive: true });
              inputEl.addEventListener('keydown', onType, { passive: true });
            }
          }
        })(existing);
      }
      nextSurfaces.push(existing);
    }

    surfaces = nextSurfaces;
  }

  function targetFlakeCount() {
    var area = width * height;
    var count = Math.round(area / 11500);
    return Math.max(45, Math.min(170, count));
  }

  function syncFlakes() {
    var desired = targetFlakeCount();
    while (flakes.length < desired) {
      flakes.push(createFlake(true));
    }
    if (flakes.length > desired) {
      flakes.length = desired;
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildFrostLayer();
    syncFlakes();
  }

  function updateWind(dt) {
    windTimer += dt;
    if (windTimer >= nextWindShift) {
      windTimer = 0;
      nextWindShift = 3.5 + Math.random() * 5.5;
      var gust = Math.random() < 0.25 ? (Math.random() - 0.35) * 62 : (Math.random() - 0.4) * 28;
      windTarget = Math.max(-38, Math.min(44, gust));
    }
    wind += (windTarget - wind) * Math.min(1, dt * 0.7);
  }

  function relaxGranularBins(bins, maxVal, meltRate, dt) {
    var len = bins.length;
    var melt = meltRate * dt;
    var threshold = 2.1;

    for (var i = 1; i < len - 1; i++) {
      var cur = Math.max(0, bins[i] - melt);
      var leftDiff = cur - bins[i - 1];
      var rightDiff = cur - bins[i + 1];

      if (leftDiff > threshold) {
        var spillL = (leftDiff - threshold) * 0.22;
        cur -= spillL;
        bins[i - 1] = Math.min(maxVal, bins[i - 1] + spillL);
      }
      if (rightDiff > threshold) {
        var spillR = (rightDiff - threshold) * 0.22;
        cur -= spillR;
        bins[i + 1] = Math.min(maxVal, bins[i + 1] + spillR);
      }

      bins[i] = cur > maxVal ? maxVal : cur;
    }
    bins[0] = Math.max(0, bins[0] * 0.4);
    bins[len - 1] = Math.max(0, bins[len - 1] * 0.4);
  }

  function depositToBins(bins, normX, amount, maxVal) {
    var len = bins.length;
    var idx = Math.max(1, Math.min(len - 2, Math.floor(normX * len)));
    bins[idx] = Math.min(maxVal, bins[idx] + amount);
    if (Math.random() < 0.5) {
      bins[idx - 1] = Math.min(maxVal, bins[idx - 1] + amount * 0.28);
    } else {
      bins[idx + 1] = Math.min(maxVal, bins[idx + 1] + amount * 0.28);
    }
  }

  function maybeSpawnGlint(x, y) {
    if (glints.length >= 12 || Math.random() > 0.08) return;
    glints.push({
      x: x,
      y: y,
      life: 0,
      maxLife: 0.7 + Math.random() * 0.8,
      size: 1.8 + Math.random() * 2.2
    });
  }

  function drawGlints(dt) {
    for (var i = glints.length - 1; i >= 0; i--) {
      var g = glints[i];
      g.life += dt;
      if (g.life >= g.maxLife) {
        glints.splice(i, 1);
        continue;
      }
      var p = g.life / g.maxLife;
      var alpha = Math.sin(p * Math.PI) * (isDark ? 0.85 : 0.7);
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = isDark ? '#ffffff' : '#e8f4ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-g.size, 0);
      ctx.lineTo(g.size, 0);
      ctx.moveTo(0, -g.size);
      ctx.lineTo(0, g.size);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawGranularSnowbank(left, top, bankWidth, bins, roughness, isBottomEdge, alphaScale, heat) {
    if (bankWidth < 30 || alphaScale <= 0.02) return;
    var len = bins.length;
    var stepX = bankWidth / (len - 1);
    var maxH = 0;

    for (var m = 0; m < len; m++) {
      if (bins[m] > maxH) maxH = bins[m];
    }

    ctx.save();
    ctx.globalAlpha *= alphaScale;

    /* Warm thermal glow on heated search box */
    if (heat && heat > 0.04) {
      ctx.strokeStyle = 'rgba(255, 165, 80, ' + (heat * 0.55).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(left, top);
      ctx.lineTo(left + bankWidth, top);
      ctx.stroke();
    }

    if (maxH < 0.35) {
      ctx.restore();
      return;
    }

    ctx.beginPath();
    ctx.moveTo(left, top);
    for (var i = 0; i < len; i++) {
      var h = bins[i];
      var jitter = h > 0.4 ? roughness[i] * Math.min(1, h * 0.25) : 0;
      var px = left + i * stepX;
      var py = top - Math.max(0, h + jitter);
      ctx.lineTo(px, py);
    }
    ctx.lineTo(left + bankWidth, top);
    ctx.closePath();

    var grad = ctx.createLinearGradient(0, top - maxH - 2, 0, top + 1);
    if (isDark) {
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
      grad.addColorStop(0.55, 'rgba(225, 238, 255, 0.76)');
      grad.addColorStop(1, 'rgba(195, 218, 245, 0.32)');
    } else {
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      grad.addColorStop(0.6, 'rgba(212, 230, 250, 0.85)');
      grad.addColorStop(1, 'rgba(160, 192, 226, 0.48)');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    if (!isBottomEdge) {
      ctx.strokeStyle = isDark ? 'rgba(210, 235, 255, 0.28)' : 'rgba(155, 195, 235, 0.38)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, top);
      ctx.lineTo(left + bankWidth, top);
      ctx.stroke();
    }

    ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.82)' : 'rgba(240, 248, 255, 0.88)';
    for (var g = 2; g < len - 2; g += 2) {
      if (bins[g] > 0.8) {
        var gx = left + g * stepX + roughness[g] * 1.4;
        var gy = top - bins[g] - Math.abs(roughness[g]) * 0.7;
        var gr = 0.8 + Math.abs(roughness[g]) * 0.55;
        ctx.fillRect(gx, gy, gr, gr);
      }
    }

    ctx.restore();

    if (!isBottomEdge && alphaScale > 0.6 && Math.random() < 0.03) {
      var pick = 3 + Math.floor(Math.random() * (len - 6));
      if (bins[pick] > 2.0) {
        maybeSpawnGlint(left + pick * stepX, top - bins[pick]);
      }
    }
  }

  function step(nowMs) {
    if ((isPaused && !isClearing) || document.hidden) {
      rafId = null;
      return;
    }

    if (!lastTime) {
      lastTime = nowMs;
    }
    var dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTime) / 1000));
    lastTime = nowMs;
    var timeSec = nowMs / 1000;

    if (isClearing) {
      clearTimer -= dt;
      if (clearTimer <= 0) {
        isClearing = false;
        ctx.clearRect(0, 0, width, height);
        canvas.style.display = 'none';
        rafId = null;
        return;
      }
    }

    updateWind(dt);

    pointer.vx *= Math.pow(0.08, dt);
    pointer.vy *= Math.pow(0.08, dt);
    scrollImpulse *= Math.pow(0.04, dt);

    var visibleSurfaces = [];
    for (var s = 0; s < surfaces.length; s++) {
      var surf = surfaces[s];
      var rect = surf.el.getBoundingClientRect();
      surf.rect = rect;

      /* Respect CSS tab visibility/opacity (e.g. .collection-tab-panel transitions) */
      var cs = window.getComputedStyle(surf.el);
      var effOpacity = parseFloat(cs.opacity);
      if (isNaN(effOpacity)) effOpacity = 1;
      var hiddenByStyle = cs.visibility === 'hidden' || cs.display === 'none';
      var tabPanel = surf.el.closest ? surf.el.closest('.collection-tab-panel') : null;
      if (tabPanel && !hiddenByStyle) {
        var pcs = window.getComputedStyle(tabPanel);
        var pOp = parseFloat(pcs.opacity);
        if (!isNaN(pOp)) effOpacity *= pOp;
        if (pcs.visibility === 'hidden' || pcs.display === 'none') hiddenByStyle = true;
      }

      surf.opacity = hiddenByStyle ? 0 : effOpacity;
      surf.borderRadius = parseFloat(cs.borderTopLeftRadius) || 10;

      if (
        !hiddenByStyle &&
        surf.opacity > 0.02 &&
        rect.width >= 40 &&
        rect.height >= 24 &&
        rect.bottom > 0 &&
        rect.top < height
      ) {
        surf.visible = true;
        visibleSurfaces.push(surf);
      } else {
        surf.visible = false;
      }

      /* Thermal melting on search boxes when typing */
      var meltRate = isClearing ? 5.5 : 0.06;
      if (surf.isSearchBox && surf.heat > 0.01) {
        meltRate += surf.heat * 6.5;
        if (surf.visible && Math.random() < surf.heat * 0.65) {
          var bIdx = 2 + Math.floor(Math.random() * (BIN_COUNT - 4));
          if (surf.bins[bIdx] > 0.35) {
            var dropX = rect.left + 8 + (bIdx / BIN_COUNT) * Math.max(10, rect.width - 16);
            spawnLiquidDroplet(dropX, rect.top + 1, rect.bottom);
            surf.bins[bIdx] = Math.max(0, surf.bins[bIdx] - 0.35);
          }
        }
        surf.heat = Math.max(0, surf.heat - dt * 0.32);
      }

      relaxGranularBins(surf.bins, MAX_CARD_SNOW, meltRate, dt);
    }

    relaxGranularBins(bottomBins, MAX_BOTTOM_SNOW, isClearing ? 6.5 : 0.08, dt);

    ctx.clearRect(0, 0, width, height);

    if (isClearing) {
      ctx.globalAlpha = Math.max(0, clearTimer / 0.7);
    }

    if (frostCanvas) {
      ctx.drawImage(frostCanvas, 0, 0, width, height);
    }

    for (var v = 0; v < visibleSurfaces.length; v++) {
      var vs = visibleSurfaces[v];
      var vr = vs.rect;
      var frostScale = vs.isSearchBox ? vs.opacity * Math.max(0, 1 - vs.heat) : vs.opacity;
      drawCardFrost(vr, vs.borderRadius, frostScale);
      if (vr.top > 4 && vr.top < height - 10) {
        var inset = Math.min(14, Math.max(6, vs.borderRadius * 0.45));
        drawGranularSnowbank(
          vr.left + inset,
          vr.top + 1,
          vr.width - inset * 2,
          vs.bins,
          vs.roughness,
          false,
          vs.opacity,
          vs.heat
        );
      }
    }

    drawGranularSnowbank(0, height, width, bottomBins, bottomRoughness, true, 1, 0);

    var activeSprites = isDark ? sprites.dark : sprites.light;
    var margin = 48;
    var maxFlakes = targetFlakeCount();

    for (var i = flakes.length - 1; i >= 0; i--) {
      var f = flakes[i];
      f.prevY = f.y;

      var flutter =
        Math.sin(timeSec * f.swayFreq + f.swayPhase) * f.swayAmp +
        Math.sin(timeSec * (f.swayFreq * 2.3) + f.swayPhase2) * (f.swayAmp * 0.35);

      var targetVx = wind * (0.45 + 0.55 * f.z) + flutter;
      var targetVy = f.vTerminal - scrollImpulse * (0.25 + 0.75 * f.z);

      var dragFactor = Math.min(1, f.drag * dt);
      f.vx += (targetVx - f.vx) * dragFactor;
      f.vy += (targetVy - f.vy) * (f.bounced ? Math.min(1, dragFactor * 1.45) : dragFactor);

      if (pointer.active) {
        var dx = f.x - pointer.x;
        var dy = f.y - pointer.y;
        var influenceR = 65 + f.z * 95;
        var distSq = dx * dx + dy * dy;
        if (distSq < influenceR * influenceR && distSq > 1) {
          var dist = Math.sqrt(distSq);
          var falloff = 1 - dist / influenceR;
          var push = falloff * falloff * (0.4 + 0.6 * f.z);
          f.vx += (pointer.vx * 0.38 + (dx / dist) * 45) * push * dt * 8;
          f.vy += (pointer.vy * 0.22 + (dy / dist) * 28) * push * dt * 8;
        }
      }

      f.x += f.vx * dt;
      f.y += f.vy * dt;

      var landed = false;
      if (!isClearing && f.vy > 8 && f.z > 0.28) {
        for (var c = 0; c < visibleSurfaces.length; c++) {
          var csSurf = visibleSurfaces[c];
          if (csSurf.opacity < 0.4) continue;
          var cr = csSurf.rect;
          if (
            cr.top > 8 &&
            f.prevY <= cr.top + 3 &&
            f.y >= cr.top - 1 &&
            f.x >= cr.left + 8 &&
            f.x <= cr.right - 8
          ) {
            if (csSurf.isSearchBox && csSurf.heat > 0.25) {
              /* Hot search box melts incoming snow on contact into a droplet */
              spawnLiquidDroplet(f.x, cr.top + 1, cr.bottom);
              landed = true;
              break;
            }
            if (!f.bounced && Math.random() < 0.34) {
              f.y = cr.top - 2;
              f.vy = -Math.max(24, Math.abs(f.vy) * (0.35 + Math.random() * 0.25));
              f.vx += (Math.random() - 0.5) * 65;
              f.bounced = true;
              break;
            } else if (Math.random() < 0.45 * f.z) {
              var normX = (f.x - (cr.left + 6)) / Math.max(1, cr.width - 12);
              depositToBins(csSurf.bins, normX, 0.55 + f.z * 0.9, MAX_CARD_SNOW);
              landed = true;
              break;
            }
          }
        }
      }

      if (landed || f.y > height + 4) {
        if (!landed && !isClearing && f.y > height - 4 && f.x >= 0 && f.x <= width) {
          if (!f.bounced && Math.random() < 0.28) {
            f.y = height - 4;
            f.vy = -Math.max(20, Math.abs(f.vy) * 0.32);
            f.vx += (Math.random() - 0.5) * 55;
            f.bounced = true;
            continue;
          }
          depositToBins(bottomBins, f.x / Math.max(1, width), 0.45 + f.z * 0.65, MAX_BOTTOM_SNOW);
          if (Math.random() < 0.04) {
            maybeSpawnGlint(f.x, height - 3);
          }
        }
        if (isClearing || flakes.length > maxFlakes) {
          flakes.splice(i, 1);
          continue;
        }
        f.y = -margin;
        f.prevY = f.y;
        f.x = -margin + Math.random() * (width + margin * 2);
        f.vy = f.vTerminal * (0.75 + Math.random() * 0.35);
        f.bounced = false;
      } else if (f.y < -margin * 2) {
        f.y = height + margin * 0.5;
        f.prevY = f.y;
      }

      if (f.x > width + margin) {
        f.x = -margin;
      } else if (f.x < -margin) {
        f.x = width + margin;
      }

      var tumble = 0.85 + 0.15 * Math.sin(timeSec * f.tumbleFreq + f.tumblePhase);
      var drawW = f.radius * 2 * tumble;
      var drawH = f.radius * 2;

      ctx.globalAlpha = isClearing ? f.alpha * Math.max(0, clearTimer / 0.7) : f.alpha;
      ctx.drawImage(
        activeSprites[f.spriteIndex],
        f.x - drawW * 0.5,
        f.y - drawH * 0.5,
        drawW,
        drawH
      );
    }

    ctx.globalAlpha = 1;
    updateAndDrawDroplets(dt);
    drawGlints(dt);

    rafId = window.requestAnimationFrame(step);
  }

  function startLoop() {
    if ((isPaused && !isClearing) || document.hidden || rafId !== null) {
      return;
    }
    lastTime = 0;
    rafId = window.requestAnimationFrame(step);
  }

  function stopLoop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function updateToggleUI() {
    if (!toggleBtn) return;
    toggleBtn.setAttribute('aria-label', isPaused ? 'Resume snow' : 'Pause snow');
    toggleBtn.setAttribute('title', isPaused ? 'Resume snow' : 'Pause snow');
    toggleBtn.classList.toggle('is-paused', isPaused);
    toggleBtn.innerHTML = '<i class="fa-regular fa-snowflake" aria-hidden="true"></i>';
  }

  function setPaused(nextPaused, persist, animateClear) {
    isPaused = nextPaused;
    if (persist) {
      writePausedPref(nextPaused);
    }
    updateToggleUI();

    if (isPaused) {
      if (animateClear && !document.hidden) {
        triggerClearBounce();
        startLoop();
      } else {
        isClearing = false;
        stopLoop();
        if (ctx) {
          ctx.clearRect(0, 0, width, height);
        }
        canvas.style.display = 'none';
      }
    } else {
      isClearing = false;
      syncFlakes();
      canvas.style.display = 'block';
      startLoop();
    }
  }

  function createToggleButton() {
    var btn = document.createElement('button');
    btn.id = 'christmas-snow-toggle';
    btn.type = 'button';

    btn.addEventListener('click', function () {
      setPaused(!isPaused, true, true);
    });

    var sidebarBottom = document.querySelector('#sidebar .sidebar-bottom');
    if (sidebarBottom) {
      sidebarBottom.appendChild(btn);
    } else {
      btn.style.cssText =
        'position:fixed;bottom:1rem;right:4.5rem;z-index:999;width:2.15rem;height:2.15rem;border-radius:50%;border:none;';
      document.body.appendChild(btn);
    }
    return btn;
  }

  function init() {
    if (!document.body) return;

    isDark = detectDarkTheme();
    isPaused = readPausedPref();
    buildSprites();

    canvas = document.createElement('canvas');
    canvas.id = 'christmas-snow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = [
      'position:fixed',
      'inset:0',
      'width:100%',
      'height:100%',
      'pointer-events:none',
      'z-index:999',
      'transition:opacity 0.18s ease'
    ].join(';');

    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    if (!ctx) return;

    toggleBtn = createToggleButton();
    refreshSurfaces();
    resize();

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        resize();
        refreshSurfaces();
      }, 120);
    });

    window.addEventListener(
      'pointermove',
      function (e) {
        if (pointer.active) {
          pointer.vx = Math.max(-450, Math.min(450, (e.clientX - pointer.x) * 14));
          pointer.vy = Math.max(-450, Math.min(450, (e.clientY - pointer.y) * 14));
        }
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.active = true;
      },
      { passive: true }
    );

    window.addEventListener(
      'pointerleave',
      function () {
        pointer.active = false;
      },
      { passive: true }
    );

    window.addEventListener(
      'scroll',
      function () {
        var currentY = window.scrollY || 0;
        var delta = currentY - lastScrollY;
        lastScrollY = currentY;
        scrollImpulse = Math.max(-140, Math.min(140, scrollImpulse + delta * 1.4));
      },
      { passive: true }
    );

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        stopLoop();
      } else if (!isPaused) {
        startLoop();
      }
    });

    window.addEventListener('pagehide', function () {
      if (canvas) canvas.style.opacity = '0';
    });

    if (window.MutationObserver) {
      var themeObserver = new MutationObserver(function () {
        isDark = detectDarkTheme();
        buildFrostLayer();
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-bs-theme', 'data-mode']
      });

      var mainEl = document.querySelector('main') || document.body;
      var domObserver = new MutationObserver(function () {
        refreshSurfaces();
      });
      domObserver.observe(mainEl, { childList: true, subtree: true });
    }

    window.addEventListener('message', function (e) {
      if (e && e.data && e.data.id === 'theme-updated') {
        isDark = detectDarkTheme();
        buildFrostLayer();
      }
    });

    if (reducedMotionQuery && reducedMotionQuery.addEventListener) {
      reducedMotionQuery.addEventListener('change', function (e) {
        if (e.matches) {
          setPaused(true, false, false);
        }
      });
    }

    setPaused(isPaused, false, false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
