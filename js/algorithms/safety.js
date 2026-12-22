/* Pure Banker's Safety Algorithm & All Safe Sequences enumerator (zero UI / HTML / colors / DOM) */
(function () {
  'use strict';

  var H = window.BankerHelpers;

  function runSafety(state, options) {
    options = options || {};
    var allocation = H.cloneMat(state.allocation);
    var max = H.cloneMat(state.max);
    var available = H.cloneVec(state.available);
    var need = H.computeNeed(allocation, max);
    var total = H.computeTotal(allocation, available);
    var n = allocation.length;
    var m = available.length;

    var work = H.cloneVec(available);
    var finish = new Array(n).fill(false);
    var safeSeq = [];
    var steps = [];
    var trace = [];
    var stepCounter = 0;

    steps.push({
      kind: 'start',
      codeKey: 'init',
      event: {
        algoId: 'safety',
        n: n,
        m: m,
        available: H.cloneVec(available),
        total: H.cloneVec(total),
        isNested: Boolean(options.isNested),
        reqPid: options.reqPid,
        reqVec: options.reqVec ? H.cloneVec(options.reqVec) : null
      },
      pass: 0,
      pid: -1,
      workBefore: H.cloneVec(work),
      work: H.cloneVec(work),
      needRow: null,
      allocRow: null,
      finish: finish.slice(),
      safeSeq: [],
      allocation: allocation,
      max: max,
      need: need,
      available: available,
      total: total,
      grantedCount: 0,
      skippedCount: 0,
      isSafe: null,
      vars: {
        pass: 0,
        proc: '—',
        Work: H.fmtVec(work),
        Finish: H.fmtFinish(finish),
        SafeSeq: H.fmtSeq(safeSeq),
        status: 'initialized'
      }
    });

    var pass = 0;
    var grantedCount = 0;
    var skippedCount = 0;

    while (safeSeq.length < n) {
      pass++;
      var progressed = false;

      for (var i = 0; i < n; i++) {
        if (finish[i]) continue;

        stepCounter++;
        var workBefore = H.cloneVec(work);
        var needRow = H.cloneVec(need[i]);
        var allocRow = H.cloneVec(allocation[i]);
        var canRun = H.vecLeq(needRow, workBefore);

        if (canRun) {
          var workAfter = H.vecAdd(workBefore, allocRow);
          work = workAfter;
          finish[i] = true;
          safeSeq.push(i);
          progressed = true;
          grantedCount++;

          trace.push({
            stepNum: stepCounter,
            stepIdx: steps.length,
            pass: pass,
            pid: i,
            status: 'run',
            workBefore: workBefore,
            needRow: needRow,
            allocRow: allocRow,
            workAfter: H.cloneVec(workAfter),
            safeSeqAfter: safeSeq.slice(),
            finishAfter: finish.slice()
          });

          steps.push({
            kind: 'run',
            codeKey: 'release',
            event: {
              algoId: 'safety',
              stepNum: stepCounter,
              pass: pass,
              pid: i,
              workBefore: workBefore,
              needRow: needRow,
              allocRow: allocRow,
              workAfter: H.cloneVec(workAfter),
              safeSeqAfter: safeSeq.slice()
            },
            pass: pass,
            pid: i,
            workBefore: workBefore,
            work: H.cloneVec(workAfter),
            needRow: needRow,
            allocRow: allocRow,
            finish: finish.slice(),
            safeSeq: safeSeq.slice(),
            allocation: allocation,
            max: max,
            need: need,
            available: available,
            total: total,
            grantedCount: grantedCount,
            skippedCount: skippedCount,
            isSafe: null,
            vars: {
              pass: pass,
              proc: 'P' + i,
              Need: H.fmtVec(needRow),
              Work: H.fmtVec(workAfter),
              Finish: H.fmtFinish(finish),
              SafeSeq: H.fmtSeq(safeSeq),
              status: 'RUN P' + i
            }
          });
        } else {
          skippedCount++;
          var blocking = [];
          var rNames = H.resourceLabels(m);
          for (var j = 0; j < m; j++) {
            if (needRow[j] > workBefore[j]) {
              blocking.push(rNames[j] + ':' + needRow[j] + '>' + workBefore[j]);
            }
          }

          trace.push({
            stepNum: stepCounter,
            stepIdx: steps.length,
            pass: pass,
            pid: i,
            status: 'skip',
            workBefore: workBefore,
            needRow: needRow,
            allocRow: allocRow,
            workAfter: H.cloneVec(workBefore),
            blocking: blocking,
            safeSeqAfter: safeSeq.slice(),
            finishAfter: finish.slice()
          });

          steps.push({
            kind: 'skip',
            codeKey: 'skip',
            event: {
              algoId: 'safety',
              stepNum: stepCounter,
              pass: pass,
              pid: i,
              workBefore: workBefore,
              needRow: needRow,
              blocking: blocking
            },
            pass: pass,
            pid: i,
            workBefore: workBefore,
            work: H.cloneVec(workBefore),
            needRow: needRow,
            allocRow: allocRow,
            finish: finish.slice(),
            safeSeq: safeSeq.slice(),
            allocation: allocation,
            max: max,
            need: need,
            available: available,
            total: total,
            grantedCount: grantedCount,
            skippedCount: skippedCount,
            isSafe: null,
            vars: {
              pass: pass,
              proc: 'P' + i,
              Need: H.fmtVec(needRow),
              Work: H.fmtVec(workBefore),
              Finish: H.fmtFinish(finish),
              SafeSeq: H.fmtSeq(safeSeq),
              status: 'SKIP (Wait)'
            }
          });
        }
      }

      if (!progressed) break;
    }

    var isSafe = safeSeq.length === n;
    var unfinished = [];
    for (var u = 0; u < n; u++) {
      if (!finish[u]) unfinished.push('P' + u);
    }

    steps.push({
      kind: isSafe ? 'safe' : 'unsafe',
      codeKey: isSafe ? 'safe' : 'unsafe',
      event: {
        algoId: 'safety',
        n: n,
        m: m,
        passes: pass,
        safeSeq: safeSeq.slice(),
        unfinished: unfinished,
        workFinal: H.cloneVec(work),
        total: H.cloneVec(total),
        isSafe: isSafe,
        grantedCount: grantedCount,
        skippedCount: skippedCount
      },
      pass: pass,
      pid: -1,
      workBefore: H.cloneVec(work),
      work: H.cloneVec(work),
      needRow: null,
      allocRow: null,
      finish: finish.slice(),
      safeSeq: safeSeq.slice(),
      allocation: allocation,
      max: max,
      need: need,
      available: available,
      total: total,
      grantedCount: grantedCount,
      skippedCount: skippedCount,
      isSafe: isSafe,
      vars: {
        pass: pass,
        proc: 'done',
        Work: H.fmtVec(work),
        Finish: H.fmtFinish(finish),
        SafeSeq: isSafe ? H.fmtSeq(safeSeq) : 'NONE',
        status: isSafe ? 'SAFE STATE' : 'UNSAFE!'
      }
    });

    return {
      algoId: 'safety',
      isSafe: isSafe,
      safeSeq: safeSeq,
      unfinished: unfinished,
      passes: pass,
      checks: stepCounter,
      grantedCount: grantedCount,
      skippedCount: skippedCount,
      allocation: allocation,
      max: max,
      need: need,
      available: available,
      total: total,
      workFinal: work,
      steps: steps,
      trace: trace
    };
  }

  function findAllSafeSequences(state, limit) {
    var cap = Math.max(1, Math.min(120, Number(limit) || 60));
    var allocation = H.cloneMat(state.allocation);
    var max = H.cloneMat(state.max);
    var available = H.cloneVec(state.available);
    var need = H.computeNeed(allocation, max);
    var n = allocation.length;

    var sequences = [];
    var finish = new Array(n).fill(false);
    var path = [];
    var truncated = false;

    function backtrack(work) {
      if (sequences.length >= cap) {
        truncated = true;
        return;
      }
      if (path.length === n) {
        sequences.push(path.slice());
        return;
      }
      for (var i = 0; i < n; i++) {
        if (!finish[i] && H.vecLeq(need[i], work)) {
          finish[i] = true;
          path.push(i);
          backtrack(H.vecAdd(work, allocation[i]));
          path.pop();
          finish[i] = false;
          if (sequences.length >= cap) {
            truncated = true;
            return;
          }
        }
      }
    }

    backtrack(H.cloneVec(available));
    return {
      sequences: sequences,
      count: sequences.length,
      truncated: truncated,
      limit: cap,
      isSafe: sequences.length > 0
    };
  }

  window.BankerSim.safety = runSafety;
  window.BankerSim.findAllSafeSequences = findAllSafeSequences;
})();
