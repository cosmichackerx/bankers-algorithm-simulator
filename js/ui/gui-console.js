/* In-browser C++ Console Simulator ("GUI Interface" tab)
 * Executes exact matching logic for:
 *   1) cpp/bankers_simple.cpp  (user's concise beginner C++ program)
 *   2) cpp/bankers.cpp         (full lab-friendly C++17 implementation)
 * Works 100% offline with zero backend or external compiler required.
 */
(function () {
  'use strict';

  var H = window.BankerHelpers;

  var SIMPLE_CPP_SRC = [
    '#include <iostream>',
    '#include <vector>',
    'using namespace std;',
    '',
    'int main() {',
    '    int n, m;',
    '',
    '    cout << "Enter number of processes: ";',
    '    cin >> n;',
    '',
    '    cout << "Enter number of resources: ";',
    '    cin >> m;',
    '',
    '    if (n <= 0 || m <= 0) {',
    '        cout << "Invalid input!";',
    '        return 0;',
    '    }',
    '',
    '    vector<vector<int>> alloc(n, vector<int>(m));',
    '    vector<vector<int>> maxNeed(n, vector<int>(m));',
    '    vector<vector<int>> need(n, vector<int>(m));',
    '',
    '    vector<int> avail(m);',
    '',
    '    cout << "\\nEnter Allocation Matrix:\\n";',
    '    for (int i = 0; i < n; i++)',
    '        for (int j = 0; j < m; j++)',
    '            cin >> alloc[i][j];',
    '',
    '    cout << "\\nEnter Maximum Matrix:\\n";',
    '    for (int i = 0; i < n; i++)',
    '        for (int j = 0; j < m; j++)',
    '            cin >> maxNeed[i][j];',
    '',
    '    cout << "\\nEnter Available Resources:\\n";',
    '    for (int j = 0; j < m; j++)',
    '        cin >> avail[j];',
    '',
    '    // Calculate Need Matrix',
    '    for (int i = 0; i < n; i++) {',
    '        for (int j = 0; j < m; j++) {',
    '            if (maxNeed[i][j] < alloc[i][j]) {',
    '                cout << "Invalid allocation!";',
    '                return 0;',
    '            }',
    '            need[i][j] = maxNeed[i][j] - alloc[i][j];',
    '        }',
    '    }',
    '',
    '    vector<bool> finish(n, false);',
    '    vector<int> safeSequence;',
    '    vector<int> work = avail;',
    '',
    '    // Safety Algorithm',
    '    for (int count = 0; count < n; count++) {',
    '        bool found = false;',
    '',
    '        for (int i = 0; i < n; i++) {',
    '            if (!finish[i]) {',
    '                bool possible = true;',
    '',
    '                for (int j = 0; j < m; j++) {',
    '                    if (need[i][j] > work[j]) {',
    '                        possible = false;',
    '                        break;',
    '                    }',
    '                }',
    '',
    '                if (possible) {',
    '                    for (int j = 0; j < m; j++)',
    '                        work[j] += alloc[i][j];',
    '',
    '                    safeSequence.push_back(i);',
    '                    finish[i] = true;',
    '                    found = true;',
    '                }',
    '            }',
    '        }',
    '',
    '        if (!found)',
    '            break;',
    '    }',
    '',
    '    if (safeSequence.size() == n) {',
    '        cout << "\\nSystem is in SAFE STATE\\n";',
    '        cout << "Safe Sequence: ";',
    '',
    '        for (int p : safeSequence)',
    '            cout << "P" << p << " ";',
    '',
    '    } else {',
    '        cout << "\\nSystem is in UNSAFE STATE";',
    '    }',
    '',
    '    return 0;',
    '}'
  ].join('\n');

  function fmtStateToStdin(st) {
    var n = st.allocation.length;
    var m = st.available.length;
    var lines = [String(n), String(m), ''];
    for (var i = 0; i < n; i++) lines.push(st.allocation[i].join(' '));
    lines.push('');
    for (var r = 0; r < n; r++) lines.push(st.max[r].join(' '));
    lines.push('');
    lines.push(st.available.join(' '));
    return lines.join('\n');
  }

  function parseTokens(text) {
    var raw = String(text || '').trim();
    if (!raw) return { ok: true, tokens: [] };
    var parts = raw.split(/[\s,]+/).filter(Boolean);
    var nums = [];
    for (var i = 0; i < parts.length; i++) {
      if (!/^-?\d+$/.test(parts[i])) {
        return { ok: false, error: 'Non-integer token in input: "' + parts[i] + '". Use integers separated by spaces or newlines.' };
      }
      nums.push(parseInt(parts[i], 10));
    }
    return { ok: true, tokens: nums };
  }

  function parseStdinState(text) {
    var parsed = parseTokens(text);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    var tok = parsed.tokens;
    var pos = 0;
    if (tok.length < 2) {
      return { ok: false, error: 'Expected at least n (processes) and m (resources) as the first two integers.' };
    }
    var n = tok[pos++];
    var m = tok[pos++];
    if (n <= 0 || m <= 0) {
      return { ok: true, invalidDim: true, n: n, m: m };
    }
    if (n > 10 || m > 10) {
      return { ok: false, error: 'Keep n and m between 1 and 10 in the browser console.' };
    }
    var expected = n * m * 2 + m;
    if (tok.length - pos < expected) {
      return {
        ok: false,
        error: 'Need ' + expected + ' matrix/vector integers after n=' + n + ', m=' + m +
               ' (got ' + (tok.length - pos) + '). Format: Allocation (' + n + 'x' + m +
               '), Max (' + n + 'x' + m + '), Available (' + m + ').'
      };
    }

    var alloc = [];
    for (var i = 0; i < n; i++) {
      var ar = [];
      for (var j = 0; j < m; j++) ar.push(tok[pos++]);
      alloc.push(ar);
    }
    var max = [];
    for (var r = 0; r < n; r++) {
      var mr = [];
      for (var c = 0; c < m; c++) mr.push(tok[pos++]);
      max.push(mr);
    }
    var avail = [];
    for (var k = 0; k < m; k++) avail.push(tok[pos++]);

    return {
      ok: true,
      invalidDim: false,
      n: n,
      m: m,
      state: { allocation: alloc, max: max, available: avail }
    };
  }

  function runSimpleConsole(stdinText) {
    var parsed = parseStdinState(stdinText);
    if (!parsed.ok) {
      return { ok: false, exitCode: 1, output: 'Input Error: ' + parsed.error, status: 'error' };
    }

    var out = [];
    out.push('Enter number of processes: ' + parsed.n);
    out.push('Enter number of resources: ' + parsed.m);

    if (parsed.invalidDim) {
      out.push('Invalid input!');
      return { ok: true, exitCode: 0, output: out.join('\n'), status: 'invalid' };
    }

    var st = parsed.state;
    var n = parsed.n, m = parsed.m;

    out.push('');
    out.push('Enter Allocation Matrix:');
    for (var i = 0; i < n; i++) out.push(st.allocation[i].join(' '));

    out.push('');
    out.push('Enter Maximum Matrix:');
    for (var r = 0; r < n; r++) out.push(st.max[r].join(' '));

    out.push('');
    out.push('Enter Available Resources:');
    out.push(st.available.join(' '));

    // Exact Need Matrix validation from user's C++ code
    var need = [];
    for (var a = 0; a < n; a++) {
      var row = [];
      for (var b = 0; b < m; b++) {
        if (st.max[a][b] < st.allocation[a][b]) {
          out.push('Invalid allocation!');
          return { ok: true, exitCode: 0, output: out.join('\n'), status: 'invalid' };
        }
        row.push(st.max[a][b] - st.allocation[a][b]);
      }
      need.push(row);
    }

    // Exact Safety Algorithm loop from user's C++ code
    var finish = new Array(n).fill(false);
    var safeSeq = [];
    var work = st.available.slice();

    for (var count = 0; count < n; count++) {
      var found = false;
      for (var p = 0; p < n; p++) {
        if (!finish[p]) {
          var possible = true;
          for (var j = 0; j < m; j++) {
            if (need[p][j] > work[j]) { possible = false; break; }
          }
          if (possible) {
            for (var q = 0; q < m; q++) work[q] += st.allocation[p][q];
            safeSeq.push(p);
            finish[p] = true;
            found = true;
          }
        }
      }
      if (!found) break;
    }

    out.push('');
    if (safeSeq.length === n) {
      out.push('System is in SAFE STATE');
      out.push('Safe Sequence: ' + safeSeq.map(function (id) { return 'P' + id; }).join(' ') + ' ');
      return { ok: true, exitCode: 0, output: out.join('\n'), status: 'safe' };
    }
    out.push('System is in UNSAFE STATE');
    return { ok: true, exitCode: 0, output: out.join('\n'), status: 'unsafe' };
  }

  function padRight(s, w) {
    s = String(s);
    while (s.length < w) s += ' ';
    return s;
  }

  function repeatDash(count) {
    var s = '';
    for (var i = 0; i < count; i++) s += '-';
    return s;
  }

  function runFullConsole(stdinText, reqEnabled, reqPidRaw, reqVecText, showAllSeqs) {
    var parsed = parseStdinState(stdinText);
    if (!parsed.ok) {
      return { ok: false, exitCode: 1, output: 'Input Error: ' + parsed.error, status: 'error' };
    }
    if (parsed.invalidDim) {
      return { ok: true, exitCode: 1, output: 'Error: Process count (n) and resource count (m) must be positive.', status: 'invalid' };
    }

    var st = parsed.state;
    var n = parsed.n, m = parsed.m;
    for (var j = 0; j < m; j++) {
      if (st.available[j] < 0) return { ok: true, exitCode: 1, output: 'Error: Available resources cannot be negative.', status: 'invalid' };
    }
    for (var i = 0; i < n; i++) {
      for (var c = 0; c < m; c++) {
        if (st.allocation[i][c] < 0 || st.max[i][c] < 0) {
          return { ok: true, exitCode: 1, output: 'Error: Allocation and Max entries cannot be negative.', status: 'invalid' };
        }
        if (st.allocation[i][c] > st.max[i][c]) {
          return {
            ok: true,
            exitCode: 1,
            output: 'Error: Invalid input: Allocation[P' + i + '][R' + c + '] (' + st.allocation[i][c] + ') exceeds Max (' + st.max[i][c] + ').',
            status: 'invalid'
          };
        }
      }
    }

    var out = [];
    out.push('====================================================');
    out.push("  Banker's Algorithm — Deadlock Avoidance (C++17)");
    out.push('====================================================');

    var need = H.computeNeed(st.allocation, st.max);
    var total = H.computeTotal(st.allocation, st.available);
    var gw = m * 3 + 2;
    var border = '+------+' + repeatDash(gw) + '+' + repeatDash(gw) + '+' + repeatDash(gw) + '+';
    out.push('');
    out.push(border);
    out.push('| Proc | ' + padRight('Allocation', m * 3) + ' | ' + padRight('Max', m * 3) + ' | ' + padRight('Need (Max-Alloc)', m * 3) + ' |');
    var subHdr = '|      | ';
    for (var g = 0; g < 3; g++) {
      for (var r = 0; r < m; r++) subHdr += padRight(String.fromCharCode(65 + r), 3);
      subHdr += ' | ';
    }
    out.push(subHdr);
    out.push(border);
    for (var row = 0; row < n; row++) {
      var line = '| P' + padRight(String(row), 3) + ' | ';
      for (var a = 0; a < m; a++) line += padRight(String(st.allocation[row][a]), 3);
      line += ' | ';
      for (var b = 0; b < m; b++) line += padRight(String(st.max[row][b]), 3);
      line += ' | ';
      for (var d = 0; d < m; d++) line += padRight(String(need[row][d]), 3);
      line += ' |';
      out.push(line);
    }
    out.push(border);
    out.push('Available = ' + H.fmtVec(st.available) + '   Total = ' + H.fmtVec(total));

    function appendSafetyTrace(stateObj) {
      var sRes = window.BankerSim.safety(stateObj);
      out.push('');
      out.push('--- Safety Algorithm Trace ---');
      out.push('Initial Work = ' + H.fmtVec(stateObj.available));
      sRes.trace.forEach(function (tr) {
        if (tr.status === 'run') {
          out.push('  [Pass ' + tr.pass + '] P' + tr.pid + ' RUN  | Need ' + H.fmtVec(tr.needRow) +
                   ' <= Work ' + H.fmtVec(tr.workBefore) + ' -> Release ' + H.fmtVec(tr.allocRow) +
                   ' -> Work = ' + H.fmtVec(tr.workAfter));
        } else {
          out.push('  [Pass ' + tr.pass + '] P' + tr.pid + ' SKIP | Need ' + H.fmtVec(tr.needRow) +
                   ' >  Work ' + H.fmtVec(tr.workBefore));
        }
      });
      out.push('');
      if (sRes.isSafe) {
        out.push('=> SAFE STATE! Safe sequence: <' + sRes.safeSeq.map(function (x) { return 'P' + x; }).join(', ') +
                 '> | Final Work = ' + H.fmtVec(sRes.workFinal));
      } else {
        out.push('=> UNSAFE STATE! Stuck processes: ' + sRes.unfinished.join(' '));
      }
      return sRes;
    }

    var baseSafe = appendSafetyTrace(st);
    var overallStatus = baseSafe.isSafe ? 'safe' : 'unsafe';

    if (reqEnabled) {
      var reqParsed = parseTokens(reqVecText);
      var pid = Math.max(0, Math.min(n - 1, Math.floor(Number(reqPidRaw) || 0)));
      if (!reqParsed.ok || reqParsed.tokens.length < m) {
        out.push('');
        out.push('Request Input Error: enter ' + m + ' integers for Request[P' + pid + '].');
        return { ok: false, exitCode: 1, output: out.join('\n'), status: 'error' };
      }
      var req = reqParsed.tokens.slice(0, m);
      var rRes = window.BankerSim.request(st, pid, req);
      out.push('');
      out.push('--- Resource Request: P' + pid + ' requests ' + H.fmtVec(req) + ' ---');
      if (rRes.outcome === 'error') {
        out.push('  [Check 1 FAILED] Request ' + H.fmtVec(req) + ' exceeds Need[P' + pid + '] ' + H.fmtVec(need[pid]) + ' -> ERROR (exceeds maximum claim).');
        overallStatus = 'invalid';
      } else {
        out.push('  [Check 1 PASSED] Request <= Need[P' + pid + '] ' + H.fmtVec(need[pid]));
        if (rRes.outcome === 'wait') {
          out.push('  [Check 2 FAILED] Request ' + H.fmtVec(req) + ' > Available ' + H.fmtVec(st.available) + ' -> MUST WAIT.');
          overallStatus = 'unsafe';
        } else {
          out.push('  [Check 2 PASSED] Request <= Available ' + H.fmtVec(st.available));
          var tAvail = H.vecSub(st.available, req);
          var tAlloc = H.cloneMat(st.allocation);
          tAlloc[pid] = H.vecAdd(tAlloc[pid], req);
          out.push('  [Tentative] New Available = ' + H.fmtVec(tAvail) + ', Allocation[P' + pid + '] = ' + H.fmtVec(tAlloc[pid]));
          appendSafetyTrace({ allocation: tAlloc, max: st.max, available: tAvail });
          if (rRes.outcome === 'granted') {
            out.push('=> RESULT: GRANTED! New state is SAFE along <' + rRes.safeSeq.map(function (x) { return 'P' + x; }).join(', ') + '>.');
            overallStatus = 'safe';
          } else {
            out.push('=> RESULT: DENIED & ROLLED BACK! Granting would leave an UNSAFE state.');
            overallStatus = 'unsafe';
          }
        }
      }
    }

    if (showAllSeqs) {
      var all = window.BankerSim.findAllSafeSequences(st, 50);
      out.push('');
      if (!all.isSafe) {
        out.push('No valid safe sequences exist (UNSAFE state).');
      } else {
        out.push('Found ' + all.count + ' safe sequence(s)' + (all.truncated ? ' (showing first 50):' : ':'));
        all.sequences.forEach(function (seq, idx) {
          out.push('  ' + String(idx + 1).padStart(2, ' ') + '. <' + seq.map(function (x) { return 'P' + x; }).join(', ') + '>');
        });
      }
    }

    return { ok: true, exitCode: 0, output: out.join('\n'), status: overallStatus };
  }

  window.BankerGuiConsole = {
    SIMPLE_CPP_SRC: SIMPLE_CPP_SRC,
    fmtStateToStdin: fmtStateToStdin,
    runSimpleConsole: runSimpleConsole,
    runFullConsole: runFullConsole
  };
})();
