/* Code templates for Banker's Resource-Request Algorithm (Simple, C++, Python, JS) */
window.BANKER_CODE = window.BANKER_CODE || {};

window.BANKER_CODE.request = {
  pseudo: {
    lines: [
      'function requestResources(Pi, Request):',
      '  if not (Request <= Need[i]):',
      '    return ERROR                      // exceeds max claim',
      '  if not (Request <= Available):',
      '    return WAIT                       // not enough free',
      '  // Pretend to allocate resources:',
      '  Available -= Request; Allocation[i] += Request; Need[i] -= Request',
      '  if safetyCheck(Allocation, Need, Available) == SAFE:',
      '    return GRANT                      // commit changes',
      '  else:',
      '    restore old state; return ROLLBACK // deny request'
    ],
    map: {
      init: [1],
      err_need: [2, 3],
      chk_need: [2],
      err_avail: [4, 5],
      chk_avail: [4],
      tentative: [6, 7],
      safety_run: [8],
      safety_skip: [8],
      grant: [8, 9],
      rollback: [10, 11]
    }
  },
  cpp: {
    lines: [
      'Result requestResources(int i, const vector<int>& req) {',
      '    if (!leq(req, need[i]))',
      '        return Result::ERROR_EXCEEDS_NEED;',
      '    if (!leq(req, available))',
      '        return Result::MUST_WAIT;',
      '    auto oldAvail = available, oldAlloc = alloc[i], oldNeed = need[i];',
      '    for (int j = 0; j < m; j++) {',
      '        available[j] -= req[j]; alloc[i][j] += req[j]; need[i][j] -= req[j];',
      '    }',
      '    if (isSafe(alloc, need, available, seq))',
      '        return Result::GRANTED;       // keep new state',
      '    available = oldAvail; alloc[i] = oldAlloc; need[i] = oldNeed;',
      '    return Result::ROLLED_BACK;       // unsafe: restore',
      '}'
    ],
    map: {
      init: [1],
      err_need: [2, 3],
      chk_need: [2],
      err_avail: [4, 5],
      chk_avail: [4],
      tentative: [6, 7, 8, 9],
      safety_run: [10],
      safety_skip: [10],
      grant: [10, 11],
      rollback: [12, 13]
    }
  },
  python: {
    lines: [
      'def request_resources(i, req):',
      '    if any(req[j] > need[i][j] for j in range(m)):',
      '        return "ERROR"                # exceeds max claim',
      '    if any(req[j] > available[j] for j in range(m)):',
      '        return "WAIT"                 # resources unavailable',
      '    old = (available[:], alloc[i][:], need[i][:])',
      '    available = [available[j] - req[j] for j in range(m)]',
      '    alloc[i]  = [alloc[i][j]  + req[j] for j in range(m)]',
      '    need[i]   = [need[i][j]   - req[j] for j in range(m)]',
      '    safe, seq = is_safe(alloc, need, available)',
      '    if safe: return "GRANTED", seq',
      '    available, alloc[i], need[i] = old',
      '    return "ROLLBACK"                 # unsafe: restore'
    ],
    map: {
      init: [1],
      err_need: [2, 3],
      chk_need: [2],
      err_avail: [4, 5],
      chk_avail: [4],
      tentative: [6, 7, 8, 9],
      safety_run: [10],
      safety_skip: [10],
      grant: [10, 11],
      rollback: [12, 13]
    }
  },
  js: {
    lines: [
      'function requestResources(i, req) {',
      '  if (!leq(req, need[i])) return "ERROR";',
      '  if (!leq(req, available)) return "WAIT";',
      '  const oldA = [...available], oldAl = [...alloc[i]], oldN = [...need[i]];',
      '  for (let j = 0; j < m; j++) {',
      '    available[j] -= req[j]; alloc[i][j] += req[j]; need[i][j] -= req[j];',
      '  }',
      '  const res = runSafety(alloc, max, available);',
      '  if (res.isSafe) return { status: "GRANTED", seq: res.safeSeq };',
      '  available = oldA; alloc[i] = oldAl; need[i] = oldN;',
      '  return { status: "ROLLBACK" };      // unsafe: restore',
      '}'
    ],
    map: {
      init: [1],
      err_need: [2],
      chk_need: [2],
      err_avail: [3],
      chk_avail: [3],
      tentative: [4, 5, 6, 7],
      safety_run: [8],
      safety_skip: [8],
      grant: [8, 9],
      rollback: [10, 11]
    }
  }
};
