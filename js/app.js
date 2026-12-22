(function () {
  'use strict';

  var H = window.BankerHelpers;

  function cloneState(st) {
    return {
      allocation: H.cloneMat(st.allocation),
      max: H.cloneMat(st.max),
      available: H.cloneVec(st.available)
    };
  }

  var state = cloneState(BankerSim.presets.textbook.state);
  var reqPid = BankerSim.presets.textbook.reqPid;
  var reqVec = BankerSim.presets.textbook.reqVec.slice();

  var tabMode = 'safety';     // 'safety' | 'request' | 'sequences' | 'pipeline' | 'help'
  var lastSimAlgo = 'safety'; // 'safety' | 'request'
  var flowMode = 'flow';      // 'flow' | 'state5'
  var sim = null;
  var stepIdx = 0;
  var lang = 'pseudo';
  var showLiveValues = true;
  var timer = null;
  var speeds = [1, 2, 0.5];
  var speedIdx = 0;

  var $ = function (id) { return document.getElementById(id); };
  var simView = $('sim-view');
  var seqView = $('sequences-view');
  var pipelineView = $('pipeline-view');
  var guiView = $('gui-view');
  var helpView = $('help-view');

  var procCountSel = $('proc-count');
  var resCountSel = $('res-count');
  var presetSel = $('preset-select');
  var btnRandom = $('btn-random');
  var btnApply = $('btn-apply');
  var reqBar = $('req-bar');
  var reqPidSel = $('req-pid');
  var reqInputs = $('req-inputs');
  var btnTestReq = $('btn-test-req');
  var btnCommitReq = $('btn-commit-req');
  var inputError = $('input-error');

  var btnPrev = $('btn-prev');
  var btnPlay = $('btn-play');
  var playIcon = $('play-icon');
  var playText = $('play-text');
  var btnNext = $('btn-next');
  var btnReset = $('btn-reset');
  var btnSpeed = $('btn-speed');
  var stepDots = $('step-dots');
  var stepLabel = $('step-label');

  var plPrev = $('pl-prev');
  var plPlay = $('pl-play');
  var plPlayIcon = $('pl-play-icon');
  var plPlayText = $('pl-play-text');
  var plNext = $('pl-next');
  var plReset = $('pl-reset');
  var plStoryBadge = $('pl-story-badge');
  var plStoryTitle = $('pl-story-title');
  var plPassTag = $('pl-pass-tag');
  var plStepLabel = $('pl-step-label');
  var plAlgoSel = $('pl-algo-sel');

  var storyCard = document.querySelector('.story-card');
  var storyBadge = $('story-badge');
  var storyTitle = $('story-title');
  var passTag = $('pass-tag');
  var storyDesc = $('story-desc');
  var storyMath = $('story-math');

  var matrixHead = $('matrix-head');
  var matrixBody = $('matrix-body');
  var availEditor = $('avail-editor');
  var workDisplay = $('work-display');
  var totalDisplay = $('total-display');

  var traceOrderStrip = $('trace-order-strip');
  var traceBody = $('trace-body');
  var traceHint = $('trace-hint');

  var statState = $('stat-state');
  var statSeq = $('stat-seq');
  var statPasses = $('stat-passes');
  var statSkips = $('stat-skips');

  var codeBody = $('code-body');
  var varsBar = $('vars-bar');
  var btnLiveVals = $('btn-live-vals');
  var btnCopy = $('btn-copy');
  var seqSummary = $('seq-summary');
  var seqGrid = $('seq-grid');

  var flowMount = $('flow-mount');
  var state5Mount = $('state5-mount');
  var flowDiagram = window.createFlowDiagram ? window.createFlowDiagram(flowMount) : null;
  var stateDiagram = window.createStateDiagram ? window.createStateDiagram(state5Mount) : null;
  var pipelineCanvas = window.createPipelineCanvas ? window.createPipelineCanvas($('pipeline-mount')) : null;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function activeAlgo() {
    if (tabMode === 'pipeline' || tabMode === 'sequences' || tabMode === 'gui' || tabMode === 'help') return lastSimAlgo;
    return tabMode;
  }

  /* Two-state dark mode toggle following modern color-scheme pattern */
  (function initTheme() {
    var meta = document.querySelector('meta[name="color-scheme"]');
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    $('theme-toggle').addEventListener('click', function () {
      var saved = null;
      try { saved = localStorage.getItem('bk-color-scheme'); } catch (e) {}
      var rendered = (saved === 'light' || saved === 'dark') ? saved : (mq.matches ? 'dark' : 'light');
      var target = rendered === 'dark' ? 'light' : 'dark';
      var store = target === (mq.matches ? 'dark' : 'light') ? null : target;
      try {
        if (store) localStorage.setItem('bk-color-scheme', store);
        else localStorage.removeItem('bk-color-scheme');
      } catch (e) {}
      meta.content = store || 'light dark';
    });
    window.addEventListener('storage', function (e) {
      if (e.key === 'bk-color-scheme') meta.content = e.newValue || 'light dark';
    });
  })();

  /* Copy helper with fallback for file:// */
  function copyText(text, btnEl, defaultLabel) {
    var label = defaultLabel || 'Copy';
    function flash() {
      btnEl.textContent = 'Copied!';
      setTimeout(function () { btnEl.textContent = label; }, 1200);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(flash).catch(fallback);
    } else {
      fallback();
    }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        flash();
      } catch (e) {}
    }
  }

  /* Resize matrices cleanly when user changes n or m */
  function resizeMatrices(newN, newM) {
    var n = Math.max(2, Math.min(6, Number(newN) || 5));
    var m = Math.max(2, Math.min(4, Number(newM) || 3));
    var alloc = [];
    var max = [];
    for (var i = 0; i < n; i++) {
      var aRow = [];
      var mRow = [];
      for (var j = 0; j < m; j++) {
        var aVal = (state.allocation[i] && state.allocation[i][j] != null) ? state.allocation[i][j] : 0;
        var mVal = (state.max[i] && state.max[i][j] != null) ? state.max[i][j] : Math.max(aVal, 2);
        aRow.push(aVal);
        mRow.push(Math.max(aVal, mVal));
      }
      alloc.push(aRow);
      max.push(mRow);
    }
    var avail = [];
    for (var k = 0; k < m; k++) {
      avail.push(state.available[k] != null ? state.available[k] : 2);
    }
    state = { allocation: alloc, max: max, available: avail };
    reqPid = Math.min(reqPid, n - 1);
    while (reqVec.length < m) reqVec.push(0);
    reqVec = reqVec.slice(0, m);
    rebuild();
  }

  /* Render Request Controls */
  function renderRequestControls() {
    var n = state.allocation.length;
    var m = state.available.length;
    var rNames = H.resourceLabels(m);

    reqPidSel.innerHTML = '';
    for (var i = 0; i < n; i++) {
      var opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = 'P' + i;
      if (i === reqPid) opt.selected = true;
      reqPidSel.appendChild(opt);
    }

    reqInputs.innerHTML = rNames.map(function (rn, j) {
      return '<label class="req-cell-wrap">' + rn +
        '<input type="number" class="req-num" min="0" max="99" data-rj="' + j + '" value="' + (reqVec[j] || 0) + '" aria-label="Request units for resource ' + rn + '">' +
        '</label>';
    }).join('');
  }

  /* Render Editable Matrix Table */
  function renderMatrices(step) {
    var n = state.allocation.length;
    var m = state.available.length;
    var rNames = H.resourceLabels(m);
    var shownAlloc = (step && step.allocation) ? step.allocation : state.allocation;
    var shownMax = (step && step.max) ? step.max : state.max;
    var shownNeed = (step && step.need) ? step.need : H.computeNeed(shownAlloc, shownMax);
    var shownAvail = (step && step.available) ? step.available : state.available;
    var shownWork = (step && step.work) ? step.work : shownAvail;
    var shownTotal = H.computeTotal(state.allocation, state.available);
    var finish = step ? step.finish : new Array(n).fill(false);

    var topRow = '<tr class="grp-head">' +
      '<th rowspan="2">Proc</th>' +
      '<th colspan="' + m + '" class="grp-alloc">Allocation</th>' +
      '<th colspan="' + m + '" class="grp-max">Max</th>' +
      '<th colspan="' + m + '" class="grp-need">Need (Auto)</th>' +
      '<th rowspan="2" class="grp-stat">Finish</th>' +
      '</tr>';
    var subRow = '<tr>' +
      rNames.map(function (rn) { return '<th>' + rn + '</th>'; }).join('') +
      rNames.map(function (rn) { return '<th>' + rn + '</th>'; }).join('') +
      rNames.map(function (rn) { return '<th>' + rn + '</th>'; }).join('') +
      '</tr>';
    matrixHead.innerHTML = topRow + subRow;

    var rows = [];
    for (var i = 0; i < n; i++) {
      var cls = '';
      if (step && step.pid === i) {
        if (step.kind === 'run') cls = 'is-done';
        else if (step.kind === 'skip' || step.kind === 'wait') cls = 'is-skip';
        else if (step.kind === 'error' || step.kind === 'rollback') cls = 'is-error';
        else cls = 'is-active';
      } else if (finish[i]) {
        cls = 'is-done';
      }

      var aCells = '';
      var mCells = '';
      var nCells = '';
      for (var j = 0; j < m; j++) {
        var invalid = state.allocation[i][j] > state.max[i][j];
        var nd = shownNeed[i][j];
        var ndCls = nd < 0 ? 'need-val is-bad' : ((step && step.pid === i && step.workBefore && nd <= step.workBefore[j]) ? 'need-val is-ok' : (step && step.pid === i && step.workBefore && nd > step.workBefore[j] ? 'need-val is-bad' : 'need-val'));
        aCells += '<td><input type="number" min="0" max="99" class="mat-in' + (invalid ? ' is-invalid' : '') + '" data-mat="alloc" data-i="' + i + '" data-j="' + j + '" value="' + state.allocation[i][j] + '" aria-label="Allocation P' + i + ' ' + rNames[j] + '"></td>';
        mCells += '<td><input type="number" min="0" max="99" class="mat-in' + (invalid ? ' is-invalid' : '') + '" data-mat="max" data-i="' + i + '" data-j="' + j + '" value="' + state.max[i][j] + '" aria-label="Max P' + i + ' ' + rNames[j] + '"></td>';
        nCells += '<td><span class="' + ndCls + '">' + nd + '</span></td>';
      }
      var fCell = '<td><span class="fin-pill ' + (finish[i] ? 'is-t' : 'is-f') + '">' + (finish[i] ? 'True' : 'False') + '</span></td>';
      rows.push('<tr class="' + cls + '"><th class="row-pid">P' + i + '</th>' + aCells + mCells + nCells + fCell + '</tr>');
    }
    matrixBody.innerHTML = rows.join('');

    availEditor.innerHTML = '<span class="vec-lbl">Available:</span>' + rNames.map(function (rn, j) {
      return '<span>' + rn + '</span><input type="number" min="0" max="99" class="avail-in" data-aj="' + j + '" value="' + state.available[j] + '" aria-label="Available resource ' + rn + '">';
    }).join('');

    workDisplay.innerHTML = '<span class="vec-lbl">Work:</span><strong>' + esc(H.fmtVec(shownWork)) + '</strong>';
    totalDisplay.innerHTML = '<span class="vec-lbl">Total:</span><strong>' + esc(H.fmtVec(shownTotal)) + '</strong>';
  }

  /* Render All Safe Sequences Tab */
  function renderSequences() {
    var v = H.validateSystem(state);
    if (!v.ok) {
      seqSummary.textContent = v.error;
      seqGrid.innerHTML = '';
      return;
    }
    var res = BankerSim.findAllSafeSequences(state, 60);
    if (!res.isSafe) {
      seqSummary.textContent = 'UNSAFE SYSTEM — Zero (0) valid safe sequences exist for the current matrices.';
      seqGrid.innerHTML = '<div class="seq-card"><span class="seq-idx">No Safe Path</span><span class="muted">Increase Available resources or reduce Max claims to avoid deadlock.</span></div>';
      return;
    }
    seqSummary.textContent = res.truncated
      ? 'Showing the first ' + res.count + ' valid safe sequences (more exist).'
      : 'Found ' + res.count + ' valid safe execution sequence(s). Sequence #1 matches the Safety Check tab scan order.';
    seqGrid.innerHTML = res.sequences.map(function (seq, idx) {
      var chips = seq.map(function (pid, k) {
        return '<span class="seq-p" style="background:' + BankerPresenter.colorForProc(pid) + '">P' + pid + '</span>' +
          (k < seq.length - 1 ? '<span class="seq-arr">→</span>' : '');
      }).join('');
      return '<div class="seq-card' + (idx === 0 ? ' is-primary' : '') + '">' +
        '<span class="seq-idx">Sequence #' + (idx + 1) + (idx === 0 ? ' · Primary' : '') + '</span>' +
        '<div class="seq-chips">' + chips + '</div>' +
        '</div>';
    }).join('');
  }

  /* Render Step Strip & Execution Trace Table */
  function renderShell() {
    if (!sim || !sim.steps.length) {
      traceOrderStrip.innerHTML = '';
      traceBody.innerHTML = '';
      stepDots.innerHTML = '';
      return;
    }

    traceHint.textContent = activeAlgo() === 'request' ? 'Resource-Request + Safety Check' : 'Safety Algorithm (Need ≤ Work)';

    traceOrderStrip.innerHTML = sim.trace.map(function (tr) {
      return '<button type="button" class="trace-pill is-' + tr.status + '" data-step="' + tr.stepIdx + '" title="Jump to Step ' + tr.stepNum + '">' +
        '<span class="tp-step">#' + tr.stepNum + '</span>' +
        '<strong class="tp-proc">P' + tr.pid + '</strong>' +
        '</button>';
    }).join('');

    traceBody.innerHTML = sim.trace.map(function (tr) {
      var lbl = tr.status === 'run' ? 'RUN' :
                tr.status === 'skip' ? 'SKIP' :
                tr.status === 'check_ok' ? 'OK ✓' :
                tr.status === 'tentative' ? 'TEMP' :
                tr.status === 'wait' ? 'WAIT' : 'ERROR';
      return '<tr data-step="' + tr.stepIdx + '">' +
        '<td class="trace-mono"><strong>#' + tr.stepNum + '</strong></td>' +
        '<td class="trace-mono">' + (tr.pass || '—') + '</td>' +
        '<td class="trace-mono"><strong>P' + tr.pid + '</strong></td>' +
        '<td class="trace-mono">' + esc(tr.needRowStr) + '</td>' +
        '<td class="trace-mono">' + esc(tr.workBeforeStr) + '</td>' +
        '<td><span class="tr-badge is-' + tr.status + '">' + lbl + '</span></td>' +
        '<td class="trace-action">' + esc(tr.action) + '</td>' +
        '<td class="trace-mono">' + esc(tr.workAfterStr) + '</td>' +
        '</tr>';
    }).join('');

    stepDots.innerHTML = sim.steps.map(function (s, i) {
      return '<button type="button" class="step-dot is-' + s.kind + '" data-s="' + i + '" aria-label="Step ' + i + ': ' + esc(s.title) + '" title="' + esc(s.title) + '"></button>';
    }).join('');
  }

  /* Synchronized Code Panel (+ live inline values) */
  function renderCode(step, prevStep) {
    var algo = activeAlgo();
    var tpl = BANKER_CODE[algo][lang];
    var codeKey = step ? step.codeKey : null;
    var activeLines = (codeKey && tpl.map[codeKey]) ? tpl.map[codeKey] : [];
    var liveMap = (showLiveValues && step && window.BankerCodeValues)
      ? window.BankerCodeValues.forStep(algo, lang, step)
      : {};

    codeBody.innerHTML = tpl.lines.map(function (line, i) {
      var ln = i + 1;
      var on = activeLines.indexOf(ln) >= 0;
      var valTxt = liveMap[ln];
      var valHtml = valTxt != null ? ' <span class="c-live" aria-label="live value">→ ' + esc(valTxt) + '</span>' : '';
      return '<span class="c-line' + (on ? ' is-on' : '') + '">' +
        '<span class="c-ln">' + ln + '</span>' +
        '<span class="c-code">' + highlightLine(line, lang) + valHtml + '</span>' +
        '</span>';
    }).join('');

    if (!step) { varsBar.innerHTML = ''; return; }
    var varList = window.BankerCodeValues.varsForStep(step);
    var prevList = prevStep ? window.BankerCodeValues.varsForStep(prevStep) : [];
    var prevMap = {};
    prevList.forEach(function (it) { prevMap[it.key] = String(it.val); });

    varsBar.innerHTML = varList.map(function (it) {
      var chg = prevStep && prevMap[it.key] !== String(it.val);
      var cls = 'v-pair' + (chg ? ' is-chg' : '') + (it.isVec ? ' is-vec' : '') + (it.isGood ? ' is-good' : '') + (it.isBad ? ' is-bad' : '') + (it.isWarn ? ' is-warn' : '');
      return '<span class="' + cls + '">' + esc(it.key) + ' =<strong>' + esc(it.val) + '</strong></span>';
    }).join('');
  }

  /* Render Active Step */
  function renderStep() {
    if (!sim || !sim.steps.length) return;
    var s = sim.steps[stepIdx];
    var prev = stepIdx > 0 ? sim.steps[stepIdx - 1] : null;
    var max = sim.steps.length - 1;

    stepLabel.textContent = 'Step ' + stepIdx + ' of ' + max;
    btnPrev.disabled = plPrev.disabled = stepIdx === 0;
    btnReset.disabled = plReset.disabled = stepIdx === 0;
    btnNext.disabled = plNext.disabled = stepIdx === max;

    plStepLabel.textContent = 'Step ' + stepIdx + ' of ' + max;
    plStoryBadge.textContent = s.badge;
    plStoryBadge.dataset.kind = s.kind;
    plStoryTitle.textContent = s.title;
    plPassTag.textContent = 'Pass ' + (s.pass || 0);

    stepDots.querySelectorAll('.step-dot').forEach(function (d, i) {
      d.classList.toggle('is-done', i < stepIdx);
      d.classList.toggle('is-now', i === stepIdx);
    });

    storyCard.style.setProperty('--step-color', s.color);
    storyBadge.textContent = s.badge;
    storyBadge.dataset.kind = s.kind;
    storyTitle.textContent = s.title;
    storyDesc.textContent = s.desc;
    passTag.textContent = 'Pass ' + (s.pass || 0);

    if (s.math && s.math.length) {
      storyMath.hidden = false;
      storyMath.innerHTML = s.math.map(function (m) { return '<span class="math-chip">' + m + '</span>'; }).join('');
    } else {
      storyMath.hidden = true;
    }

    renderMatrices(s);

    traceOrderStrip.querySelectorAll('.trace-pill').forEach(function (pill) {
      var st = Number(pill.dataset.step);
      pill.classList.toggle('is-now', st === stepIdx);
      pill.classList.toggle('is-future', st > stepIdx);
    });
    traceBody.querySelectorAll('tr').forEach(function (tr) {
      var st = Number(tr.dataset.step);
      tr.classList.toggle('is-now', st === stepIdx);
      tr.classList.toggle('is-future', st > stepIdx);
    });

    statPasses.textContent = String(s.pass || 0);
    statSkips.textContent = String(s.skippedCount || 0);
    statSeq.textContent = H.fmtSeq(s.safeSeq);
    statState.className = 'stat-val';
    if (s.kind === 'safe') {
      statState.textContent = activeAlgo() === 'request' ? 'GRANTED' : 'SAFE';
      statState.classList.add('is-safe');
    } else if (s.kind === 'unsafe' || s.kind === 'rollback' || s.kind === 'error') {
      statState.textContent = s.kind === 'rollback' ? 'ROLLBACK' : (s.kind === 'error' ? 'ERROR' : 'UNSAFE');
      statState.classList.add('is-unsafe');
    } else if (s.kind === 'wait') {
      statState.textContent = 'WAIT';
      statState.classList.add('is-warn');
    } else {
      statState.textContent = 'TRACING';
    }

    btnCommitReq.hidden = !(activeAlgo() === 'request' && sim.outcome === 'granted' && sim.nextState);

    renderCode(s, prev);

    var visPayload = {
      algo: activeAlgo(),
      kind: s.kind,
      pid: s.pid,
      pass: s.pass,
      work: s.work,
      available: s.available,
      needRow: s.needRow,
      allocRow: s.allocRow,
      finish: s.finish,
      safeSeq: s.safeSeq,
      skippedCount: s.skippedCount,
      colorForProc: BankerPresenter.colorForProc,
      isPlaying: Boolean(timer)
    };
    if (flowDiagram) flowDiagram.update(visPayload);
    if (stateDiagram) stateDiagram.update(visPayload);
    if (pipelineCanvas) pipelineCanvas.update(visPayload);
  }

  function rebuild() {
    stopPlay();
    procCountSel.value = String(state.allocation.length);
    resCountSel.value = String(state.available.length);
    renderRequestControls();
    reqBar.hidden = activeAlgo() !== 'request';

    var v = H.validateSystem(state);
    if (!v.ok) {
      inputError.textContent = v.error;
      inputError.hidden = false;
      renderMatrices(null);
      return;
    }
    inputError.hidden = true;

    var raw = activeAlgo() === 'request'
      ? BankerSim.request(state, reqPid, reqVec)
      : BankerSim.safety(state);
    sim = BankerPresenter.decorate(raw);
    stepIdx = 0;
    renderShell();
    renderStep();
    if (tabMode === 'sequences') renderSequences();
  }

  /* Playback */
  function stopPlay() {
    if (timer) { clearInterval(timer); timer = null; }
    playIcon.textContent = plPlayIcon.textContent = '▶';
    playText.textContent = plPlayText.textContent = 'Auto Play';
    if (flowDiagram) flowDiagram.setPlaying(false);
    if (stateDiagram) stateDiagram.setPlaying(false);
    if (pipelineCanvas) pipelineCanvas.setPlaying(false);
  }

  function startPlay() {
    if (!sim || sim.steps.length <= 1) return;
    if (stepIdx >= sim.steps.length - 1) { stepIdx = 0; renderStep(); }
    stopPlay();
    playIcon.textContent = plPlayIcon.textContent = '❚❚';
    playText.textContent = plPlayText.textContent = 'Pause';
    var ms = Math.round(1300 / speeds[speedIdx]);
    timer = setInterval(function () {
      if (stepIdx < sim.steps.length - 1) { stepIdx++; renderStep(); }
      else stopPlay();
    }, ms);
    if (flowDiagram) flowDiagram.setPlaying(true);
    if (stateDiagram) stateDiagram.setPlaying(true);
    if (pipelineCanvas) pipelineCanvas.setPlaying(true);
  }

  function jumpTo(i) {
    if (!sim || !sim.steps.length) return;
    stopPlay();
    stepIdx = Math.max(0, Math.min(sim.steps.length - 1, i));
    renderStep();
  }

  /* Tabs */
  function initTabs() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab[role="tab"]'));
    function pick(target, focus) {
      stopPlay();
      tabMode = target.dataset.mode;
      tabs.forEach(function (t) {
        var on = t === target;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.setAttribute('tabindex', on ? '0' : '-1');
      });
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' });

      simView.hidden = true;
      seqView.hidden = true;
      pipelineView.hidden = true;
      guiView.hidden = true;
      helpView.hidden = true;
      if (flowDiagram) flowDiagram.setActive(false);
      if (stateDiagram) stateDiagram.setActive(false);
      if (pipelineCanvas) pipelineCanvas.setActive(false);

      if (tabMode === 'help') {
        helpView.hidden = false;
      } else if (tabMode === 'gui') {
        guiView.hidden = false;
        renderGuiSource();
        if (!guiInitialized) {
          guiInitialized = true;
          guiStdin.value = BankerGuiConsole.fmtStateToStdin(state);
          runGuiConsole();
        }
      } else if (tabMode === 'sequences') {
        seqView.hidden = false;
        renderSequences();
      } else if (tabMode === 'pipeline') {
        pipelineView.hidden = false;
        plAlgoSel.value = lastSimAlgo;
        if (pipelineCanvas) pipelineCanvas.setActive(true);
        rebuild();
      } else {
        simView.hidden = false;
        lastSimAlgo = tabMode;
        if (flowDiagram) flowDiagram.setActive(flowMode === 'flow');
        if (stateDiagram) stateDiagram.setActive(flowMode === 'state5');
        rebuild();
      }
      if (focus) target.focus();
    }

    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(t, false); });
      t.addEventListener('keydown', function (e) {
        var n = i;
        if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
        else return;
        e.preventDefault();
        pick(tabs[n], true);
      });
    });
  }

  function initLangTabs() {
    var btns = Array.prototype.slice.call(document.querySelectorAll('.lang-btn[role="tab"]'));
    function pickLang(btn, focus) {
      lang = btn.dataset.lang;
      btns.forEach(function (o) {
        var on = o === btn;
        o.setAttribute('aria-selected', on ? 'true' : 'false');
        o.setAttribute('tabindex', on ? '0' : '-1');
      });
      var s = sim && sim.steps[stepIdx];
      var prev = sim && stepIdx > 0 ? sim.steps[stepIdx - 1] : null;
      renderCode(s || null, prev);
      if (focus) btn.focus();
    }
    btns.forEach(function (b, i) {
      b.addEventListener('click', function () { pickLang(b, false); });
      b.addEventListener('keydown', function (e) {
        var n = i;
        if (e.key === 'ArrowRight') n = (i + 1) % btns.length;
        else if (e.key === 'ArrowLeft') n = (i - 1 + btns.length) % btns.length;
        else return;
        e.preventDefault();
        pickLang(btns[n], true);
      });
    });
  }

  /* Matrix & Request input events */
  matrixBody.addEventListener('change', function (e) {
    var inp = e.target.closest('.mat-in');
    if (!inp) return;
    var val = Math.max(0, Math.min(99, Math.floor(Number(inp.value) || 0)));
    var i = Number(inp.dataset.i), j = Number(inp.dataset.j);
    if (inp.dataset.mat === 'alloc') state.allocation[i][j] = val;
    else state.max[i][j] = val;
    rebuild();
  });

  availEditor.addEventListener('change', function (e) {
    var inp = e.target.closest('.avail-in');
    if (!inp) return;
    state.available[Number(inp.dataset.aj)] = Math.max(0, Math.min(99, Math.floor(Number(inp.value) || 0)));
    rebuild();
  });

  reqPidSel.addEventListener('change', function () {
    reqPid = Number(reqPidSel.value) || 0;
    rebuild();
  });

  reqInputs.addEventListener('change', function (e) {
    var inp = e.target.closest('.req-num');
    if (!inp) return;
    reqVec[Number(inp.dataset.rj)] = Math.max(0, Math.min(99, Math.floor(Number(inp.value) || 0)));
  });

  btnTestReq.addEventListener('click', function () {
    reqInputs.querySelectorAll('.req-num').forEach(function (inp) {
      reqVec[Number(inp.dataset.rj)] = Math.max(0, Math.min(99, Math.floor(Number(inp.value) || 0)));
    });
    rebuild();
  });

  btnCommitReq.addEventListener('click', function () {
    if (sim && sim.outcome === 'granted' && sim.nextState) {
      state = cloneState(sim.nextState);
      reqVec = new Array(state.available.length).fill(0);
      rebuild();
    }
  });

  procCountSel.addEventListener('change', function () { resizeMatrices(procCountSel.value, resCountSel.value); });
  resCountSel.addEventListener('change', function () { resizeMatrices(procCountSel.value, resCountSel.value); });

  presetSel.addEventListener('change', function () {
    var p = BankerSim.presets[presetSel.value];
    if (!p) return;
    state = cloneState(p.state);
    reqPid = p.reqPid;
    reqVec = p.reqVec.slice();
    if (presetSel.value === 'unsafe_req' || presetSel.value === 'wait_req' || presetSel.value === 'exceed_req') {
      document.getElementById('tab-request').click();
    } else {
      rebuild();
    }
  });

  btnRandom.addEventListener('click', function () {
    var r = H.generateRandomSystem(state.allocation.length, state.available.length);
    state = cloneState(r.state);
    reqPid = r.reqPid;
    reqVec = r.reqVec.slice();
    rebuild();
  });

  btnApply.addEventListener('click', rebuild);

  /* Diagram mode switch */
  document.querySelectorAll('.flow-mode-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      flowMode = btn.dataset.view;
      document.querySelectorAll('.flow-mode-btn').forEach(function (o) {
        var on = o === btn;
        o.classList.toggle('is-on', on);
        o.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      flowMount.hidden = flowMode !== 'flow';
      state5Mount.hidden = flowMode !== 'state5';
      if (flowDiagram) flowDiagram.setActive(tabMode !== 'pipeline' && tabMode !== 'help' && tabMode !== 'sequences' && tabMode !== 'gui' && flowMode === 'flow');
      if (stateDiagram) stateDiagram.setActive(tabMode !== 'pipeline' && tabMode !== 'help' && tabMode !== 'sequences' && tabMode !== 'gui' && flowMode === 'state5');
    });
  });

  btnPrev.addEventListener('click', function () { jumpTo(stepIdx - 1); });
  btnNext.addEventListener('click', function () { jumpTo(stepIdx + 1); });
  btnReset.addEventListener('click', function () { jumpTo(0); });
  btnPlay.addEventListener('click', function () { if (timer) stopPlay(); else startPlay(); });

  plPrev.addEventListener('click', function () { jumpTo(stepIdx - 1); });
  plNext.addEventListener('click', function () { jumpTo(stepIdx + 1); });
  plReset.addEventListener('click', function () { jumpTo(0); });
  plPlay.addEventListener('click', function () { if (timer) stopPlay(); else startPlay(); });
  plAlgoSel.addEventListener('change', function () { lastSimAlgo = plAlgoSel.value; rebuild(); });

  btnSpeed.addEventListener('click', function () {
    speedIdx = (speedIdx + 1) % speeds.length;
    btnSpeed.textContent = 'Speed: ' + speeds[speedIdx] + '×';
    if (timer) startPlay();
  });

  stepDots.addEventListener('click', function (e) {
    var d = e.target.closest('.step-dot');
    if (d) jumpTo(Number(d.dataset.s));
  });
  traceOrderStrip.addEventListener('click', function (e) {
    var pill = e.target.closest('.trace-pill');
    if (pill) jumpTo(Number(pill.dataset.step));
  });
  traceBody.addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-step]');
    if (tr) jumpTo(Number(tr.dataset.step));
  });

  btnLiveVals.addEventListener('click', function () {
    showLiveValues = !showLiveValues;
    btnLiveVals.classList.toggle('is-on', showLiveValues);
    btnLiveVals.setAttribute('aria-pressed', showLiveValues ? 'true' : 'false');
    btnLiveVals.textContent = showLiveValues ? 'Values: On' : 'Values: Off';
    var s = sim && sim.steps[stepIdx];
    var prev = sim && stepIdx > 0 ? sim.steps[stepIdx - 1] : null;
    renderCode(s || null, prev);
  });

  btnCopy.addEventListener('click', function () {
    copyText(BANKER_CODE[activeAlgo()][lang].lines.join('\n'), btnCopy, 'Copy');
  });

  var btnCopyCmd = $('btn-copy-cmd');
  if (btnCopyCmd) {
    btnCopyCmd.addEventListener('click', function () {
      copyText('g++ -std=c++17 -O2 -Wall -Wextra cpp/bankers.cpp -o bankers && ./bankers', btnCopyCmd, 'Copy Compile Command');
    });
  }
  var btnCopySimpleCmd = $('btn-copy-simple-cmd');
  if (btnCopySimpleCmd) {
    btnCopySimpleCmd.addEventListener('click', function () {
      copyText('g++ -std=c++17 -O2 -Wall -Wextra cpp/bankers_simple.cpp -o bankers_simple && ./bankers_simple', btnCopySimpleCmd, 'Copy Compile Command');
    });
  }

  /* Interactive C++ GUI Interface / Console */
  var guiInitialized = false;
  var guiProgSel = $('gui-prog-sel');
  var guiStdin = $('gui-stdin');
  var guiFullOpts = $('gui-full-opts');
  var guiReqChk = $('gui-req-chk');
  var guiReqPid = $('gui-req-pid');
  var guiReqVec = $('gui-req-vec');
  var guiAllChk = $('gui-all-chk');
  var guiFileLabel = $('gui-file-label');
  var guiDlSrc = $('gui-dl-src');
  var guiCopySrc = $('gui-copy-src');
  var guiSrcBody = $('gui-src-body');
  var guiTermCmd = $('gui-term-cmd');
  var guiExitBadge = $('gui-exit-badge');
  var guiTimeBadge = $('gui-time-badge');
  var guiTermOut = $('gui-term-out');
  var fullCppCache = null;

  function renderCodeLinesInto(targetEl, srcText) {
    var lines = String(srcText || '').split('\n');
    targetEl.innerHTML = lines.map(function (line, i) {
      return '<span class="c-line"><span class="c-ln">' + (i + 1) + '</span><span class="c-code">' + highlightLine(line, 'cpp') + '</span></span>';
    }).join('');
  }

  function renderGuiSource() {
    var prog = guiProgSel.value;
    guiFullOpts.hidden = prog !== 'full';
    if (prog === 'simple') {
      guiFileLabel.textContent = 'cpp/bankers_simple.cpp';
      guiDlSrc.href = 'cpp/bankers_simple.cpp';
      guiDlSrc.download = 'bankers_simple.cpp';
      guiTermCmd.textContent = '$ g++ -std=c++17 cpp/bankers_simple.cpp -o bankers_simple && ./bankers_simple';
      renderCodeLinesInto(guiSrcBody, BankerGuiConsole.SIMPLE_CPP_SRC);
    } else {
      guiFileLabel.textContent = 'cpp/bankers.cpp';
      guiDlSrc.href = 'cpp/bankers.cpp';
      guiDlSrc.download = 'bankers.cpp';
      guiTermCmd.textContent = '$ g++ -std=c++17 cpp/bankers.cpp -o bankers && ./bankers';
      if (fullCppCache !== null) {
        renderCodeLinesInto(guiSrcBody, fullCppCache);
      } else {
        guiSrcBody.textContent = 'Loading cpp/bankers.cpp preview...';
        fetch('cpp/bankers.cpp')
          .then(function (r) { return r.ok ? r.text() : Promise.reject(); })
          .then(function (txt) {
            fullCppCache = txt;
            if (guiProgSel.value === 'full') renderCodeLinesInto(guiSrcBody, txt);
          })
          .catch(function () {
            guiSrcBody.textContent = 'Preview unavailable over file://. Click "Download .cpp" or open cpp/bankers.cpp directly — the Run button works 100% offline!';
          });
      }
    }
  }

  function runGuiConsole() {
    var t0 = performance.now();
    var res = guiProgSel.value === 'full'
      ? BankerGuiConsole.runFullConsole(guiStdin.value, guiReqChk.checked, guiReqPid.value, guiReqVec.value, guiAllChk.checked)
      : BankerGuiConsole.runSimpleConsole(guiStdin.value);
    var ms = (performance.now() - t0).toFixed(1);

    guiTermOut.textContent = res.output;
    guiTermOut.className = 'gui-term-out is-' + res.status;
    guiExitBadge.className = 'gui-status-badge is-' + res.status;
    guiExitBadge.textContent = res.status === 'safe' ? 'SAFE · exit 0' :
                               res.status === 'unsafe' ? 'UNSAFE · exit 0' :
                               res.status === 'invalid' ? 'INVALID · exit ' + res.exitCode :
                               'exit ' + res.exitCode;
    guiTimeBadge.textContent = ms + ' ms';
  }

  guiProgSel.addEventListener('change', function () {
    renderGuiSource();
    runGuiConsole();
  });
  $('gui-run-btn').addEventListener('click', runGuiConsole);
  $('gui-clear-btn').addEventListener('click', function () {
    guiTermOut.textContent = 'Output cleared. Click "▶ Run C++" to execute again.';
    guiTermOut.className = 'gui-term-out';
    guiExitBadge.className = 'gui-status-badge';
    guiExitBadge.textContent = 'Ready';
    guiTimeBadge.textContent = '0 ms';
  });
  $('gui-sync-btn').addEventListener('click', function () {
    guiStdin.value = BankerGuiConsole.fmtStateToStdin(state);
    guiReqPid.value = String(reqPid);
    guiReqVec.value = reqVec.join(' ');
    runGuiConsole();
  });
  $('gui-preset-safe').addEventListener('click', function () {
    guiStdin.value = BankerGuiConsole.fmtStateToStdin(BankerSim.presets.textbook.state);
    guiReqPid.value = '1'; guiReqVec.value = '1 0 2';
    runGuiConsole();
  });
  $('gui-preset-unsafe').addEventListener('click', function () {
    guiStdin.value = BankerGuiConsole.fmtStateToStdin(BankerSim.presets.unsafe_state.state);
    guiReqPid.value = '0'; guiReqVec.value = '1 0 0';
    runGuiConsole();
  });
  $('gui-preset-4res').addEventListener('click', function () {
    guiStdin.value = BankerGuiConsole.fmtStateToStdin(BankerSim.presets.four_res.state);
    guiReqPid.value = '1'; guiReqVec.value = '0 4 2 0';
    runGuiConsole();
  });
  guiCopySrc.addEventListener('click', function () {
    var txt = guiProgSel.value === 'simple' ? BankerGuiConsole.SIMPLE_CPP_SRC : (fullCppCache || '');
    if (txt) copyText(txt, guiCopySrc, 'Copy Code');
  });
  guiStdin.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      runGuiConsole();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (tabMode === 'help' || tabMode === 'sequences' || tabMode === 'gui') return;
    var tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space') { e.preventDefault(); if (timer) stopPlay(); else startPlay(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); jumpTo(stepIdx + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); jumpTo(stepIdx - 1); }
    else if (e.key === 'r' || e.key === 'R') jumpTo(0);
  });

  initTabs();
  initLangTabs();
  rebuild();
})();
