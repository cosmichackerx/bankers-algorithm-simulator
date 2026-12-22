/* Interactive draggable 8-node Banker's Algorithm pipeline canvas with Bézier wires, pan/zoom */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var H = window.BankerHelpers;
  var CANVAS_W = 1046;
  var CANVAS_H = 446;

  var DEFAULT_POS = {
    state: { x: 24, y: 28 },
    need: { x: 284, y: 28 },
    validator: { x: 544, y: 28 },
    work: { x: 804, y: 28 },
    scanner: { x: 804, y: 256 },
    release: { x: 544, y: 256 },
    hold: { x: 284, y: 256 },
    seq: { x: 24, y: 256 }
  };

  var EDGES = [
    { id: 'state-need', from: 'state', fp: 'right', to: 'need', tp: 'left', color: 'cyan' },
    { id: 'need-val', from: 'need', fp: 'right', to: 'validator', tp: 'left', color: 'indigo' },
    { id: 'val-work', from: 'validator', fp: 'right', to: 'work', tp: 'left', color: 'purple' },
    { id: 'work-scan', from: 'work', fp: 'bottom', to: 'scanner', tp: 'top', color: 'indigo' },
    { id: 'scan-rel', from: 'scanner', fp: 'left', to: 'release', tp: 'right', color: 'green' },
    { id: 'rel-work', from: 'release', fp: 'top', to: 'work', tp: 'bottom', color: 'green', loopback: true },
    { id: 'scan-hold', from: 'release', fp: 'left', to: 'hold', tp: 'right', color: 'amber' },
    { id: 'hold-seq', from: 'hold', fp: 'left', to: 'seq', tp: 'right', color: 'green' }
  ];

  var NODE_META = [
    { id: 'state', icon: '🏦', title: 'System State', tag: 'INPUT', tone: 'cyan', ports: ['right'] },
    { id: 'need', icon: '📐', title: 'Need Matrix', tag: 'MAX-AL', tone: 'indigo', ports: ['left', 'right'] },
    { id: 'validator', icon: '🛡', title: 'Req Validator', tag: 'CHECK', tone: 'purple', ports: ['left', 'right'] },
    { id: 'work', icon: '💼', title: 'Work Vector', tag: 'AVAIL', tone: 'indigo', ports: ['left', 'bottom'] },
    { id: 'scanner', icon: '🔍', title: 'Safety Scanner', tag: 'LOOP', tone: 'indigo', ports: ['top', 'left'] },
    { id: 'release', icon: '♻', title: 'Banker Release', tag: '+ALLOC', tone: 'green', ports: ['right', 'top', 'left'] },
    { id: 'hold', icon: '⏸', title: 'Rollback / Wait', tag: 'GUARD', tone: 'danger', ports: ['right', 'left'] },
    { id: 'seq', icon: '✅', title: 'Safe Sequence', tag: 'RESULT', tone: 'green', ports: ['right'] }
  ];

  function el(tag, attrs, parent) {
    var n = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, String(attrs[k]));
      }
    }
    if (parent) parent.appendChild(n);
    return n;
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function createPipelineCanvas(container) {
    var positions = {};
    var nodeEls = {};
    var wireEls = {};
    var tokens = [];
    var panX = 0, panY = 0, scale = 1;
    var rafId = null;
    var lastTime = 0;
    var isActiveTab = false;
    var state = { isPlaying: false, activeEdges: {}, edgeTokens: {} };

    container.innerHTML = '';
    var shell = document.createElement('div');
    shell.className = 'pl-shell';
    container.appendChild(shell);

    var toolbar = document.createElement('div');
    toolbar.className = 'pl-toolbar';
    toolbar.innerHTML =
      '<div class="pl-legend">' +
        '<span><i class="pl-lg-dot is-indigo"></i>check / scan</span>' +
        '<span><i class="pl-lg-dot is-green"></i>release / safe</span>' +
        '<span><i class="pl-lg-dot is-danger"></i>rollback / unsafe</span>' +
        '<span class="pl-hint">Drag nodes or canvas · Scroll to zoom</span>' +
      '</div>' +
      '<div class="pl-zoom-controls">' +
        '<button type="button" class="btn btn-soft pl-zbtn" data-act="out" aria-label="Zoom out">−</button>' +
        '<span class="pl-zoom-val" id="pl-zoom-val">100%</span>' +
        '<button type="button" class="btn btn-soft pl-zbtn" data-act="in" aria-label="Zoom in">+</button>' +
        '<button type="button" class="btn btn-ghost pl-zbtn" data-act="fit">Fit</button>' +
        '<button type="button" class="btn btn-ghost pl-zbtn" data-act="reset">Reset Layout</button>' +
      '</div>';
    shell.appendChild(toolbar);

    var viewport = document.createElement('div');
    viewport.className = 'pl-viewport';
    shell.appendChild(viewport);

    var canvas = document.createElement('div');
    canvas.className = 'pl-canvas';
    canvas.style.width = CANVAS_W + 'px';
    canvas.style.height = CANVAS_H + 'px';
    viewport.appendChild(canvas);

    var svg = el('svg', { class: 'pl-wires', viewBox: '0 0 ' + CANVAS_W + ' ' + CANVAS_H, width: String(CANVAS_W), height: String(CANVAS_H) }, canvas);
    var defs = el('defs', null, svg);
    [['base', 'pl-arr-base'], ['cyan', 'pl-arr-cyan'], ['indigo', 'pl-arr-indigo'], ['purple', 'pl-arr-purple'], ['danger', 'pl-arr-danger'], ['amber', 'pl-arr-amber'], ['green', 'pl-arr-green']].forEach(function (pair) {
      var m = el('marker', { id: 'bk-pl-arr-' + pair[0], viewBox: '0 0 10 10', refX: '8.2', refY: '5', markerWidth: '6.5', markerHeight: '6.5', orient: 'auto' }, defs);
      el('path', { d: 'M0 1 L9 5 L0 9 z', class: pair[1] }, m);
    });

    var baseWireG = el('g', null, svg);
    var flowWireG = el('g', null, svg);
    var tokenG = el('g', null, svg);

    EDGES.forEach(function (edge) {
      var base = el('path', { class: 'pl-wire-base' + (edge.loopback ? ' is-loopback' : ''), 'marker-end': 'url(#bk-pl-arr-base)' }, baseWireG);
      var flow = el('path', { class: 'pl-wire-flow is-' + edge.color + (edge.loopback ? ' is-loopback' : '') }, flowWireG);
      wireEls[edge.id] = { edge: edge, base: base, flow: flow };

      var tg = el('g', { opacity: '0' }, tokenG);
      var rect = el('rect', { x: '-14', y: '-10', width: '28', height: '20', rx: '10', class: 'pl-token-rect' + (edge.loopback ? ' is-loop' : '') }, tg);
      var txt = el('text', { x: '0', y: '3.5', 'text-anchor': 'middle', class: 'pl-token-txt' }, tg);
      txt.textContent = 'P0';
      tokens.push({ id: edge.id, path: base, g: tg, rect: rect, txt: txt, progress: 0, speed: 0.42 });
    });

    var nodesLayer = document.createElement('div');
    nodesLayer.className = 'pl-nodes';
    canvas.appendChild(nodesLayer);

    NODE_META.forEach(function (meta) {
      positions[meta.id] = { x: DEFAULT_POS[meta.id].x, y: DEFAULT_POS[meta.id].y };
      var card = document.createElement('div');
      card.className = 'pl-node tone-' + meta.tone;
      card.dataset.node = meta.id;
      card.innerHTML =
        meta.ports.map(function (pt) { return '<span class="pl-port pl-port-' + pt + '" aria-hidden="true"></span>'; }).join('') +
        '<div class="pl-node-head">' +
          '<div class="pl-node-title-wrap"><span class="pl-icon" aria-hidden="true">' + meta.icon + '</span><span class="pl-title">' + esc(meta.title) + '</span></div>' +
          '<span class="pl-tag">' + esc(meta.tag) + '</span>' +
        '</div>' +
        '<div class="pl-node-body"></div>';
      nodesLayer.appendChild(card);
      nodeEls[meta.id] = { el: card, body: card.querySelector('.pl-node-body') };

      // Node dragging
      card.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        e.stopPropagation();
        var startX = e.clientX, startY = e.clientY;
        var origX = positions[meta.id].x, origY = positions[meta.id].y;
        card.classList.add('is-dragging');
        card.setPointerCapture(e.pointerId);
        function onMove(ev) {
          positions[meta.id].x = origX + (ev.clientX - startX) / scale;
          positions[meta.id].y = origY + (ev.clientY - startY) / scale;
          layoutNodes();
          updateWires();
        }
        function onUp() {
          card.classList.remove('is-dragging');
          card.removeEventListener('pointermove', onMove);
          card.removeEventListener('pointerup', onUp);
        }
        card.addEventListener('pointermove', onMove);
        card.addEventListener('pointerup', onUp);
      });
    });

    function layoutNodes() {
      Object.keys(positions).forEach(function (id) {
        nodeEls[id].el.style.left = positions[id].x + 'px';
        nodeEls[id].el.style.top = positions[id].y + 'px';
      });
    }

    function portPos(id, side) {
      var nd = nodeEls[id].el;
      var x = positions[id].x;
      var y = positions[id].y;
      var w = nd.offsetWidth || 218;
      var h = nd.offsetHeight || 128;
      if (side === 'left') return { x: x, y: y + h / 2 };
      if (side === 'right') return { x: x + w, y: y + h / 2 };
      if (side === 'top') return { x: x + w / 2, y: y };
      return { x: x + w / 2, y: y + h };
    }

    function updateWires() {
      EDGES.forEach(function (edge) {
        var a = portPos(edge.from, edge.fp);
        var b = portPos(edge.to, edge.tp);
        var dx = b.x - a.x, dy = b.y - a.y;
        var c1x = a.x, c1y = a.y, c2x = b.x, c2y = b.y;
        if (edge.fp === 'right' || edge.fp === 'left') {
          var s = Math.max(46, Math.abs(dx) * 0.48);
          c1x += edge.fp === 'right' ? s : -s;
          c2x += edge.tp === 'left' ? -s : s;
        } else {
          var sy = Math.max(44, Math.abs(dy) * 0.48);
          c1y += edge.fp === 'bottom' ? sy : -sy;
          c2y += edge.tp === 'top' ? -sy : sy;
        }
        var d = 'M' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + ' C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ', ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ', ' + b.x.toFixed(1) + ' ' + b.y.toFixed(1);
        wireEls[edge.id].base.setAttribute('d', d);
        wireEls[edge.id].flow.setAttribute('d', d);
      });
    }

    var zoomVal = toolbar.querySelector('#pl-zoom-val');
    function applyTransform() {
      canvas.style.transform = 'translate(' + panX.toFixed(1) + 'px,' + panY.toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';
      zoomVal.textContent = Math.round(scale * 100) + '%';
    }

    function fitView() {
      var vw = viewport.clientWidth || 960;
      var vh = viewport.clientHeight || 460;
      scale = Math.max(0.45, Math.min(1.05, Math.min((vw - 32) / CANVAS_W, (vh - 28) / CANVAS_H)));
      panX = (vw - CANVAS_W * scale) / 2;
      panY = (vh - CANVAS_H * scale) / 2;
      applyTransform();
      updateWires();
    }

    // Canvas panning
    viewport.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.pl-node') || e.button !== 0) return;
      var sx = e.clientX, sy = e.clientY;
      var ox = panX, oy = panY;
      viewport.classList.add('is-panning');
      viewport.setPointerCapture(e.pointerId);
      function onMove(ev) {
        panX = ox + (ev.clientX - sx);
        panY = oy + (ev.clientY - sy);
        applyTransform();
      }
      function onUp() {
        viewport.classList.remove('is-panning');
        viewport.removeEventListener('pointermove', onMove);
        viewport.removeEventListener('pointerup', onUp);
      }
      viewport.addEventListener('pointermove', onMove);
      viewport.addEventListener('pointerup', onUp);
    });

    viewport.addEventListener('wheel', function (e) {
      e.preventDefault();
      var delta = e.deltaY < 0 ? 1.09 : 0.92;
      scale = Math.max(0.4, Math.min(1.8, scale * delta));
      applyTransform();
    }, { passive: false });

    toolbar.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var act = btn.dataset.act;
      if (act === 'in') { scale = Math.min(1.8, scale * 1.15); applyTransform(); }
      else if (act === 'out') { scale = Math.max(0.4, scale / 1.15); applyTransform(); }
      else if (act === 'fit') fitView();
      else if (act === 'reset') {
        Object.keys(DEFAULT_POS).forEach(function (k) { positions[k] = { x: DEFAULT_POS[k].x, y: DEFAULT_POS[k].y }; });
        layoutNodes();
        fitView();
      }
    });

    function animate(now) {
      if (!isActiveTab) { rafId = null; return; }
      var dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
      lastTime = now;
      tokens.forEach(function (tk) {
        var info = state.edgeTokens[tk.id];
        if (!state.isPlaying || !info) { tk.g.setAttribute('opacity', '0'); return; }
        tk.progress = (tk.progress + dt * tk.speed) % 1;
        var len = tk.path.getTotalLength();
        if (!len) return;
        var pt = tk.path.getPointAtLength(tk.progress * len);
        tk.rect.setAttribute('fill', info.color);
        tk.txt.textContent = info.label;
        tk.g.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ')');
        tk.g.setAttribute('opacity', '1');
      });
      rafId = requestAnimationFrame(animate);
    }

    function ensureLoop() {
      if (isActiveTab && !rafId) { lastTime = 0; rafId = requestAnimationFrame(animate); }
    }

    function update(p) {
      state.isPlaying = Boolean(p.isPlaying);
      var finish = p.finish || [];
      var doneCount = finish.filter(Boolean).length;
      var pct = finish.length ? Math.round((doneCount / finish.length) * 100) : 0;

      nodeEls.state.body.innerHTML =
        '<div class="pl-kv"><span>Processes</span><strong>' + finish.length + '</strong></div>' +
        '<div class="pl-kv"><span>Resources</span><strong>' + (p.available || []).length + '</strong></div>' +
        '<div class="pl-kv"><span>Available</span><strong>' + esc(H.fmtVec(p.available)) + '</strong></div>';

      nodeEls.need.body.innerHTML =
        '<div class="pl-sub">Computed as <code>Max − Allocation</code></div>' +
        '<div class="pl-kv"><span>Active</span><strong>' + (p.pid >= 0 ? 'P' + p.pid : 'All') + '</strong></div>' +
        '<div class="pl-kv"><span>Need[i]</span><strong>' + esc(p.needRow ? H.fmtVec(p.needRow) : '—') + '</strong></div>';

      nodeEls.validator.body.innerHTML =
        '<div class="pl-kv"><span>Mode</span><strong>' + esc(p.algo === 'request' ? 'Request' : 'Safety') + '</strong></div>' +
        '<div class="pl-kv"><span>Check</span><strong>' + esc(p.kind === 'error' ? '> Need!' : (p.kind === 'wait' ? '> Avail' : 'OK')) + '</strong></div>';

      nodeEls.work.body.innerHTML =
        '<div class="pl-kv"><span>Work</span><strong>' + esc(H.fmtVec(p.work || p.available)) + '</strong></div>' +
        '<div class="pl-meter"><span style="width:' + pct + '%"></span></div>' +
        '<div class="pl-sub">Finished: ' + doneCount + ' / ' + finish.length + '</div>';

      nodeEls.scanner.body.innerHTML =
        '<div class="pl-kv"><span>Pass</span><strong>#' + (p.pass || 0) + '</strong></div>' +
        '<div class="pl-kv"><span>Decision</span><strong>' + esc(p.kind.toUpperCase()) + '</strong></div>';

      nodeEls.release.body.innerHTML =
        '<div class="pl-kv"><span>Released</span><strong>' + esc(p.allocRow && p.kind === 'run' ? H.fmtVec(p.allocRow) : '—') + '</strong></div>' +
        '<div class="pl-sub">Returns held resources to Work</div>';

      nodeEls.hold.body.innerHTML =
        '<div class="pl-kv"><span>Skipped</span><strong>' + (p.skippedCount || 0) + '</strong></div>' +
        '<div class="pl-sub">' + esc(p.kind === 'rollback' ? 'State restored (unsafe)' : (p.kind === 'wait' ? 'Waiting for release' : 'No rollback triggered')) + '</div>';

      var chips = (p.safeSeq || []).map(function (id) {
        return '<span class="pl-chip" style="background:' + p.colorForProc(id) + '">P' + id + '</span>';
      }).join('');
      nodeEls.seq.body.innerHTML =
        '<div class="pl-chips">' + (chips || '<span class="pl-empty">empty</span>') + '</div>' +
        '<div class="pl-kv"><span>State</span><strong>' + esc(p.kind === 'safe' ? 'SAFE ✓' : (p.kind === 'unsafe' || p.kind === 'rollback' ? 'UNSAFE ✗' : 'Tracing')) + '</strong></div>';

      // Clear active states
      Object.keys(nodeEls).forEach(function (id) { nodeEls[id].el.classList.remove('is-live'); });
      Object.keys(wireEls).forEach(function (id) {
        wireEls[id].base.classList.remove('is-active');
        wireEls[id].flow.classList.remove('is-on');
      });
      state.edgeTokens = {};
      var pLbl = p.pid >= 0 ? 'P' + p.pid : 'SYS';
      var pCol = p.colorForProc(p.pid);

      function lit(edgeId, label, col) {
        wireEls[edgeId].base.classList.add('is-active');
        wireEls[edgeId].flow.classList.add('is-on');
        if (label) state.edgeTokens[edgeId] = { label: label, color: col };
      }

      if (p.kind === 'start') {
        nodeEls.state.el.classList.add('is-live');
        lit('state-need', 'ALL', '#06b6d4');
      } else if (p.kind === 'check_ok' || p.kind === 'tentative') {
        nodeEls.validator.el.classList.add('is-live');
        nodeEls.work.el.classList.add('is-live');
        lit('need-val', pLbl, pCol);
        lit('val-work', pLbl, pCol);
      } else if (p.kind === 'run') {
        nodeEls.scanner.el.classList.add('is-live');
        nodeEls.release.el.classList.add('is-live');
        nodeEls.work.el.classList.add('is-live');
        lit('work-scan', pLbl, pCol);
        lit('scan-rel', pLbl, '#16a34a');
        lit('rel-work', pLbl, '#16a34a');
      } else if (p.kind === 'skip' || p.kind === 'wait' || p.kind === 'error') {
        nodeEls.hold.el.classList.add('is-live');
        lit('scan-hold', pLbl, '#d97706');
      } else if (p.kind === 'rollback' || p.kind === 'unsafe') {
        nodeEls.hold.el.classList.add('is-live');
        lit('scan-hold', pLbl, '#dc2626');
      } else if (p.kind === 'safe') {
        nodeEls.seq.el.classList.add('is-live');
        lit('hold-seq', 'OK', '#16a34a');
      }

      if (!state.isPlaying) tokens.forEach(function (tk) { tk.g.setAttribute('opacity', '0'); });
      requestAnimationFrame(updateWires);
      ensureLoop();
    }

    layoutNodes();
    fitView();

    return {
      update: update,
      setActive: function (v) {
        isActiveTab = Boolean(v);
        if (isActiveTab) {
          requestAnimationFrame(function () { fitView(); ensureLoop(); });
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      },
      setPlaying: function (v) { state.isPlaying = Boolean(v); if (!v) tokens.forEach(function (tk) { tk.g.setAttribute('opacity', '0'); }); ensureLoop(); }
    };
  }

  window.createPipelineCanvas = createPipelineCanvas;
})();
