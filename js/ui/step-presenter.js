/* Presentation layer for Banker's Algorithm: colors, badges, titles, descriptions, math chips, and trace text */
(function () {
  'use strict';

  var H = window.BankerHelpers;
  var PROC_COLORS = ['#4f46e5', '#0284c7', '#0f766e', '#d97706', '#db2777', '#7c3aed'];

  function colorForProc(pid) {
    if (pid == null || pid < 0) return '#64748b';
    return PROC_COLORS[Math.abs(Number(pid) || 0) % PROC_COLORS.length];
  }

  function formatTraceAction(tr) {
    if (tr.status === 'check_ok') {
      return tr.label + ' passed: ' + H.fmtVec(tr.reqVec) + ' ≤ ' + (tr.label.indexOf('Need') >= 0 ? H.fmtVec(tr.needRow) : H.fmtVec(tr.workBefore));
    }
    if (tr.status === 'error') {
      return 'ERROR: Req ' + H.fmtVec(tr.reqVec) + ' > Need ' + H.fmtVec(tr.needRow) + ' (' + (tr.blocking || []).join(', ') + ')';
    }
    if (tr.status === 'wait') {
      return 'WAIT: Req ' + H.fmtVec(tr.reqVec) + ' > Available ' + H.fmtVec(tr.workBefore) + ' (' + (tr.blocking || []).join(', ') + ')';
    }
    if (tr.status === 'tentative') {
      return 'Pretend alloc P' + tr.pid + ' +' + H.fmtVec(tr.reqVec) + ' → Available ' + H.fmtVec(tr.workAfter);
    }
    if (tr.status === 'run') {
      return 'Need ' + H.fmtVec(tr.needRow) + ' ≤ Work ' + H.fmtVec(tr.workBefore) + ' → release ' + H.fmtVec(tr.allocRow) + ' → Work ' + H.fmtVec(tr.workAfter);
    }
    return 'Skip P' + tr.pid + ': Need ' + H.fmtVec(tr.needRow) + ' > Work ' + H.fmtVec(tr.workBefore) + (tr.blocking && tr.blocking.length ? ' (' + tr.blocking.join(', ') + ')' : '');
  }

  function presentStep(step) {
    var ev = step.event || {};
    var out = Object.assign({}, step);

    if (ev.algoId === 'request') {
      if (step.kind === 'start') {
        out.color = '#4f46e5';
        out.badge = 'Request';
        out.title = 'Process P' + ev.pid + ' requests ' + H.fmtVec(ev.req);
        out.desc = 'Run the 3-step Banker\'s Resource-Request check: verify claim limit (Req ≤ Need), check free stock (Req ≤ Available), then simulate safety before committing.';
        out.math = [
          'Request[P' + ev.pid + '] = <strong>' + H.fmtVec(ev.req) + '</strong>',
          'Need[P' + ev.pid + '] = <strong>' + H.fmtVec(ev.needRow) + '</strong>',
          'Available = <strong>' + H.fmtVec(ev.available) + '</strong>'
        ];
        return out;
      }
      if (step.kind === 'check_ok') {
        out.color = '#15803d';
        out.badge = 'Check ' + ev.checkNum + ' ✓';
        if (ev.checkNum === 1) {
          out.title = 'Claim Check Passed: Request ≤ Need[P' + ev.pid + ']';
          out.desc = 'P' + ev.pid + ' is asking within its declared maximum need. Proceed to check whether enough resources are currently available.';
          out.math = ['Req <strong>' + H.fmtVec(ev.req) + '</strong> ≤ Need <strong>' + H.fmtVec(ev.needRow) + '</strong>'];
        } else {
          out.title = 'Availability Check Passed: Request ≤ Available';
          out.desc = 'Sufficient free instances exist right now. Next, tentatively allocate the resources and run the Safety Algorithm.';
          out.math = ['Req <strong>' + H.fmtVec(ev.req) + '</strong> ≤ Available <strong>' + H.fmtVec(ev.available) + '</strong>'];
        }
        return out;
      }
      if (step.kind === 'error') {
        out.color = '#b91c1c';
        out.badge = 'Error';
        out.title = 'Request Rejected: Exceeds Max Claim';
        out.desc = 'P' + ev.pid + ' requested more than its remaining declared Need (' + ev.violations.join(', ') + '). This violates Banker\'s contract — raise an error immediately.';
        out.math = [
          'Req = <strong>' + H.fmtVec(ev.req) + '</strong>',
          'Need = <strong>' + H.fmtVec(ev.needRow) + '</strong>',
          'Violation = <strong>' + ev.violations.join(', ') + '</strong>'
        ];
        return out;
      }
      if (step.kind === 'wait') {
        out.color = '#b45309';
        out.badge = 'Must Wait';
        out.title = 'P' + ev.pid + ' Must Wait (Insufficient Available)';
        out.desc = 'The request is legal (≤ Need), but the bank does not currently hold enough free units (' + ev.violations.join(', ') + '). P' + ev.pid + ' waits until resources are released.';
        out.math = [
          'Req = <strong>' + H.fmtVec(ev.req) + '</strong>',
          'Available = <strong>' + H.fmtVec(ev.available) + '</strong>',
          'Shortfall = <strong>' + ev.violations.join(', ') + '</strong>'
        ];
        return out;
      }
      if (step.kind === 'tentative') {
        out.color = '#4f46e5';
        out.badge = 'Pretend Alloc';
        out.title = 'Tentatively Grant ' + H.fmtVec(ev.req) + ' to P' + ev.pid;
        out.desc = 'Temporarily update Available, Allocation[P' + ev.pid + '], and Need[P' + ev.pid + ']. Now run the Safety Algorithm on this hypothetical state.';
        out.math = [
          'Available: ' + H.fmtVec(ev.availBefore) + ' → <strong>' + H.fmtVec(ev.availAfter) + '</strong>',
          'Alloc[P' + ev.pid + '] = <strong>' + H.fmtVec(ev.allocAfter) + '</strong>',
          'Need[P' + ev.pid + '] = <strong>' + H.fmtVec(ev.needAfter) + '</strong>'
        ];
        return out;
      }
      if (step.kind === 'safe') {
        out.color = '#15803d';
        out.badge = 'Granted ✓';
        out.title = 'Request GRANTED — System Remains SAFE!';
        out.desc = 'A complete safe sequence exists for the tentative state: ' + H.fmtSeq(ev.safeSeq) + '. The allocation is permanently committed.';
        out.math = [
          'Safe Seq = <strong>' + H.fmtSeq(ev.safeSeq) + '</strong>',
          'New Available = <strong>' + H.fmtVec(ev.availAfter) + '</strong>',
          'Passes = <strong>' + ev.passes + '</strong>'
        ];
        return out;
      }
      if (step.kind === 'rollback') {
        out.color = '#b91c1c';
        out.badge = 'Rollback ✗';
        out.title = 'Request DENIED & Rolled Back — Unsafe State!';
        out.desc = 'Granting ' + H.fmtVec(ev.req) + ' to P' + ev.pid + ' would trap the system with no safe sequence (stuck: ' + ev.unfinished.join(', ') + '). Restoring the previous state.';
        out.math = [
          'Restored Avail = <strong>' + H.fmtVec(ev.availRestored) + '</strong>',
          'Stuck = <strong>' + ev.unfinished.join(', ') + '</strong>'
        ];
        return out;
      }
    }

    // Safety Algorithm steps (standalone or nested inside Request)
    if (step.kind === 'start') {
      out.color = '#4f46e5';
      out.badge = 'Ready';
      out.title = 'Safety Algorithm Ready (' + ev.n + ' processes, ' + ev.m + ' resources)';
      out.desc = 'Copy Available into Work, set all Finish[i] = false, and repeatedly find an unfinished process whose Need[i] ≤ Work.';
      out.math = [
        'Work = Available = <strong>' + H.fmtVec(ev.available) + '</strong>',
        'Total = <strong>' + H.fmtVec(ev.total) + '</strong>'
      ];
      return out;
    }

    if (step.kind === 'run') {
      out.color = '#15803d';
      out.badge = 'Pass ' + ev.pass + ' · Run';
      out.title = 'Execute P' + ev.pid + ' and Release ' + H.fmtVec(ev.allocRow);
      out.desc = 'Need[P' + ev.pid + '] ≤ Work, so P' + ev.pid + ' can finish safely and return its held Allocation back to the bank.';
      out.math = [
        'Need <strong>' + H.fmtVec(ev.needRow) + '</strong> ≤ Work <strong>' + H.fmtVec(ev.workBefore) + '</strong>',
        'Work = ' + H.fmtVec(ev.workBefore) + ' + ' + H.fmtVec(ev.allocRow) + ' = <strong>' + H.fmtVec(ev.workAfter) + '</strong>',
        'Seq = <strong>' + H.fmtSeq(ev.safeSeqAfter) + '</strong>'
      ];
      return out;
    }

    if (step.kind === 'skip') {
      out.color = '#b45309';
      out.badge = 'Pass ' + ev.pass + ' · Skip';
      out.title = 'Skip P' + ev.pid + ' (Need Exceeds Work)';
      out.desc = 'P' + ev.pid + ' cannot finish right now because ' + (ev.blocking || []).join(', ') + '. Check the next process and retry after more resources are released.';
      out.math = [
        'Need <strong>' + H.fmtVec(ev.needRow) + '</strong> &gt; Work <strong>' + H.fmtVec(ev.workBefore) + '</strong>',
        'Shortfall = <strong>' + (ev.blocking || []).join(', ') + '</strong>'
      ];
      return out;
    }

    if (step.kind === 'safe') {
      out.color = '#15803d';
      out.badge = 'SAFE';
      out.title = 'SAFE STATE Verified!';
      out.desc = 'All ' + ev.n + ' processes completed safely in ' + ev.passes + ' pass(es). Deadlock is avoided along ' + H.fmtSeq(ev.safeSeq) + '.';
      out.math = [
        'Safe Seq = <strong>' + H.fmtSeq(ev.safeSeq) + '</strong>',
        'Final Work = Total = <strong>' + H.fmtVec(ev.workFinal) + '</strong>'
      ];
      return out;
    }

    // unsafe
    out.color = '#b91c1c';
    out.badge = 'UNSAFE';
    out.title = 'UNSAFE STATE — Deadlock Risk Detected!';
    out.desc = 'No remaining process satisfies Need[i] ≤ Work. Stuck process(es): ' + (ev.unfinished || []).join(', ') + '.';
    out.math = [
      'Work = <strong>' + H.fmtVec(ev.workFinal) + '</strong>',
      'Stuck = <strong>' + (ev.unfinished || []).join(', ') + '</strong>'
    ];
    return out;
  }

  function decorate(sim) {
    if (!sim || !sim.steps || !sim.steps.length) return sim;
    return Object.assign({}, sim, {
      trace: (sim.trace || []).map(function (tr) {
        return Object.assign({}, tr, {
          color: colorForProc(tr.pid),
          workBeforeStr: H.fmtVec(tr.workBefore),
          needRowStr: H.fmtVec(tr.needRow),
          allocRowStr: H.fmtVec(tr.allocRow),
          workAfterStr: H.fmtVec(tr.workAfter),
          action: formatTraceAction(tr)
        });
      }),
      steps: sim.steps.map(presentStep)
    });
  }

  window.BankerPresenter = {
    colorForProc: colorForProc,
    decorate: decorate
  };
})();
