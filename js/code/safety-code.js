/* Code templates for Banker's Safety Algorithm (Simple, C++, Python, JS) */
window.BANKER_CODE = window.BANKER_CODE || {};

window.BANKER_CODE.safety = {
  pseudo: {
    lines: [
      'Work = copy(Available)',
      'Finish = [false, false, ..., false]   // size n',
      'SafeSeq = empty list',
      'repeat:',
      '  for each process Pi with Finish[i] == false:',
      '    if Need[i] <= Work:',
      '      Work = Work + Allocation[i]     // release resources',
      '      Finish[i] = true; append Pi to SafeSeq',
      '    else: skip Pi for now             // wait for more Work',
      'until no process can progress',
      'if len(SafeSeq) == n: return SAFE, SafeSeq',
      'else: return UNSAFE                   // deadlock risk!'
    ],
    map: { init: [1, 2, 3], release: [6, 7, 8], skip: [5, 6, 9], safe: [11], unsafe: [12] }
  },
  cpp: {
    lines: [
      'vector<int> work = available;',
      'vector<bool> finish(n, false);',
      'vector<int> safeSeq;',
      'while ((int)safeSeq.size() < n) {',
      '    bool found = false;',
      '    for (int i = 0; i < n; i++) {',
      '        if (!finish[i] && leq(need[i], work)) {',
      '            for (int j = 0; j < m; j++) work[j] += alloc[i][j];',
      '            finish[i] = true; safeSeq.push_back(i);',
      '            found = true;',
      '        } // else skip Pi until next pass',
      '    }',
      '    if (!found) return false;         // UNSAFE state',
      '}',
      'return true;                          // SAFE: safeSeq'
    ],
    map: { init: [1, 2, 3], release: [7, 8, 9, 10], skip: [7, 11], safe: [15], unsafe: [13] }
  },
  python: {
    lines: [
      'work = available[:]',
      'finish = [False] * n',
      'safe_seq = []',
      'while len(safe_seq) < n:',
      '    found = False',
      '    for i in range(n):',
      '        if not finish[i] and all(need[i][j] <= work[j] for j in range(m)):',
      '            work = [work[j] + alloc[i][j] for j in range(m)]',
      '            finish[i] = True; safe_seq.append(f"P{i}")',
      '            found = True',
      '        # else skip Pi for now',
      '    if not found:',
      '        return False, []              # UNSAFE state',
      'return True, safe_seq                 # SAFE state'
    ],
    map: { init: [1, 2, 3], release: [7, 8, 9, 10], skip: [7, 11], safe: [14], unsafe: [13] }
  },
  js: {
    lines: [
      'const work = [...available];',
      'const finish = Array(n).fill(false);',
      'const safeSeq = [];',
      'while (safeSeq.length < n) {',
      '  let found = false;',
      '  for (let i = 0; i < n; i++) {',
      '    if (!finish[i] && need[i].every((v, j) => v <= work[j])) {',
      '      for (let j = 0; j < m; j++) work[j] += alloc[i][j];',
      '      finish[i] = true; safeSeq.push(i);',
      '      found = true;',
      '    } // else skip Pi for now',
      '  }',
      '  if (!found) return { safe: false }; // UNSAFE',
      '}',
      'return { safe: true, safeSeq };       // SAFE'
    ],
    map: { init: [1, 2, 3], release: [7, 8, 9, 10], skip: [7, 11], safe: [15], unsafe: [13] }
  }
};
