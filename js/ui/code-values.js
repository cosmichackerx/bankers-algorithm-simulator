/* Live inline debugger values shown beside executing Banker's Algorithm code lines */
(function () {
  'use strict';

  var H = window.BankerHelpers;

  function forStep(algo, lang, step) {
    var m = {};
    if (!step || !step.event) return m;
    var ev = step.event;

    if (algo === 'safety') {
      if (step.kind === 'start') {
        m[1] = 'work=' + H.fmtVec(step.work);
        m[2] = 'finish=' + H.fmtFinish(step.finish);
        m[3] = '[]';
      } else if (step.kind === 'run') {
        var rTxt = 'P' + ev.pid + ': ' + H.fmtVec(ev.needRow) + ' ≤ ' + H.fmtVec(ev.workBefore);
        var wTxt = 'work=' + H.fmtVec(ev.workAfter);
        var sTxt = H.fmtSeq(ev.safeSeqAfter);
        if (lang === 'pseudo') { m[6] = rTxt; m[7] = wTxt; m[8] = sTxt; }
        else { m[7] = rTxt; m[8] = wTxt; m[9] = sTxt; }
      } else if (step.kind === 'skip') {
        var skTxt = 'P' + ev.pid + ' false (' + (ev.blocking || []).join(',') + ')';
        if (lang === 'pseudo') { m[6] = skTxt; m[9] = 'skip P' + ev.pid; }
        else { m[7] = skTxt; m[11] = 'skip P' + ev.pid; }
      } else if (step.kind === 'safe') {
        var ln = lang === 'pseudo' ? 11 : (lang === 'python' ? 14 : 15);
        m[ln] = 'SAFE ' + H.fmtSeq(ev.safeSeq);
      } else if (step.kind === 'unsafe') {
        var uln = lang === 'pseudo' ? 12 : 13;
        m[uln] = 'UNSAFE (stuck: ' + (ev.unfinished || []).join(',') + ')';
      }
      return m;
    }

    // request algorithm
    if (step.kind === 'start') {
      m[1] = 'P' + ev.pid + ', req=' + H.fmtVec(ev.req);
    } else if (step.kind === 'check_ok') {
      if (ev.checkNum === 1) m[2] = H.fmtVec(ev.req) + ' ≤ ' + H.fmtVec(ev.needRow) + ' ✓';
      else m[lang === 'pseudo' ? 4 : (lang === 'js' ? 3 : 4)] = H.fmtVec(ev.req) + ' ≤ ' + H.fmtVec(ev.available) + ' ✓';
    } else if (step.kind === 'error') {
      m[2] = 'false (' + (ev.violations || []).join(',') + ')';
      if (lang !== 'js') m[3] = 'ERROR';
    } else if (step.kind === 'wait') {
      if (lang === 'js') m[3] = 'false → WAIT';
      else { m[4] = 'false (' + (ev.violations || []).join(',') + ')'; m[5] = 'WAIT'; }
    } else if (step.kind === 'tentative') {
      if (lang === 'pseudo') m[7] = 'Avail=' + H.fmtVec(ev.availAfter) + ', Alloc=' + H.fmtVec(ev.allocAfter);
      else if (lang === 'cpp') m[8] = 'Avail=' + H.fmtVec(ev.availAfter) + ', Alloc=' + H.fmtVec(ev.allocAfter);
      else if (lang === 'python') { m[7] = H.fmtVec(ev.availAfter); m[8] = H.fmtVec(ev.allocAfter); m[9] = H.fmtVec(ev.needAfter); }
      else m[6] = 'Avail=' + H.fmtVec(ev.availAfter) + ', Alloc=' + H.fmtVec(ev.allocAfter);
    } else if (step.kind === 'run' || step.kind === 'skip') {
      var stLine = lang === 'pseudo' ? 8 : (lang === 'cpp' ? 10 : (lang === 'python' ? 10 : 8));
      m[stLine] = step.kind === 'run'
        ? 'P' + step.pid + ' OK → Work=' + H.fmtVec(step.work)
        : 'skip P' + step.pid + ' (Need > ' + H.fmtVec(step.work) + ')';
    } else if (step.kind === 'safe') {
      var gLine = lang === 'pseudo' ? 9 : (lang === 'cpp' ? 11 : (lang === 'python' ? 11 : 9));
      m[gLine] = 'GRANTED ' + H.fmtSeq(ev.safeSeq);
    } else if (step.kind === 'rollback') {
      var rbLine = lang === 'pseudo' ? 11 : (lang === 'cpp' ? 13 : (lang === 'python' ? 13 : 11));
      m[rbLine] = 'ROLLED BACK → Avail=' + H.fmtVec(ev.availRestored);
    }
    return m;
  }

  function varsForStep(step) {
    if (!step) return [];
    var items = [];
    var v = step.vars || {};
    Object.keys(v).forEach(function (k) {
      items.push({
        key: k,
        val: v[k],
        isVec: k === 'Work' || k === 'Available' || k === 'Avail_new' || k === 'Request' || k === 'Need' || k === 'SafeSeq',
        isGood: step.kind === 'safe' && k === 'status',
        isBad: (step.kind === 'unsafe' || step.kind === 'rollback' || step.kind === 'error') && k === 'status',
        isWarn: (step.kind === 'wait' || step.kind === 'skip') && k === 'status'
      });
    });
    return items;
  }

  window.BankerCodeValues = {
    forStep: forStep,
    varsForStep: varsForStep
  };
})();
