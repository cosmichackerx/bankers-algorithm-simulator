/* Interactive Banker's Lifecycle State Diagram (5 oval states with curved transition arcs) */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var H = window.BankerHelpers;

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

  function bubbleWidth(label) {
    return Math.max(25, Math.min(44, String(label).length * 6.2 + 11));
  }

  function createStateDiagram(container) {
    var rafId = null;
    var lastTime = 0;
    var activeView = false;
    var state = { isPlaying: false, edgeActive: {}, edgeTokens: {} };

    container.innerHTML = '';
    var stage = document.createElement('div');
    stage.className = 'flow-stage st5-stage';
    container.appendChild(stage);

    var svg = el('svg', {
      viewBox: '0 0 760 278',
      class: 'st5-svg',
      role: 'img',
      'aria-label': 'Banker Algorithm Lifecycle State Diagram showing Pending, Claim Check, Safety Check, Granted Safe, and Wait Rollback states'
    }, stage);

    var defs = el('defs', null, svg);
    function addArrow(id, cls) {
      var m = el('marker', {
        id: id, viewBox: '0 0 10 10', refX: '8.2', refY: '5',
        markerWidth: '6.2', markerHeight: '6.2', orient: 'auto'
      }, defs);
      el('path', { d: 'M0 1 L9 5 L0 9 z', class: cls }, m);
    }
    addArrow('bst-arr-base', 'flow-arrow-base');
    addArrow('bst-arr-indigo', 'st5-arr-indigo');
    addArrow('bst-arr-ok', 'st5-arr-ok');
    addArrow('bst-arr-warn', 'st5-arr-warn');
    addArrow('bst-arr-danger', 'st5-arr-danger');

    var arcDefs = {
      claim: { d: 'M126 54 Q196 16 244 96', lx: 190, ly: 36, text: 'Submit', color: 'indigo' },
      check: { d: 'M306 100 Q380 56 454 100', lx: 380, ly: 70, text: 'Req ≤ Need & Avail', color: 'indigo' },
      grant: { d: 'M516 96 Q564 16 634 54', lx: 568, ly: 36, text: 'Safe / Release', color: 'ok' },
      unsafe: { d: 'M524 158 Q518 228 454 232', lx: 540, ly: 214, text: 'Unsafe / Rollback', color: 'danger' },
      skipWait: { d: 'M306 156 Q312 228 306 232', lx: 256, ly: 214, text: 'Skip / Wait', color: 'warn' },
      retry: { d: 'M306 232 Q220 226 122 114', lx: 185, ly: 202, text: 'Next Pass', color: 'warn' }
    };

    var arcsLayer = el('g', null, svg);
    var arcEls = {};
    Object.keys(arcDefs).forEach(function (k) {
      arcEls[k] = el('path', { d: arcDefs[k].d, class: 'st5-arc', 'marker-end': 'url(#bst-arr-base)' }, arcsLayer);
    });

    function drawState(cx, cy, rx, ry, title, cls) {
      var g = el('g', { class: 'st5-node ' + (cls || '') }, svg);
      var oval = el('ellipse', { cx: cx, cy: cy, rx: rx, ry: ry, class: 'st5-oval' }, g);
      var t = el('text', { x: cx, y: cy - 8, 'text-anchor': 'middle', class: 'st5-title' }, g);
      t.textContent = title;
      var subG = el('g', null, g);
      return { g: g, oval: oval, cx: cx, cy: cy, subG: subG };
    }

    var nPend = drawState(92, 82, 66, 33, 'Pending', 'is-pend');
    var nClaim = drawState(264, 128, 72, 35, 'Claim Check', 'is-claim');
    var nSafe = drawState(496, 128, 74, 35, 'Safety Check', 'is-safe');
    var nDone = drawState(668, 82, 68, 33, 'Granted / Safe', 'is-done');
    var nHold = drawState(380, 232, 84, 30, 'Wait / Rollback', 'is-hold');

    function renderNodeSub(node, text, badgeColor) {
      var g = node.subG;
      g.innerHTML = '';
      if (!badgeColor) {
        var et = el('text', { x: node.cx, y: node.cy + 12, 'text-anchor': 'middle', class: 'st5-sub' }, g);
        et.textContent = text;
        return;
      }
      var w = Math.max(36, text.length * 6.0 + 12);
      el('rect', { x: (node.cx - w / 2).toFixed(1), y: node.cy + 1, width: w.toFixed(1), height: 17, rx: 8.5, fill: badgeColor, class: 'st5-chip-rect' }, g);
      var bt = el('text', { x: node.cx, y: node.cy + 12.6, 'text-anchor': 'middle', class: 'st5-chip-txt' }, g);
      bt.textContent = text;
    }

    var labelsLayer = el('g', null, svg);
    var labelEls = {};
    Object.keys(arcDefs).forEach(function (k) {
      var def = arcDefs[k];
      var lg = el('g', { class: 'st5-lbl-g' }, labelsLayer);
      var pw = Math.max(54, def.text.length * 5.9 + 16);
      el('rect', { x: (def.lx - pw / 2).toFixed(1), y: (def.ly - 10).toFixed(1), width: pw.toFixed(1), height: 19, rx: 9.5, class: 'st5-lbl-pill' }, lg);
      var lt = el('text', { x: def.lx, y: def.ly + 2.8, 'text-anchor': 'middle', class: 'st5-lbl-txt' }, lg);
      lt.textContent = def.text;
      labelEls[k] = lg;
    });

    var tokenLayer = el('g', null, svg);
    var tokens = [];
    Object.keys(arcDefs).forEach(function (k) {
      var g = el('g', { opacity: '0' }, tokenLayer);
      var r = el('rect', { x: '-14', y: '-9', width: '28', height: '18', rx: '9', class: 'flow-token-rect' }, g);
      var t = el('text', { x: '0', y: '3.2', 'text-anchor': 'middle', class: 'flow-token-txt' }, g);
      t.textContent = 'P0';
      tokens.push({ edge: k, path: arcEls[k], g: g, r: r, t: t, progress: 0, speed: 0.45 });
    });

    function frame(now) {
      if (!activeView) { rafId = null; return; }
      var dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
      lastTime = now;
      tokens.forEach(function (tk) {
        var tok = state.edgeTokens[tk.edge];
        if (!state.isPlaying || !tok) { tk.g.setAttribute('opacity', '0'); return; }
        tk.progress = (tk.progress + dt * tk.speed) % 1;
        var len = tk.path.getTotalLength();
        var pt = tk.path.getPointAtLength(tk.progress * len);
        var w = bubbleWidth(tok.label);
        tk.r.setAttribute('x', (-w / 2).toFixed(1));
        tk.r.setAttribute('width', w.toFixed(1));
        tk.r.setAttribute('fill', tok.color);
        tk.t.textContent = tok.label;
        tk.g.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ')');
        tk.g.setAttribute('opacity', '1');
      });
      rafId = requestAnimationFrame(frame);
    }

    function ensureLoop() {
      if (activeView && !rafId) { lastTime = 0; rafId = requestAnimationFrame(frame); }
    }

    function clearVisuals() {
      Object.keys(arcDefs).forEach(function (k) {
        arcEls[k].setAttribute('class', 'st5-arc');
        arcEls[k].setAttribute('marker-end', 'url(#bst-arr-base)');
        labelEls[k].setAttribute('class', 'st5-lbl-g');
      });
      [nPend, nClaim, nSafe, nDone, nHold].forEach(function (nd) {
        nd.g.classList.remove('is-active', 'is-ok', 'is-warn', 'is-danger');
      });
    }

    function highlightEdge(k, color) {
      arcEls[k].classList.add('is-on', 'is-' + color);
      arcEls[k].setAttribute('marker-end', 'url(#bst-arr-' + color + ')');
      labelEls[k].classList.add('is-' + color);
    }

    function update(p) {
      state.isPlaying = Boolean(p.isPlaying);
      state.edgeTokens = {};
      clearVisuals();

      var pLbl = p.pid >= 0 ? 'P' + p.pid : 'SYS';
      var pCol = p.colorForProc(p.pid);
      var unfinished = (p.finish || []).filter(function (f) { return !f; }).length;
      renderNodeSub(nPend, unfinished + ' left', null);
      renderNodeSub(nClaim, p.pid >= 0 ? pLbl : 'idle', p.pid >= 0 ? pCol : null);
      renderNodeSub(nSafe, H.fmtVec(p.work || p.available), null);
      renderNodeSub(nDone, (p.safeSeq || []).length + ' safe', p.kind === 'safe' ? '#16a34a' : null);
      renderNodeSub(nHold, p.kind === 'rollback' ? 'rollback' : (p.kind === 'error' ? 'error' : 'waiting'), (p.kind === 'rollback' || p.kind === 'error') ? '#dc2626' : (p.kind === 'wait' ? '#d97706' : null));

      if (p.kind === 'start') {
        nPend.g.classList.add('is-active');
        highlightEdge('claim', 'indigo');
      } else if (p.kind === 'check_ok' || p.kind === 'tentative') {
        nClaim.g.classList.add('is-active');
        nSafe.g.classList.add('is-active');
        highlightEdge('claim', 'indigo');
        highlightEdge('check', 'indigo');
        state.edgeTokens.check = { label: pLbl, color: pCol };
      } else if (p.kind === 'run') {
        nSafe.g.classList.add('is-ok');
        nDone.g.classList.add('is-ok');
        highlightEdge('check', 'indigo');
        highlightEdge('grant', 'ok');
        state.edgeTokens.grant = { label: pLbl, color: '#16a34a' };
      } else if (p.kind === 'skip' || p.kind === 'wait') {
        nClaim.g.classList.add('is-warn');
        nHold.g.classList.add('is-warn');
        highlightEdge('skipWait', 'warn');
        highlightEdge('retry', 'warn');
        state.edgeTokens.retry = { label: pLbl, color: '#d97706' };
      } else if (p.kind === 'error') {
        nClaim.g.classList.add('is-danger');
        nHold.g.classList.add('is-danger');
        highlightEdge('skipWait', 'danger');
      } else if (p.kind === 'unsafe' || p.kind === 'rollback') {
        nSafe.g.classList.add('is-danger');
        nHold.g.classList.add('is-danger');
        highlightEdge('unsafe', 'danger');
        state.edgeTokens.unsafe = { label: pLbl, color: '#dc2626' };
      } else if (p.kind === 'safe') {
        nDone.g.classList.add('is-ok');
        highlightEdge('grant', 'ok');
      }

      if (!state.isPlaying) tokens.forEach(function (tk) { tk.g.setAttribute('opacity', '0'); });
      ensureLoop();
    }

    return {
      update: update,
      setActive: function (v) { activeView = Boolean(v); if (!activeView && rafId) { cancelAnimationFrame(rafId); rafId = null; } else ensureLoop(); },
      setPlaying: function (v) { state.isPlaying = Boolean(v); if (!v) tokens.forEach(function (tk) { tk.g.setAttribute('opacity', '0'); }); ensureLoop(); }
    };
  }

  window.createStateDiagram = createStateDiagram;
})();
