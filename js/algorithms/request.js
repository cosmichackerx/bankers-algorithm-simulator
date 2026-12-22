/* Pure Banker's Resource-Request Algorithm (with tentative allocation & rollback; zero UI/DOM) */
(function () {
  'use strict';

  var H = window.BankerHelpers;

  function runRequest(state, pidRaw, reqVecRaw) {
    var allocation = H.cloneMat(state.allocation);
    var max = H.cloneMat(state.max);
    var available = H.cloneVec(state.available);
    var need = H.computeNeed(allocation, max);
    var total = H.computeTotal(allocation, available);
    var n = allocation.length;
    var m = available.length;
    var pid = Math.max(0, Math.min(n - 1, Math.floor(Number(pidRaw) || 0)));
    var req = H.cloneVec(reqVecRaw).slice(0, m);
    while (req.length < m) req.push(0);

    var rNames = H.resourceLabels(m);
    var steps = [];
    var trace = [];
    var stepCounter = 0;

    function baseStep(overrides) {
      return Object.assign({
        pass: 0,
        pid: pid,
        reqPid: pid,
        reqVec: H.cloneVec(req),
        workBefore: H.cloneVec(available),
        work: H.cloneVec(available),
        needRow: H.cloneVec(need[pid]),
        allocRow: H.cloneVec(allocation[pid]),
        finish: new Array(n).fill(false),
        safeSeq: [],
        allocation: H.cloneMat(allocation),
        max: H.cloneMat(max),
        need: H.cloneMat(need),
        available: H.cloneVec(available),
        total: H.cloneVec(total),
        grantedCount: 0,
        skippedCount: 0,
        isSafe: null
      }, overrides);
    }

    steps.push(baseStep({
      kind: 'start',
      codeKey: 'init',
      event: {
        algoId: 'request',
        pid: pid,
        req: H.cloneVec(req),
        needRow: H.cloneVec(need[pid]),
        available: H.cloneVec(available)
      },
      vars: {
        proc: 'P' + pid,
        Request: H.fmtVec(req),
        Need: H.fmtVec(need[pid]),
        Available: H.fmtVec(available),
        status: 'received'
      }
    }));

    // Step 1: Check Request[i] <= Need[i]
    var leqNeed = H.vecLeq(req, need[pid]);
    var needViolations = [];
    if (!leqNeed) {
      for (var j = 0; j < m; j++) {
        if (req[j] > need[pid][j]) needViolations.push(rNames[j] + ':' + req[j] + '>' + need[pid][j]);
      }
    }
    stepCounter++;
    trace.push({
      stepNum: stepCounter,
      stepIdx: steps.length,
      pass: 0,
      pid: pid,
      status: leqNeed ? 'check_ok' : 'error',
      label: 'Check 1: Req ≤ Need',
      workBefore: H.cloneVec(available),
      needRow: H.cloneVec(need[pid]),
      allocRow: H.cloneVec(allocation[pid]),
      workAfter: H.cloneVec(available),
      reqVec: H.cloneVec(req),
      blocking: needViolations
    });

    if (!leqNeed) {
      steps.push(baseStep({
        kind: 'error',
        codeKey: 'err_need',
        event: {
          algoId: 'request',
          pid: pid,
          req: H.cloneVec(req),
          needRow: H.cloneVec(need[pid]),
          violations: needViolations
        },
        isSafe: false,
        vars: {
          proc: 'P' + pid,
          Request: H.fmtVec(req),
          Need: H.fmtVec(need[pid]),
          Available: H.fmtVec(available),
          status: 'ERROR: > Need'
        }
      }));
      return {
        algoId: 'request',
        outcome: 'error',
        outcomeLabel: 'Error (Exceeds Max Claim)',
        isSafe: false,
        safeSeq: [],
        reqPid: pid,
        reqVec: req,
        allocation: allocation,
        max: max,
        need: need,
        available: available,
        nextState: null,
        total: total,
        passes: 0,
        checks: stepCounter,
        grantedCount: 0,
        skippedCount: 0,
        steps: steps,
        trace: trace
      };
    }

    steps.push(baseStep({
      kind: 'check_ok',
      codeKey: 'chk_need',
      event: {
        algoId: 'request',
        checkNum: 1,
        pid: pid,
        req: H.cloneVec(req),
        needRow: H.cloneVec(need[pid])
      },
      vars: {
        proc: 'P' + pid,
        Request: H.fmtVec(req),
        Need: H.fmtVec(need[pid]),
        Available: H.fmtVec(available),
        status: 'Req ≤ Need ✓'
      }
    }));

    // Step 2: Check Request[i] <= Available
    var leqAvail = H.vecLeq(req, available);
    var availViolations = [];
    if (!leqAvail) {
      for (var k = 0; k < m; k++) {
        if (req[k] > available[k]) availViolations.push(rNames[k] + ':' + req[k] + '>' + available[k]);
      }
    }
    stepCounter++;
    trace.push({
      stepNum: stepCounter,
      stepIdx: steps.length,
      pass: 0,
      pid: pid,
      status: leqAvail ? 'check_ok' : 'wait',
      label: 'Check 2: Req ≤ Available',
      workBefore: H.cloneVec(available),
      needRow: H.cloneVec(need[pid]),
      allocRow: H.cloneVec(allocation[pid]),
      workAfter: H.cloneVec(available),
      reqVec: H.cloneVec(req),
      blocking: availViolations
    });

    if (!leqAvail) {
      steps.push(baseStep({
        kind: 'wait',
        codeKey: 'err_avail',
        event: {
          algoId: 'request',
          pid: pid,
          req: H.cloneVec(req),
          available: H.cloneVec(available),
          violations: availViolations
        },
        isSafe: null,
        vars: {
          proc: 'P' + pid,
          Request: H.fmtVec(req),
          Available: H.fmtVec(available),
          status: 'WAIT (Low Avail)'
        }
      }));
      return {
        algoId: 'request',
        outcome: 'wait',
        outcomeLabel: 'Must Wait (Insufficient Available)',
        isSafe: null,
        safeSeq: [],
        reqPid: pid,
        reqVec: req,
        allocation: allocation,
        max: max,
        need: need,
        available: available,
        nextState: null,
        total: total,
        passes: 0,
        checks: stepCounter,
        grantedCount: 0,
        skippedCount: 0,
        steps: steps,
        trace: trace
      };
    }

    steps.push(baseStep({
      kind: 'check_ok',
      codeKey: 'chk_avail',
      event: {
        algoId: 'request',
        checkNum: 2,
        pid: pid,
        req: H.cloneVec(req),
        available: H.cloneVec(available)
      },
      vars: {
        proc: 'P' + pid,
        Request: H.fmtVec(req),
        Available: H.fmtVec(available),
        status: 'Req ≤ Avail ✓'
      }
    }));

    // Step 3: Pretend / Tentative Allocation
    var tAlloc = H.cloneMat(allocation);
    var tAvail = H.vecSub(available, req);
    tAlloc[pid] = H.vecAdd(tAlloc[pid], req);
    var tNeed = H.computeNeed(tAlloc, max);

    stepCounter++;
    trace.push({
      stepNum: stepCounter,
      stepIdx: steps.length,
      pass: 0,
      pid: pid,
      status: 'tentative',
      label: 'Tentative Allocation',
      workBefore: H.cloneVec(available),
      needRow: H.cloneVec(tNeed[pid]),
      allocRow: H.cloneVec(tAlloc[pid]),
      workAfter: H.cloneVec(tAvail),
      reqVec: H.cloneVec(req)
    });

    steps.push(baseStep({
      kind: 'tentative',
      codeKey: 'tentative',
      allocation: H.cloneMat(tAlloc),
      need: H.cloneMat(tNeed),
      available: H.cloneVec(tAvail),
      workBefore: H.cloneVec(available),
      work: H.cloneVec(tAvail),
      allocRow: H.cloneVec(tAlloc[pid]),
      needRow: H.cloneVec(tNeed[pid]),
      event: {
        algoId: 'request',
        pid: pid,
        req: H.cloneVec(req),
        availBefore: H.cloneVec(available),
        availAfter: H.cloneVec(tAvail),
        allocAfter: H.cloneVec(tAlloc[pid]),
        needAfter: H.cloneVec(tNeed[pid])
      },
      vars: {
        proc: 'P' + pid,
        Request: H.fmtVec(req),
        Avail_new: H.fmtVec(tAvail),
        Alloc_new: H.fmtVec(tAlloc[pid]),
        Need_new: H.fmtVec(tNeed[pid]),
        status: 'PRETEND ALLOC'
      }
    }));

    // Step 4: Run nested Safety Algorithm on tentative state
    var nested = window.BankerSim.safety({
      allocation: tAlloc,
      max: max,
      available: tAvail
    }, { isNested: true, reqPid: pid, reqVec: req });

    for (var s = 1; s < nested.steps.length - 1; s++) {
      var ns = nested.steps[s];
      stepCounter++;
      var mapped = Object.assign({}, ns, {
        codeKey: ns.kind === 'run' ? 'safety_run' : 'safety_skip',
        reqPid: pid,
        reqVec: H.cloneVec(req)
      });
      steps.push(mapped);
    }
    for (var t = 0; t < nested.trace.length; t++) {
      var nt = nested.trace[t];
      trace.push(Object.assign({}, nt, {
        stepNum: trace.length + 1,
        stepIdx: nt.stepIdx + 3
      }));
    }

    // Step 5: Commit (Grant) or Rollback (Deny)
    if (nested.isSafe) {
      steps.push(baseStep({
        kind: 'safe',
        codeKey: 'grant',
        allocation: H.cloneMat(tAlloc),
        need: H.cloneMat(tNeed),
        available: H.cloneVec(tAvail),
        work: H.cloneVec(nested.workFinal),
        finish: new Array(n).fill(true),
        safeSeq: nested.safeSeq.slice(),
        pass: nested.passes,
        grantedCount: nested.grantedCount,
        skippedCount: nested.skippedCount,
        isSafe: true,
        event: {
          algoId: 'request',
          outcome: 'granted',
          pid: pid,
          req: H.cloneVec(req),
          safeSeq: nested.safeSeq.slice(),
          availAfter: H.cloneVec(tAvail),
          passes: nested.passes
        },
        vars: {
          proc: 'P' + pid,
          Request: H.fmtVec(req),
          Available: H.fmtVec(tAvail),
          SafeSeq: H.fmtSeq(nested.safeSeq),
          status: 'GRANTED ✓'
        }
      }));
    } else {
      steps.push(baseStep({
        kind: 'rollback',
        codeKey: 'rollback',
        allocation: H.cloneMat(allocation),
        need: H.cloneMat(need),
        available: H.cloneVec(available),
        work: H.cloneVec(nested.workFinal),
        finish: nested.steps[nested.steps.length - 1].finish.slice(),
        safeSeq: nested.safeSeq.slice(),
        pass: nested.passes,
        grantedCount: nested.grantedCount,
        skippedCount: nested.skippedCount,
        isSafe: false,
        event: {
          algoId: 'request',
          outcome: 'rollback',
          pid: pid,
          req: H.cloneVec(req),
          availRestored: H.cloneVec(available),
          unfinished: nested.unfinished.slice(),
          passes: nested.passes
        },
        vars: {
          proc: 'P' + pid,
          Request: H.fmtVec(req),
          Available: H.fmtVec(available),
          SafeSeq: 'NONE',
          status: 'ROLLBACK ✗'
        }
      }));
    }

    return {
      algoId: 'request',
      outcome: nested.isSafe ? 'granted' : 'rollback',
      outcomeLabel: nested.isSafe ? 'Granted (Safe State)' : 'Denied & Rolled Back (Unsafe)',
      isSafe: nested.isSafe,
      safeSeq: nested.safeSeq,
      unfinished: nested.unfinished,
      reqPid: pid,
      reqVec: req,
      allocation: allocation,
      max: max,
      need: need,
      available: available,
      nextState: nested.isSafe ? { allocation: tAlloc, max: max, available: tAvail } : null,
      total: total,
      passes: nested.passes,
      checks: trace.length,
      grantedCount: nested.grantedCount,
      skippedCount: nested.skippedCount,
      steps: steps,
      trace: trace
    };
  }

  window.BankerSim.request = runRequest;
})();
