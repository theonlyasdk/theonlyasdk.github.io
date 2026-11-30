(function () {
  'use strict';

  var SELECTOR = 'a.popup';
  var EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
  var MAX_ZOOM = 4;
  var TAP_ZOOM = 2.5;
  var DBL_TAP_MS = 300;
  var DRAG_SLOP = 8;

  var viewer = null;
  var backdrop = null;
  var track = null;
  var caption = null;
  var prevBtn = null;
  var nextBtn = null;
  var closeBtn = null;

  var items = [];
  var index = 0;
  var state = 'idle'; /* idle | opening | open | closing */
  var chromeShown = false;
  var hiddenThumb = null;

  var zoom = { s: 1, tx: 0, ty: 0 };
  var pointers = [];
  var gesture = null;
  var pinch = null;
  var momentumRaf = 0;
  var openTimer = 0;
  var lastTap = null;
  var tapTimer = null;

  var reducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function pvSize() {
    if (viewer && viewer.clientWidth) {
      return { w: viewer.clientWidth, h: viewer.clientHeight };
    }
    return { w: window.innerWidth, h: window.innerHeight };
  }

  function isDark() {
    var mode = document.documentElement.getAttribute('data-mode');
    if (mode) {
      return mode === 'dark';
    }
    try {
      mode = sessionStorage.getItem('mode');
    } catch (err) {
      mode = null;
    }
    if (mode) {
      return mode === 'dark';
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function currentAnchors() {
    var dark = isDark();
    return Array.prototype.filter.call(
      document.querySelectorAll(SELECTOR),
      function (a) {
        return (
          a.querySelector('img') !== null &&
          !(dark ? a.classList.contains('light') : a.classList.contains('dark'))
        );
      }
    );
  }

  function readTranslate(el) {
    var cs = window.getComputedStyle(el).transform;
    if (!cs || cs === 'none') {
      return { x: 0, y: 0, s: 1 };
    }
    if (typeof DOMMatrix !== 'undefined') {
      var m = new DOMMatrix(cs);
      return { x: m.m41, y: m.m42, s: m.a || 1 };
    }
    var parts = cs.match(/matrix\(([^)]+)\)/);
    if (!parts) {
      return { x: 0, y: 0, s: 1 };
    }
    var nums = parts[1].split(',').map(parseFloat);
    return { x: nums[4] || 0, y: nums[5] || 0, s: nums[0] || 1 };
  }

  function rubberBand(offset, limit) {
    if (offset === 0) return 0;
    var c = 0.55;
    var abs = Math.abs(offset);
    var res = (abs * limit * c) / (abs + limit * c);
    return offset < 0 ? -res : res;
  }

  function stopMomentum() {
    if (momentumRaf) {
      cancelAnimationFrame(momentumRaf);
      momentumRaf = 0;
    }
  }

  function ensureOverlay() {
    if (viewer) {
      return;
    }
    viewer = document.createElement('div');
    viewer.id = 'photos-viewer';
    viewer.hidden = true;
    viewer.setAttribute('data-state', 'idle');

    backdrop = document.createElement('div');
    backdrop.id = 'pv-backdrop';

    track = document.createElement('div');
    track.id = 'pv-track';

    caption = document.createElement('div');
    caption.id = 'pv-caption';

    prevBtn = document.createElement('button');
    prevBtn.id = 'pv-prev';
    prevBtn.className = 'pv-nav';
    prevBtn.setAttribute('aria-label', 'Previous image');
    prevBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      navigate(-1);
    });

    nextBtn = document.createElement('button');
    nextBtn.id = 'pv-next';
    nextBtn.className = 'pv-nav';
    nextBtn.setAttribute('aria-label', 'Next image');
    nextBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      navigate(1);
    });

    closeBtn = document.createElement('button');
    closeBtn.id = 'pv-close';
    closeBtn.className = 'pv-close';
    closeBtn.setAttribute('aria-label', 'Close viewer');
    closeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      dismissToCell();
    });

    viewer.appendChild(backdrop);
    viewer.appendChild(track);
    viewer.appendChild(prevBtn);
    viewer.appendChild(nextBtn);
    viewer.appendChild(closeBtn);
    viewer.appendChild(caption);
    document.body.appendChild(viewer);

    viewer.addEventListener('wheel', onWheel, { passive: false });
    viewer.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('resize', onResize);
  }

  function fillTrack(anchors) {
    track.innerHTML = '';
    items = anchors.map(function (a, i) {
      var thumb = a.querySelector('img');
      var src = thumb.currentSrc || thumb.getAttribute('src');
      var img = document.createElement('img');
      img.src = src;
      img.alt = '';
      img.draggable = false;
      var nw = thumb.naturalWidth || parseInt(thumb.getAttribute('width'), 10) || 1600;
      var nh = thumb.naturalHeight || parseInt(thumb.getAttribute('height'), 10) || 900;
      img.setAttribute('width', nw);
      img.setAttribute('height', nh);
      img.addEventListener('load', function () {
        if (state === 'open' && items[i] && items[i].img === img) {
          layoutItem(items[i], i);
        }
      });

      var fig = document.createElement('figure');
      fig.className = 'pv-item';
      fig.appendChild(img);
      track.appendChild(fig);

      return {
        anchor: a,
        thumb: thumb,
        src: src,
        alt: thumb.getAttribute('alt') || '',
        fig: fig,
        img: img,
        fit: null
      };
    });
  }

  function layoutItem(it, i) {
    var sz = pvSize();
    var vw = sz.w;
    var vh = sz.h;
    it.fig.style.left = (i * 100) + '%';
    var nw = it.img.naturalWidth || parseInt(it.img.getAttribute('width'), 10) || 1600;
    var nh = it.img.naturalHeight || parseInt(it.img.getAttribute('height'), 10) || 900;
    var k = Math.min(vw / nw, (vh * 0.96) / nh);
    var w = Math.round(nw * k);
    var h = Math.round(nh * k);
    it.fit = {
      left: Math.round((vw - w) / 2),
      top: Math.round((vh - h) / 2),
      w: w,
      h: h
    };

    var img = it.img;
    var saved = img.style.transition;
    img.style.transition = 'none';
    img.style.left = it.fit.left + 'px';
    img.style.top = it.fit.top + 'px';
    img.style.width = w + 'px';
    img.style.height = h + 'px';
    img.style.transform = '';
    img.style.borderRadius = '0';
    img.style.opacity = '';
    void img.offsetWidth;
    img.style.transition = saved;
  }

  function layoutAll() {
    zoom.s = 1;
    zoom.tx = 0;
    zoom.ty = 0;
    setZoomAttr();
    items.forEach(function (it, i) {
      layoutItem(it, i);
    });
    applyTrack(false, 0);
  }

  function applyTrack(animate, offsetPx) {
    var x = -index * pvSize().w + (offsetPx || 0);
    if (animate && !reducedMotion) {
      track.style.transition = 'transform 0.34s ' + EASE;
    } else {
      track.style.transition = 'none';
    }
    track.style.transform = 'translate3d(' + x + 'px, 0, 0)';
  }

  function setCurrent(i) {
    items.forEach(function (it, j) {
      it.fig.classList.toggle('pv-item-current', j === i);
    });
    index = i;
    caption.textContent = items[i] ? items[i].alt : '';
    prevBtn.disabled = i === 0;
    nextBtn.disabled = i === items.length - 1;
    if (items.length) {
      hideActiveThumb(items[i]);
    }
  }

  function hideActiveThumb(it) {
    if (hiddenThumb && hiddenThumb !== it.anchor) {
      hiddenThumb.classList.remove('pv-thumb-hidden');
    }
    hiddenThumb = it.anchor;
    it.anchor.classList.add('pv-thumb-hidden');
  }

  function revealThumb() {
    if (hiddenThumb) {
      hiddenThumb.classList.remove('pv-thumb-hidden');
    }
    hiddenThumb = null;
  }

  function openViewer(anchor) {
    if (state !== 'idle') {
      return false;
    }
    var anchors = currentAnchors();
    var start = anchors.indexOf(anchor);
    if (start < 0) {
      return false;
    }
    ensureOverlay();
    fillTrack(anchors);
    document.querySelectorAll('.pv-thumb-hidden').forEach(function (el) {
      el.classList.remove('pv-thumb-hidden');
    });
    setCurrent(start);

    var it = items[index];
    var r0 = it.thumb.getBoundingClientRect();
    layoutAll();
    pointers = [];
    pinch = null;
    gesture = null;
    stopMomentum();
    setZoomAttr();

    state = 'opening';
    viewer.hidden = false;
    viewer.setAttribute('data-state', 'opening');
    viewer.removeAttribute('data-chrome');
    chromeShown = false;

    backdrop.style.transition = reducedMotion ? 'none' : 'opacity 0.36s ' + EASE;
    backdrop.style.opacity = '0';
    document.addEventListener('keydown', onKey);

    if (reducedMotion || r0.width <= 2) {
      it.img.style.transition = 'none';
      it.img.style.transform = 'translate3d(0, 0, 0) scale(1)';
      backdrop.style.opacity = '1';
      state = 'open';
      viewer.setAttribute('data-state', 'open');
      showChrome(true);
      return true;
    }

    var dx = r0.left - it.fit.left;
    var dy = r0.top - it.fit.top;
    var s = r0.width / it.fit.w;
    var pageRadius = window.getComputedStyle(it.thumb).borderRadius;
    it.img.style.transition = 'none';
    it.img.style.borderRadius = pageRadius;
    it.img.style.transform = 'translate3d(' + dx + 'px, ' + dy + 'px, 0) scale(' + s + ')';
    void it.img.offsetWidth;

    requestAnimationFrame(function () {
      if (state !== 'opening') return;
      it.img.style.transition = 'transform 0.36s ' + EASE + ', border-radius 0.36s ease';
      it.img.style.borderRadius = '0';
      it.img.style.transform = 'translate3d(0, 0, 0) scale(1)';
      backdrop.style.opacity = '1';
      clearTimeout(openTimer);
      openTimer = window.setTimeout(function () {
        if (state !== 'opening') return;
        state = 'open';
        viewer.setAttribute('data-state', 'open');
        showChrome(true);
      }, 370);
    });
    return true;
  }

  function showChrome(show) {
    chromeShown = show;
    if (!viewer) return;
    if (show) {
      viewer.setAttribute('data-chrome', 'show');
    } else {
      viewer.removeAttribute('data-chrome');
    }
  }

  function navigate(delta) {
    if (state !== 'open' || pinch) {
      return;
    }
    var next = index + delta;
    if (next < 0 || next >= items.length) {
      return;
    }
    stopMomentum();
    resetZoom(false);
    setCurrent(next);
    applyTrack(true, 0);
    resetImgTransform(items[index].img);
  }

  function resetImgTransform(img) {
    img.style.transition = '';
    img.style.transform = '';
    img.style.borderRadius = '0';
  }

  function isZoomed() {
    return zoom.s > 1.005;
  }

  function setZoomAttr() {
    if (viewer) {
      viewer.setAttribute('data-zoom', isZoomed() ? 'out' : 'in');
    }
  }

  function getPanBounds(s) {
    var it = items[index];
    if (!it || !it.fit) {
      return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    }
    var fit = it.fit;
    var sz = pvSize();
    var w = fit.w * s;
    var h = fit.h * s;
    var minX, maxX, minY, maxY;

    if (w <= sz.w) {
      minX = maxX = (sz.w - w) / 2 - fit.left;
    } else {
      minX = sz.w - w - fit.left;
      maxX = -fit.left;
    }

    if (h <= sz.h) {
      minY = maxY = (sz.h - h) / 2 - fit.top;
    } else {
      minY = sz.h - h - fit.top;
      maxY = -fit.top;
    }

    return { minX: minX, maxX: maxX, minY: minY, maxY: maxY };
  }

  function clampWithElastic(val, min, max, elastic) {
    if (val < min) {
      return elastic ? min - rubberBand(min - val, 140) : min;
    }
    if (val > max) {
      return elastic ? max + rubberBand(val - max, 140) : max;
    }
    return val;
  }

  function clampZoom(elastic) {
    var b = getPanBounds(zoom.s);
    zoom.tx = clampWithElastic(zoom.tx, b.minX, b.maxX, elastic);
    zoom.ty = clampWithElastic(zoom.ty, b.minY, b.maxY, elastic);
  }

  function applyZoom(animate) {
    var it = items[index];
    if (!it || !it.fit) {
      return;
    }
    it.img.style.transition = animate && !reducedMotion ? 'transform 0.28s ' + EASE : 'none';
    it.img.style.transform =
      'translate3d(' + zoom.tx + 'px, ' + zoom.ty + 'px, 0) scale(' + zoom.s + ')';
    setZoomAttr();
  }

  function resetZoom(animate) {
    stopMomentum();
    zoom.s = 1;
    zoom.tx = 0;
    zoom.ty = 0;
    var it = items[index];
    if (it && it.fit) {
      it.img.style.transition = animate && !reducedMotion ? 'transform 0.28s ' + EASE : 'none';
      it.img.style.transform = '';
      it.img.style.borderRadius = '0';
    }
    setZoomAttr();
  }

  function zoomTo(scale, cx, cy, animate) {
    var it = items[index];
    if (!it || !it.fit) return;
    var fit = it.fit;
    var lx = (cx - fit.left - zoom.tx) / zoom.s;
    var ly = (cy - fit.top - zoom.ty) / zoom.s;
    zoom.s = Math.min(MAX_ZOOM, Math.max(1, scale));
    zoom.tx = cx - fit.left - zoom.s * lx;
    zoom.ty = cy - fit.top - zoom.s * ly;
    clampZoom(false);
    applyZoom(animate !== false);
  }

  function toggleZoomAt(cx, cy) {
    stopMomentum();
    if (isZoomed()) {
      resetZoom(true);
    } else {
      zoomTo(TAP_ZOOM, cx, cy, true);
    }
  }

  function clearTapPending() {
    if (tapTimer) {
      clearTimeout(tapTimer);
      tapTimer = null;
    }
    lastTap = null;
  }

  function isPointOnImage(x, y) {
    var it = items[index];
    if (!it || !it.img) return false;
    var r = it.img.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  function handleTap(x, y, ts, pointerType) {
    var onImg = isPointOnImage(x, y);
    if (!onImg && !isZoomed()) {
      clearTapPending();
      dismissToCell();
      return;
    }
    if (pointerType === 'mouse') {
      if (onImg) {
        toggleZoomAt(x, y);
      }
      return;
    }
    if (
      lastTap &&
      ts - lastTap.t <= DBL_TAP_MS &&
      Math.abs(x - lastTap.x) < 42 &&
      Math.abs(y - lastTap.y) < 42
    ) {
      clearTapPending();
      if (isZoomed()) {
        resetZoom(true);
      } else {
        zoomTo(TAP_ZOOM, x, y, true);
      }
      return;
    }
    clearTapPending();
    lastTap = { x: x, y: y, t: ts };
    tapTimer = setTimeout(function () {
      tapTimer = null;
      showChrome(!chromeShown);
    }, DBL_TAP_MS);
  }

  function settleZoom() {
    if (state !== 'open' || !items[index]) {
      return;
    }
    if (zoom.s <= 1.02) {
      resetZoom(true);
    } else {
      clampZoom(false);
      applyZoom(true);
    }
  }

  function startPanMomentum(vx, vy) {
    stopMomentum();
    if (reducedMotion || (Math.abs(vx) < 0.15 && Math.abs(vy) < 0.15)) {
      settleZoom();
      return;
    }
    var lastT = performance.now();
    var curVx = vx * 16;
    var curVy = vy * 16;

    function step(now) {
      var dt = Math.min(32, Math.max(1, now - lastT));
      lastT = now;
      var decay = Math.pow(0.92, dt / 16);
      curVx *= decay;
      curVy *= decay;

      zoom.tx += curVx * (dt / 16);
      zoom.ty += curVy * (dt / 16);

      var b = getPanBounds(zoom.s);
      if (zoom.tx < b.minX) {
        zoom.tx = b.minX;
        curVx = 0;
      } else if (zoom.tx > b.maxX) {
        zoom.tx = b.maxX;
        curVx = 0;
      }
      if (zoom.ty < b.minY) {
        zoom.ty = b.minY;
        curVy = 0;
      } else if (zoom.ty > b.maxY) {
        zoom.ty = b.maxY;
        curVy = 0;
      }

      applyZoom(false);

      if (Math.abs(curVx) > 0.35 || Math.abs(curVy) > 0.35) {
        momentumRaf = requestAnimationFrame(step);
      } else {
        momentumRaf = 0;
      }
    }

    momentumRaf = requestAnimationFrame(step);
  }

  function pinchGeometry() {
    var a = pointers[0];
    var b = pointers[1];
    var dx = a.x - b.x;
    var dy = a.y - b.y;
    return {
      dist: Math.max(1, Math.sqrt(dx * dx + dy * dy)),
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2
    };
  }

  function startPinch() {
    stopMomentum();
    var g = pinchGeometry();
    var fit = items[index].fit;
    pinch = {
      dist0: g.dist,
      s0: zoom.s,
      localX: (g.x - fit.left - zoom.tx) / zoom.s,
      localY: (g.y - fit.top - zoom.ty) / zoom.s
    };
    items[index].img.style.transition = 'none';
  }

  function upsertPointer(e) {
    for (var i = 0; i < pointers.length; i++) {
      if (pointers[i].id === e.pointerId) {
        pointers[i].x = e.clientX;
        pointers[i].y = e.clientY;
        return;
      }
    }
    pointers.push({
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      type: e.pointerType || 'mouse'
    });
  }

  function removePointer(pid) {
    pointers = pointers.filter(function (p) {
      return p.id !== pid;
    });
  }

  function onWheel(e) {
    e.preventDefault();
    if (state !== 'open' || !items[index]) return;

    if (e.ctrlKey || e.metaKey) {
      stopMomentum();
      var factor = Math.exp(-e.deltaY * 0.01);
      var nextScale = Math.min(MAX_ZOOM, Math.max(1, zoom.s * factor));
      if (nextScale <= 1.01) {
        resetZoom(false);
      } else {
        zoomTo(nextScale, e.clientX, e.clientY, false);
      }
      return;
    }

    if (isZoomed()) {
      stopMomentum();
      zoom.tx -= e.deltaX;
      zoom.ty -= e.deltaY;
      clampZoom(false);
      applyZoom(false);
    }
  }

  function onPointerDown(e) {
    if (state === 'idle' || state === 'closing') {
      return;
    }
    if (e.target.closest && e.target.closest('.pv-nav, .pv-close')) {
      return;
    }

    /* Allow interrupting an opening transition cleanly */
    if (state === 'opening') {
      clearTimeout(openTimer);
      state = 'open';
      viewer.setAttribute('data-state', 'open');
      if (items[index]) {
        items[index].img.style.transition = 'none';
        items[index].img.style.transform = 'translate3d(0, 0, 0) scale(1)';
      }
      backdrop.style.transition = 'none';
      backdrop.style.opacity = '1';
      showChrome(true);
    }

    stopMomentum();
    upsertPointer(e);
    try {
      viewer.setPointerCapture(e.pointerId);
    } catch (err) {
      /* capture is best-effort */
    }

    if (pointers.length === 2) {
      clearTapPending();
      if (gesture) {
        if (gesture.axis === 'y') {
          springBack();
        } else if (gesture.axis === 'x') {
          applyTrack(true, 0);
        }
        gesture = null;
      }
      startPinch();
      return;
    }

    if (pointers.length > 2 || pinch) {
      return;
    }

    /* Capture mid-flight horizontal track offset if user grabs during slide */
    var trackBaseOffset = 0;
    if (!isZoomed()) {
      var tr = readTranslate(track);
      var expectedX = -index * pvSize().w;
      if (Math.abs(tr.x - expectedX) > 1) {
        trackBaseOffset = tr.x - expectedX;
        applyTrack(false, trackBaseOffset);
      }
    }

    gesture = {
      id: e.pointerId,
      pointerType: e.pointerType || 'mouse',
      x0: e.clientX,
      y0: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: e.timeStamp,
      vx: 0,
      vy: 0,
      axis: isZoomed() ? 'pan' : (Math.abs(trackBaseOffset) > 1 ? 'x' : null),
      baseOffset: trackBaseOffset,
      tx0: zoom.tx,
      ty0: zoom.ty,
      moved: false
    };
  }

  function onPointerMove(e) {
    var known = false;
    for (var i = 0; i < pointers.length; i++) {
      if (pointers[i].id === e.pointerId) {
        pointers[i].x = e.clientX;
        pointers[i].y = e.clientY;
        known = true;
        break;
      }
    }
    if (!known || state !== 'open') {
      return;
    }

    if (pinch && pointers.length >= 2) {
      var g = pinchGeometry();
      var s = Math.min(MAX_ZOOM, Math.max(0.85, pinch.s0 * g.dist / pinch.dist0));
      var fit = items[index].fit;
      zoom.s = s;
      zoom.tx = g.x - fit.left - s * pinch.localX;
      zoom.ty = g.y - fit.top - s * pinch.localY;
      clampZoom(true);
      applyZoom(false);
      return;
    }

    if (gesture === null || e.pointerId !== gesture.id) {
      return;
    }

    var dx = e.clientX - gesture.x0;
    var dy = e.clientY - gesture.y0;

    if (!gesture.moved && (Math.abs(dx) >= DRAG_SLOP || Math.abs(dy) >= DRAG_SLOP)) {
      gesture.moved = true;
    }

    var dt = e.timeStamp - gesture.lastT;
    if (dt > 0) {
      var vx = (e.clientX - gesture.lastX) / dt;
      var vy = (e.clientY - gesture.lastY) / dt;
      gesture.vx = gesture.vx * 0.6 + vx * 0.4;
      gesture.vy = gesture.vy * 0.6 + vy * 0.4;
      gesture.lastX = e.clientX;
      gesture.lastY = e.clientY;
      gesture.lastT = e.timeStamp;
    }

    if (gesture.axis === 'pan') {
      clearTapPending();
      zoom.tx = gesture.tx0 + dx;
      zoom.ty = gesture.ty0 + dy;
      clampZoom(true);
      applyZoom(false);
      return;
    }

    if (gesture.axis === null) {
      if (!gesture.moved) {
        return;
      }
      gesture.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      clearTapPending();
      if (gesture.axis === 'y') {
        items[index].img.style.transition = 'none';
        showChrome(false);
        backdrop.style.transition = 'none';
      } else if (gesture.axis === 'x') {
        track.style.transition = 'none';
      }
    }

    if (gesture.axis === 'x') {
      var off = dx + (gesture.baseOffset || 0);
      var vw = pvSize().w;
      if (index === 0 && off > 0) {
        off = rubberBand(off, vw * 0.45);
      } else if (index === items.length - 1 && off < 0) {
        off = rubberBand(off, vw * 0.45);
      }
      applyTrack(false, off);
    } else {
      var dyE = dy < 0 ? rubberBand(dy, pvSize().h * 0.25) : dy;
      var p = Math.min(1, Math.abs(dyE) / (pvSize().h * 0.45));
      var img = items[index].img;
      img.style.transform =
        'translate3d(' + dx + 'px, ' + dyE + 'px, 0) scale(' + (1 - 0.12 * p) + ')';
      img.style.borderRadius = (14 * p) + 'px';
      backdrop.style.opacity = String(1 - p * 0.9);
    }
  }

  function onPointerUp(e) {
    removePointer(e.pointerId);
    try {
      if (viewer && viewer.hasPointerCapture && viewer.hasPointerCapture(e.pointerId)) {
        viewer.releasePointerCapture(e.pointerId);
      }
    } catch (err) {
      /* ignore */
    }

    if (pinch) {
      if (pointers.length >= 2) {
        startPinch();
        return;
      }
      pinch = null;
      if (pointers.length === 1 && isZoomed()) {
        /* Seamless handoff from 2-finger pinch to 1-finger pan */
        var rem = pointers[0];
        clampZoom(false);
        applyZoom(false);
        gesture = {
          id: rem.id,
          pointerType: rem.type,
          x0: rem.x,
          y0: rem.y,
          lastX: rem.x,
          lastY: rem.y,
          lastT: e.timeStamp,
          vx: 0,
          vy: 0,
          axis: 'pan',
          baseOffset: 0,
          tx0: zoom.tx,
          ty0: zoom.ty,
          moved: true
        };
        return;
      }
      gesture = null;
      settleZoom();
      return;
    }

    if (gesture === null || e.pointerId !== gesture.id) {
      return;
    }

    var g = gesture;
    gesture = null;

    if (state !== 'open') {
      return;
    }

    if (g.axis === null || !g.moved) {
      if (g.axis === 'x') {
        applyTrack(true, 0);
      }
      if (e.type !== 'pointercancel') {
        handleTap(e.clientX, e.clientY, e.timeStamp, g.pointerType);
      }
      return;
    }

    if (g.axis === 'pan') {
      var b = getPanBounds(zoom.s);
      var outOfBounds =
        zoom.tx < b.minX || zoom.tx > b.maxX || zoom.ty < b.minY || zoom.ty > b.maxY;
      if (outOfBounds) {
        settleZoom();
      } else {
        startPanMomentum(g.vx, g.vy);
      }
      return;
    }

    var dx = e.clientX - g.x0 + (g.baseOffset || 0);
    var dy = e.clientY - g.y0;
    var szg = pvSize();

    if (g.axis === 'x') {
      var target = Math.abs(dx) > szg.w * 0.2 ||
        (Math.abs(dx) > 36 && Math.abs(g.vx) > 0.35)
        ? index + (dx < 0 ? 1 : -1)
        : index;
      target = Math.max(0, Math.min(items.length - 1, target));
      if (target !== index) {
        resetZoom(false);
      }
      setCurrent(target);
      applyTrack(true, 0);
    } else {
      var dyE = dy < 0 ? rubberBand(dy, szg.h * 0.25) : dy;
      var dismiss =
        dy > szg.h * 0.2 ||
        (dy > 36 && g.vy > 0.45) ||
        (dy < -szg.h * 0.22 && g.vy < -0.5);
      if (dismiss) {
        dismissToCell(dx, dyE);
      } else {
        springBack();
      }
    }
  }

  function springBack() {
    var it = items[index];
    if (!it) return;
    var img = it.img;
    img.style.transition = 'none';
    void img.offsetWidth;
    img.style.transition = reducedMotion
      ? 'none'
      : 'transform 0.32s ' + EASE + ', border-radius 0.32s ease';
    img.style.transform = 'translate3d(0, 0, 0) scale(1)';
    img.style.borderRadius = '0';
    backdrop.style.transition = 'none';
    void backdrop.offsetWidth;
    backdrop.style.transition = reducedMotion ? 'none' : 'opacity 0.32s ' + EASE;
    backdrop.style.opacity = '1';
    showChrome(true);
  }

  function dismissToCell(fromDX, fromDY) {
    if (state !== 'open' && state !== 'opening') {
      return;
    }
    clearTimeout(openTimer);
    stopMomentum();
    state = 'closing';
    viewer.setAttribute('data-state', 'closing');
    showChrome(false);
    if (isZoomed()) {
      resetZoom(false);
    }

    var it = items[index];
    if (!it) {
      closeDone();
      return;
    }

    var r0 = it.thumb.getBoundingClientRect();
    var img = it.img;
    var finished = false;

    function finish() {
      if (finished) return;
      finished = true;
      closeDone();
    }

    if (reducedMotion) {
      finish();
      return;
    }

    if (r0.width > 2 && r0.bottom > 0 && r0.top < window.innerHeight) {
      var dx = r0.left - it.fit.left;
      var dy = r0.top - it.fit.top;
      var s = r0.width / it.fit.w;
      var pageRadius = window.getComputedStyle(it.thumb).borderRadius;
      img.style.transition = 'transform 0.34s ' + EASE + ', border-radius 0.34s ease';
      img.style.borderRadius = pageRadius;
      img.style.transform = 'translate3d(' + dx + 'px, ' + dy + 'px, 0) scale(' + s + ')';
    } else {
      var ex = typeof fromDX === 'number' ? fromDX : 0;
      var ey = (typeof fromDY === 'number' ? fromDY : 0) + window.innerHeight * 0.25;
      img.style.transition = 'transform 0.28s ease-in, opacity 0.28s ease-in';
      img.style.transform = 'translate3d(' + ex + 'px, ' + ey + 'px, 0) scale(0.9)';
      img.style.opacity = '0';
    }

    backdrop.style.transition = 'opacity 0.34s ' + EASE;
    backdrop.style.opacity = '0';

    img.addEventListener('transitionend', function (ev) {
      if (ev.propertyName === 'transform') {
        finish();
      }
    });
    window.setTimeout(finish, 420);
  }

  function closeDone() {
    clearTimeout(openTimer);
    stopMomentum();
    state = 'idle';
    viewer.hidden = true;
    viewer.setAttribute('data-state', 'idle');
    showChrome(false);
    document.removeEventListener('keydown', onKey);
    revealThumb();
    track.innerHTML = '';
    items = [];
    gesture = null;
    pinch = null;
    pointers = [];
    clearTapPending();
    zoom.s = 1;
    zoom.tx = 0;
    zoom.ty = 0;
    if (viewer) {
      viewer.removeAttribute('data-zoom');
    }
    backdrop.style.opacity = '0';
  }

  function onKey(e) {
    if (state !== 'open') {
      if (e.key === 'Escape' && state === 'opening') {
        e.preventDefault();
        dismissToCell();
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      dismissToCell();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      navigate(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      navigate(1);
    }
  }

  function onResize() {
    if (state === 'open') {
      stopMomentum();
      layoutAll();
    }
  }

  document.addEventListener('click', function (e) {
    if (!e.target || !e.target.closest) {
      return;
    }
    var a = e.target.closest(SELECTOR);
    if (!a) {
      return;
    }
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    if (!a.querySelector('img')) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    openViewer(a);
  }, true);
})();
