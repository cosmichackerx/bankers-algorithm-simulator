/* Pure shared helpers, math utilities, and presets for Banker's Algorithm (zero UI / HTML / DOM) */
(function () {
  'use strict';

  var RES_NAMES = ['A', 'B', 'C', 'D'];

  function cloneVec(v) {
    return (v || []).map(function (x) { return Number(x) || 0; });
  }

  function cloneMat(m) {
    return (m || []).map(cloneVec);
  }

  function computeNeed(allocation, max) {
    var n = allocation.length;
    var need = [];
    for (var i = 0; i < n; i++) {
      var row = [];
      for (var j = 0; j < max[i].length; j++) {
        row.push((Number(max[i][j]) || 0) - (Number(allocation[i][j]) || 0));
      }
      need.push(row);
    }
    return need;
  }

  function computeTotal(allocation, available) {
    var m = available.length;
    var total = cloneVec(available);
    for (var i = 0; i < allocation.length; i++) {
      for (var j = 0; j < m; j++) {
        total[j] += Number(allocation[i][j]) || 0;
      }
    }
    return total;
  }

  function vecLeq(a, b) {
    for (var j = 0; j < a.length; j++) {
      if (a[j] > b[j]) return false;
    }
    return true;
  }

  function vecAdd(a, b) {
    var out = new Array(a.length);
    for (var j = 0; j < a.length; j++) out[j] = a[j] + b[j];
    return out;
  }

  function vecSub(a, b) {
    var out = new Array(a.length);
    for (var j = 0; j < a.length; j++) out[j] = a[j] - b[j];
    return out;
  }

  function fmtVec(v) {
    return '[' + (v || []).join(', ') + ']';
  }

  function fmtSeq(seq) {
    if (!seq || seq.length === 0) return '⟨ ⟩';
    return '⟨' + seq.map(function (i) { return 'P' + i; }).join(', ') + '⟩';
  }

  function fmtFinish(finish) {
    return '[' + (finish || []).map(function (f) { return f ? 'T' : 'F'; }).join(',') + ']';
  }

  function resourceLabels(m) {
    var out = [];
    for (var j = 0; j < m; j++) out.push(RES_NAMES[j] || ('R' + j));
    return out;
  }

  function validateSystem(state) {
    if (!state || !Array.isArray(state.allocation) || !Array.isArray(state.max) || !Array.isArray(state.available)) {
      return { ok: false, error: 'System matrices are missing.' };
    }
    var n = state.allocation.length;
    var m = state.available.length;
    if (n < 2 || n > 6) return { ok: false, error: 'Number of processes (n) must be between 2 and 6.' };
    if (m < 2 || m > 4) return { ok: false, error: 'Number of resource types (m) must be between 2 and 4.' };

    for (var j = 0; j < m; j++) {
      var av = state.available[j];
      if (!Number.isInteger(av) || av < 0 || av > 99) {
        return { ok: false, error: 'Available[' + resourceLabels(m)[j] + '] must be an integer between 0 and 99.' };
      }
    }

    for (var i = 0; i < n; i++) {
      for (var k = 0; k < m; k++) {
        var al = state.allocation[i][k];
        var mx = state.max[i][k];
        var rn = resourceLabels(m)[k];
        if (!Number.isInteger(al) || al < 0 || al > 99) {
          return { ok: false, error: 'Allocation[P' + i + '][' + rn + '] must be an integer 0–99.' };
        }
        if (!Number.isInteger(mx) || mx < 0 || mx > 99) {
          return { ok: false, error: 'Max[P' + i + '][' + rn + '] must be an integer 0–99.' };
        }
        if (al > mx) {
          return { ok: false, error: 'Allocation[P' + i + '][' + rn + '] (' + al + ') cannot exceed Max[P' + i + '][' + rn + '] (' + mx + ').' };
        }
      }
    }
    return { ok: true };
  }

  function makeClassicState() {
    return {
      allocation: [
        [0, 1, 0],
        [2, 0, 0],
        [3, 0, 2],
        [2, 1, 1],
        [0, 0, 2]
      ],
      max: [
        [7, 5, 3],
        [3, 2, 2],
        [9, 0, 2],
        [2, 2, 2],
        [4, 3, 3]
      ],
      available: [3, 3, 2]
    };
  }

  var PRESETS = {
    textbook: {
      label: 'Classic Textbook (Safe)',
      state: makeClassicState(),
      reqPid: 1,
      reqVec: [1, 0, 2]
    },
    unsafe_req: {
      label: 'Unsafe Request (P4: 3,3,0 → Rollback)',
      state: makeClassicState(),
      reqPid: 4,
      reqVec: [3, 3, 0]
    },
    wait_req: {
      label: 'Insufficient Available (P0: 4,2,0 → Wait)',
      state: makeClassicState(),
      reqPid: 0,
      reqVec: [4, 2, 0]
    },
    exceed_req: {
      label: 'Exceeds Need (P1: 2,0,0 → Error)',
      state: makeClassicState(),
      reqPid: 1,
      reqVec: [2, 0, 0]
    },
    unsafe_state: {
      label: 'Unsafe System (0 Safe Sequences)',
      state: {
        allocation: [
          [1, 0, 1],
          [1, 1, 0],
          [0, 1, 1],
          [1, 0, 0]
        ],
        max: [
          [3, 2, 2],
          [3, 3, 2],
          [2, 3, 3],
          [3, 2, 2]
        ],
        available: [1, 1, 1]
      },
      reqPid: 0,
      reqVec: [1, 0, 0]
    },
    four_res: {
      label: '4-Resource System (A, B, C, D)',
      state: {
        allocation: [
          [0, 0, 1, 2],
          [1, 0, 0, 0],
          [1, 3, 5, 4],
          [0, 6, 3, 2],
          [0, 0, 1, 4]
        ],
        max: [
          [0, 0, 1, 2],
          [1, 7, 5, 0],
          [2, 3, 5, 6],
          [0, 6, 5, 2],
          [0, 6, 5, 6]
        ],
        available: [1, 5, 2, 0]
      },
      reqPid: 1,
      reqVec: [0, 4, 2, 0]
    }
  };

  function generateRandomSystem(n, m) {
    var procCount = Math.max(2, Math.min(6, Number(n) || 5));
    var resCount = Math.max(2, Math.min(4, Number(m) || 3));
    var allocation = [];
    var max = [];
    var makeSafe = Math.random() < 0.72;

    for (var i = 0; i < procCount; i++) {
      var aRow = [];
      var mRow = [];
      for (var j = 0; j < resCount; j++) {
        var al = Math.floor(Math.random() * 4);
        var nd = Math.floor(Math.random() * 5);
        aRow.push(al);
        mRow.push(al + nd);
      }
      allocation.push(aRow);
      max.push(mRow);
    }

    var available = [];
    if (makeSafe) {
      var need = computeNeed(allocation, max);
      var order = [];
      for (var p = 0; p < procCount; p++) order.push(p);
      for (var s = order.length - 1; s > 0; s--) {
        var r = Math.floor(Math.random() * (s + 1));
        var tmp = order[s]; order[s] = order[r]; order[r] = tmp;
      }
      var work = new Array(resCount).fill(0);
      var initial = new Array(resCount).fill(0);
      for (var idx = 0; idx < order.length; idx++) {
        var pid = order[idx];
        for (var c = 0; c < resCount; c++) {
          if (work[c] < need[pid][c]) {
            var deficit = need[pid][c] - work[c];
            initial[c] += deficit;
            work[c] += deficit;
          }
          work[c] += allocation[pid][c];
        }
      }
      for (var q = 0; q < resCount; q++) {
        available.push(initial[q] + (Math.random() < 0.35 ? 1 : 0));
      }
    } else {
      for (var z = 0; z < resCount; z++) {
        available.push(Math.floor(Math.random() * 2));
      }
    }

    var reqPid = Math.floor(Math.random() * procCount);
    var reqNeed = computeNeed(allocation, max)[reqPid];
    var reqVec = reqNeed.map(function (nv, j) {
      var upper = Math.min(nv, available[j] + 1);
      return upper > 0 ? Math.floor(Math.random() * (upper + 1)) : 0;
    });
    if (reqVec.every(function (x) { return x === 0; })) {
      for (var d = 0; d < resCount; d++) {
        if (reqNeed[d] > 0) { reqVec[d] = 1; break; }
      }
    }

    return {
      state: { allocation: allocation, max: max, available: available },
      reqPid: reqPid,
      reqVec: reqVec
    };
  }

  window.BankerHelpers = {
    RES_NAMES: RES_NAMES,
    cloneVec: cloneVec,
    cloneMat: cloneMat,
    computeNeed: computeNeed,
    computeTotal: computeTotal,
    vecLeq: vecLeq,
    vecAdd: vecAdd,
    vecSub: vecSub,
    fmtVec: fmtVec,
    fmtSeq: fmtSeq,
    fmtFinish: fmtFinish,
    resourceLabels: resourceLabels,
    validateSystem: validateSystem,
    generateRandomSystem: generateRandomSystem
  };

  window.BankerSim = {
    presets: PRESETS
  };
})();
