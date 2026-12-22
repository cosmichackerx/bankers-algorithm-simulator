/* Real-time isometric SVG Banker's Algorithm flow diagram with traveling process ID bubbles */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var H = window.BankerHelpers;

  function el(tag, attrs, parent) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) node.setAttribute(k, String(attrs[k]));
      }
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function bubbleWidth(label) {
    return Math.max(26, Math.min(44, String(label).length * 6.5 + 11));
  }

  function createFlowDiagram(container) {
    var rafId = null;
    var flowPlaying = true;
    var active = true;
    var lastTime = 0;
    var state = {
      mode: 'idle',
      isPlaying: false,
      procColor: '#4f46e5',
      pipeTokens: { request: [], bank: [], out: [], loopback: [] }
    };

    container.innerHTML = '';
    var stage = document.createElement('div');
    stage.className = 'flow-stage';
    container.appendChild(stage);

    var svg = el('svg', {
      viewBox: '0 0 760 226',
      class: 'flow-svg',
      role: 'img',
      'aria-label': 'Isometric Banker Algorithm flow from Processes to Safety Gate, Resource Bank, and Safe Sequence'
    }, stage);

    var defs = el('defs', null, svg);
    var pat = el('pattern', { id: 'bk-iso-grid', width: '28', height: '16', patternUnits: 'userSpaceOnUse' }, defs);
    el('path', { d: 'M0 8 L14 0 L28 8 L14 16 Z', fill: 'none', class: 'flow-grid-line' }, pat);
    var rad = el('radialGradient', { id: 'bk-grid-fade', cx: '50%', cy: '50%', r: '55%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '1' }, rad);
    el('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': '0' }, rad);
    var mask = el('mask', { id: 'bk-grid-mask' }, defs);
    el('rect', { x: '0', y: '0', width: '760', height: '226', fill: 'url(#bk-grid-fade)' }, mask);

    function addArrow(id, cls) {
      var m = el('marker', {
        id: id, viewBox: '0 0 10 10', refX: '8', refY: '5',
        markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse'
      }, defs);
      el('path', { d: 'M0 1 L9 5 L0 9 z', class: cls }, m);
    }
    addArrow('bk-arr-base', 'flow-arrow-base');
    addArrow('bk-arr-accent', 'flow-arrow-accent');
    addArrow('bk-arr-ok', 'flow-arrow-ok');
    addArrow('bk-arr-warn', 'flow-arrow-warn');
    addArrow('bk-arr-danger', 'flow-arrow-danger');

    el('rect', { x: '0', y: '0', width: '760', height: '226', fill: 'url(#bk-iso-grid)', mask: 'url(#bk-grid-mask)' }, svg);

    var paths = {
      request: el('path', { d: 'M162 94 L224 94', class: 'flow-pipe', 'marker-end': 'url(#bk-arr-base)' }, svg),
      bank: el('path', { d: 'M342 94 L405 94', class: 'flow-pipe', 'marker-end': 'url(#bk-arr-base)' }, svg),
      out: el('path', { d: 'M533 94 L596 94', class: 'flow-pipe', 'marker-end': 'url(#bk-arr-base)' }, svg),
      loopback: el('path', { d: 'M283 139 C283 200, 102 200, 102 139', class: 'flow-pipe flow-pipe-dash', 'marker-end': 'url(#bk-arr-warn)' }, svg)
    };

    function drawNode(cx, cy, w, h, d, cls, title, sub, badgeY) {
      var g = el('g', { class: 'flow-node ' + cls }, svg);
      var hw = w / 2, hh = h / 2;
      el('polygon', {
        points: [cx + ',' + (cy - hh + d + 5), (cx + hw + 5) + ',' + (cy + d + 5), cx + ',' + (cy + hh + d + 5), (cx - hw - 5) + ',' + (cy + d + 5)].join(' '),
        class: 'flow-halo'
      }, g);
      el('polygon', {
        points: [(cx - hw) + ',' + cy, cx + ',' + (cy + hh), cx + ',' + (cy + hh + d), (cx - hw) + ',' + (cy + d)].join(' '),
        class: 'flow-face-left'
      }, g);
      el('polygon', {
        points: [(cx + hw) + ',' + cy, cx + ',' + (cy + hh), cx + ',' + (cy + hh + d), (cx + hw) + ',' + (cy + d)].join(' '),
        class: 'flow-face-right'
      }, g);
      el('polygon', {
        points: [cx + ',' + (cy - hh), (cx + hw) + ',' + cy, cx + ',' + (cy + hh), (cx - hw) + ',' + cy].join(' '),
        class: 'flow-face-top'
      }, g);
      var mainText = el('text', { x: cx, y: cy - 2, 'text-anchor': 'middle', class: 'flow-node-title' }, g);
      mainText.textContent = title;
      var subText = el('text', { x: cx, y: cy + 12, 'text-anchor': 'middle', class: 'flow-node-sub' }, g);
      subText.textContent = sub;
      var chipsG = el('g', { class: 'flow-chips-group' }, g);
      return { g: g, cx: cx, badgeY: badgeY, mainText: mainText, subText: subText, chipsG: chipsG };
    }

    var nProc = drawNode(102, 88, 120, 62, 16, 'node-proc', 'Processes', 'Pending queue', 143);
    var nGate = drawNode(283, 88, 120, 62, 16, 'node-gate', 'Safety Gate', 'Need ≤ Work', 143);
    var nBank = drawNode(469, 88, 128, 62, 16, 'node-bank', 'Resource Bank', 'Work Vector', 143);
    var nOut = drawNode(658, 88, 124, 62, 16, 'node-out', 'Safe Sequence', 'Verified order', 143);

    var meterG = el('g', null, svg);
    var meterLbl = el('text', { x: '469', y: '202', 'text-anchor': 'middle', class: 'flow-meter-txt' }, meterG);
    meterLbl.textContent = 'Completed: 0 / 0';
    el('rect', { x: '394', y: '208', width: '150', height: '7', rx: '3.5', class: 'flow-meter-bg' }, meterG);
    var meterFill = el('rect', { x: '394', y: '208', width: '0', height: '7', rx: '3.5', class: 'flow-meter-fill' }, meterG);

    function renderPill(node, text, stroke, textCls) {
      var g = node.chipsG;
      g.innerHTML = '';
      var w = Math.max(76, text.length * 6.2 + 18);
      var r = el('rect', { x: (node.cx - w / 2).toFixed(1), y: node.badgeY, width: w.toFixed(1), height: 22, rx: 11, class: 'flow-status-pill' }, g);
      if (stroke) r.style.stroke = stroke;
      var t = el('text', { x: node.cx, y: node.badgeY + 14.5, 'text-anchor': 'middle', class: 'flow-status-txt ' + (textCls || '') }, g);
      t.textContent = text;
    }

    function renderProcChips(node, finish, activePid, colorFn) {
      var g = node.chipsG;
      g.innerHTML = '';
      var n = (finish || []).length;
      var maxShow = Math.min(6, n);
      var cw = 21, gap = 3;
      var totalW = maxShow * cw + (maxShow - 1) * gap;
      var sx = node.cx - totalW / 2;
      for (var i = 0; i < maxShow; i++) {
        var x = sx + i * (cw + gap);
        var done = finish[i];
        var cls = 'flow-chip-rect' + (done ? ' is-done-chip' : '') + (i === activePid ? ' is-now' : '');
        var rect = el('rect', { x: x.toFixed(1), y: node.badgeY, width: cw, height: 20, rx: 5, class: cls }, g);
        rect.setAttribute('fill', done ? '#16a34a' : colorFn(i));
        if (!done && i !== activePid) rect.setAttribute('fill-opacity', '0.78');
        var t = el('text', { x: (x + cw / 2).toFixed(1), y: node.badgeY + 13.5, 'text-anchor': 'middle', class: 'flow-chip-txt' }, g);
        t.textContent = 'P' + i;
      }
    }

    // Animated traveling tokens
    var tokenLayer = el('g', null, svg);
    var tokens = [];
    Object.keys(paths).forEach(function (k) {
      var g = el('g', { opacity: '0' }, tokenLayer);
      var r = el('rect', { x: '-15', y: '-9', width: '30', height: '18', rx: '9', class: 'flow-token-rect' }, g);
      var t = el('text', { x: '0', y: '3.2', 'text-anchor': 'middle', class: 'flow-token-txt' }, g);
      t.textContent = 'P0';
      tokens.push({ pipe: k, path: paths[k], g: g, r: r, t: t, progress: 0, speed: 0.45 });
    });

    function spawnFrame(now) {
      if (!active || !flowPlaying) { rafId = null; return; }
      var dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
      lastTime = now;

      tokens.forEach(function (tk) {
        var list = state.pipeTokens[tk.pipe] || [];
        if (!state.isPlaying || list.length === 0) {
          tk.g.setAttribute('opacity', '0');
          return;
        }
        tk.progress = (tk.progress + dt * tk.speed) % 1;
        var item = list[0];
        var len = tk.path.getTotalLength();
        var pt = tk.path.getPointAtLength(tk.progress * len);
        var w = bubbleWidth(item.label);
        tk.r.setAttribute('x', (-w / 2).toFixed(1));
        tk.r.setAttribute('width', w.toFixed(1));
        tk.r.setAttribute('fill', item.color);
        tk.t.textContent = item.label;
        tk.g.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ')');
        tk.g.setAttribute('opacity', '1');
      });

      rafId = requestAnimationFrame(spawnFrame);
    }

    function ensureLoop() {
      if (active && flowPlaying && !rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(spawnFrame);
      }
    }

    var footer = document.createElement('div');
    footer.className = 'flow-footer';
    footer.innerHTML =
      '<div class="flow-legend">' +
        '<span><i class="lg-dot lg-run"></i>safe / release</span>' +
        '<span><i class="lg-dot lg-skip"></i>skip / wait</span>' +
        '<span><i class="lg-dot lg-bad"></i>unsafe / error</span>' +
        '<span><i class="lg-dot lg-req"></i>check / alloc</span>' +
      '</div>' +
      '<button type="button" class="flow-toggle-btn" aria-pressed="true">Pause Anim</button>';
    stage.parentNode.appendChild(footer);
    var toggleBtn = footer.querySelector('.flow-toggle-btn');
    toggleBtn.addEventListener('click', function () {
      flowPlaying = !flowPlaying;
      toggleBtn.setAttribute('aria-pressed', flowPlaying ? 'true' : 'false');
      toggleBtn.textContent = flowPlaying ? 'Pause Anim' : 'Resume Anim';
      if (!flowPlaying) {
        tokens.forEach(function (tk) { tk.g.setAttribute('opacity', '0'); });
      }
      ensureLoop();
    });

    function clearPipeClasses() {
      Object.keys(paths).forEach(function (k) {
        paths[k].classList.remove('is-on', 'is-ok', 'is-warn', 'is-danger');
        paths[k].setAttribute('marker-end', k === 'loopback' ? 'url(#bk-arr-warn)' : 'url(#bk-arr-base)');
      });
      [nProc, nGate, nBank, nOut].forEach(function (nd) {
        nd.g.classList.remove('is-active', 'is-ok', 'is-warn', 'is-danger');
      });
    }

    function update(p) {
      state.isPlaying = Boolean(p.isPlaying);
      state.mode = p.kind;
      state.pipeTokens = { request: [], bank: [], out: [], loopback: [] };
      clearPipeClasses();

      var finish = p.finish || [];
      var doneCount = finish.filter(Boolean).length;
      var totalN = finish.length || 1;
      var pct = Math.round((doneCount / totalN) * 100);
      meterLbl.textContent = 'Finished: ' + doneCount + ' / ' + finish.length + ' (' + pct + '%)';
      meterFill.setAttribute('width', String((150 * doneCount) / totalN));
      meterFill.setAttribute('class', 'flow-meter-fill ' + (p.kind === 'unsafe' || p.kind === 'rollback' || p.kind === 'error' ? 'is-low' : (doneCount === totalN ? 'is-hi' : 'is-mid')));

      renderProcChips(nProc, finish, p.pid, p.colorForProc);
      renderPill(nBank, 'Work ' + H.fmtVec(p.work || p.available), null);

      var pLbl = p.pid >= 0 ? 'P' + p.pid : 'SYS';
      var pCol = p.colorForProc(p.pid);

      if (p.kind === 'start') {
        nProc.g.classList.add('is-active');
        nBank.g.classList.add('is-active');
        renderPill(nGate, 'Ready', 'var(--accent)');
        renderPill(nOut, H.fmtSeq(p.safeSeq), null);
      } else if (p.kind === 'run') {
        nProc.g.classList.add('is-active');
        nGate.g.classList.add('is-ok');
        nBank.g.classList.add('is-ok');
        nOut.g.classList.add('is-ok');
        paths.request.classList.add('is-on');
        paths.request.setAttribute('marker-end', 'url(#bk-arr-accent)');
        paths.bank.classList.add('is-ok');
        paths.bank.setAttribute('marker-end', 'url(#bk-arr-ok)');
        paths.out.classList.add('is-ok');
        paths.out.setAttribute('marker-end', 'url(#bk-arr-ok)');
        renderPill(nGate, 'Need ≤ Work ✓', 'var(--ok)');
        renderPill(nOut, H.fmtSeq(p.safeSeq), 'var(--ok)');
        state.pipeTokens.request = [{ label: pLbl, color: pCol }];
        state.pipeTokens.bank = [{ label: pLbl, color: '#16a34a' }];
        state.pipeTokens.out = [{ label: pLbl, color: '#16a34a' }];
      } else if (p.kind === 'skip') {
        nGate.g.classList.add('is-warn');
        paths.request.classList.add('is-on');
        paths.request.setAttribute('marker-end', 'url(#bk-arr-accent)');
        paths.loopback.classList.add('is-warn');
        renderPill(nGate, 'Need > Work', 'var(--warn)');
        renderPill(nOut, H.fmtSeq(p.safeSeq), null);
        state.pipeTokens.loopback = [{ label: pLbl, color: '#d97706' }];
      } else if (p.kind === 'check_ok' || p.kind === 'tentative') {
        nGate.g.classList.add('is-active');
        nBank.g.classList.add('is-active');
        paths.request.classList.add('is-on');
        paths.request.setAttribute('marker-end', 'url(#bk-arr-accent)');
        paths.bank.classList.add('is-on');
        paths.bank.setAttribute('marker-end', 'url(#bk-arr-accent)');
        renderPill(nGate, p.kind === 'tentative' ? 'Pretend Alloc' : 'Check OK ✓', 'var(--accent)');
        renderPill(nOut, 'Testing...', null);
        state.pipeTokens.bank = [{ label: pLbl, color: pCol }];
      } else if (p.kind === 'wait') {
        nGate.g.classList.add('is-warn');
        paths.loopback.classList.add('is-warn');
        renderPill(nGate, 'Req > Avail', 'var(--warn)');
        renderPill(nOut, 'WAIT', 'var(--warn)');
        state.pipeTokens.loopback = [{ label: pLbl, color: '#d97706' }];
      } else if (p.kind === 'error') {
        nGate.g.classList.add('is-danger');
        nOut.g.classList.add('is-danger');
        paths.request.classList.add('is-danger');
        paths.request.setAttribute('marker-end', 'url(#bk-arr-danger)');
        renderPill(nGate, 'Req > Need!', 'var(--danger)');
        renderPill(nOut, 'ERROR', 'var(--danger)');
      } else if (p.kind === 'safe') {
        nBank.g.classList.add('is-ok');
        nOut.g.classList.add('is-ok');
        paths.out.classList.add('is-ok');
        paths.out.setAttribute('marker-end', 'url(#bk-arr-ok)');
        renderPill(nGate, 'All Passed ✓', 'var(--ok)');
        renderPill(nOut, 'SAFE ✓', 'var(--ok)');
      } else if (p.kind === 'unsafe' || p.kind === 'rollback') {
        nGate.g.classList.add('is-danger');
        nOut.g.classList.add('is-danger');
        paths.loopback.classList.add('is-danger');
        paths.loopback.setAttribute('marker-end', 'url(#bk-arr-danger)');
        renderPill(nGate, 'No Progress!', 'var(--danger)');
        renderPill(nOut, p.kind === 'rollback' ? 'ROLLBACK' : 'UNSAFE', 'var(--danger)');
        state.pipeTokens.loopback = [{ label: pLbl, color: '#dc2626' }];
      }

      if (!state.isPlaying) {
        tokens.forEach(function (tk) { tk.g.setAttribute('opacity', '0'); });
      }
      ensureLoop();
    }

    return {
      update: update,
      setActive: function (v) { active = Boolean(v); if (!active && rafId) { cancelAnimationFrame(rafId); rafId = null; } else ensureLoop(); },
      setPlaying: function (v) { state.isPlaying = Boolean(v); if (!v) tokens.forEach(function (tk) { tk.g.setAttribute('opacity', '0'); }); ensureLoop(); }
    };
  }

  window.createFlowDiagram = createFlowDiagram;
})();
