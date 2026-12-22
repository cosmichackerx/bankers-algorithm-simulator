/**
 * Banker's Algorithm — Deadlock Avoidance (Clean C++17 Lab Implementation)
 * ------------------------------------------------------------------------
 * Uses `using namespace std;`, `char[]` / `const char*` + `snprintf()`,
 * and direct `cout` printing — NO `std::string`, NO `std::ostringstream`,
 * NO noisy `std::` prefixes!
 *
 * Implements:
 *   1. Need Matrix calculation:      Need[i][j] = Max[i][j] - Allocation[i][j]
 *   2. Safety Algorithm:             Finds a safe sequence or proves UNSAFE state
 *   3. Resource-Request Algorithm:   Checks Req <= Need, Req <= Available,
 *                                    tentatively allocates, tests safety,
 *                                    commits (GRANTED) or restores (ROLLBACK)
 *   4. All Safe Sequences Finder:    Backtracking enumerator (capped at 50)
 *
 * Compile:
 *   g++ -std=c++17 -O2 -Wall -Wextra cpp/bankers.cpp -o bankers
 * Run:
 *   ./bankers
 */

#include <cstdio>
#include <iomanip>
#include <iostream>
#include <limits>
#include <vector>

using namespace std;

using Matrix = vector<vector<int>>;
using Vector = vector<int>;

struct BankerState {
    int n = 0;            // Number of processes
    int m = 0;            // Number of resource types
    Matrix allocation;    // Currently allocated resources [n][m]
    Matrix max;           // Maximum declared demand [n][m]
    Vector available;     // Currently free resources [m]

    Matrix computeNeed() const {
        Matrix need(n, Vector(m, 0));
        for (int i = 0; i < n; i++) {
            for (int j = 0; j < m; j++) {
                need[i][j] = max[i][j] - allocation[i][j];
            }
        }
        return need;
    }

    Vector computeTotal() const {
        Vector total = available;
        for (int i = 0; i < n; i++) {
            for (int j = 0; j < m; j++) {
                total[j] += allocation[i][j];
            }
        }
        return total;
    }

    bool validate(char error[], int size) const {
        if (n <= 0 || m <= 0) {
            snprintf(error, size, "Process count (n) and resource count (m) must be positive.");
            return false;
        }
        for (int j = 0; j < m; j++) {
            if (available[j] < 0) {
                snprintf(error, size, "Available resources cannot be negative.");
                return false;
            }
        }
        for (int i = 0; i < n; i++) {
            for (int j = 0; j < m; j++) {
                if (allocation[i][j] < 0 || max[i][j] < 0) {
                    snprintf(error, size, "Allocation and Max entries cannot be negative.");
                    return false;
                }
                if (allocation[i][j] > max[i][j]) {
                    snprintf(error, size,
                             "Invalid input: Allocation[P%d][R%d] (%d) exceeds Max (%d).",
                             i, j, allocation[i][j], max[i][j]);
                    return false;
                }
            }
        }
        return true;
    }
};

enum class RequestOutcome {
    GRANTED,
    ERROR_EXCEEDS_NEED,
    MUST_WAIT,
    ROLLED_BACK
};

// ---------- Vector & Printing Helpers ----------

bool vecLeq(const Vector& a, const Vector& b) {
    for (int j = 0; j < (int)a.size(); j++) {
        if (a[j] > b[j]) return false;
    }
    return true;
}

Vector vecAdd(const Vector& a, const Vector& b) {
    Vector out(a.size(), 0);
    for (int j = 0; j < (int)a.size(); j++) {
        out[j] = a[j] + b[j];
    }
    return out;
}

Vector vecSub(const Vector& a, const Vector& b) {
    Vector out(a.size(), 0);
    for (int j = 0; j < (int)a.size(); j++) {
        out[j] = a[j] - b[j];
    }
    return out;
}

void printVec(const Vector& v) {
    cout << "[";
    for (int j = 0; j < (int)v.size(); j++) {
        cout << v[j];
        if (j + 1 < (int)v.size()) cout << ", ";
    }
    cout << "]";
}

void printSeq(const vector<int>& seq) {
    cout << "<";
    for (int i = 0; i < (int)seq.size(); i++) {
        cout << "P" << seq[i];
        if (i + 1 < (int)seq.size()) cout << ", ";
    }
    cout << ">";
}

void printDashes(int count) {
    for (int i = 0; i < count; i++) cout << '-';
}

char resName(int j) {
    if (j >= 0 && j < 26) return (char)('A' + j);
    return '?';
}

void printMatrices(const BankerState& s) {
    Matrix need = s.computeNeed();
    Vector total = s.computeTotal();
    int width = s.m * 3 + 2;

    cout << "\n+------+";
    for (int g = 0; g < 3; g++) { printDashes(width); cout << "+"; }

    cout << "\n| Proc | " << left << setw(s.m * 3) << "Allocation"
         << " | " << setw(s.m * 3) << "Max"
         << " | " << setw(s.m * 3) << "Need (Max-Alloc)" << " |\n";

    cout << "|      | ";
    for (int g = 0; g < 3; g++) {
        for (int j = 0; j < s.m; j++) cout << setw(3) << resName(j);
        cout << " | ";
    }

    cout << "\n+------+";
    for (int g = 0; g < 3; g++) { printDashes(width); cout << "+"; }
    cout << "\n";

    for (int i = 0; i < s.n; i++) {
        cout << "| P" << left << setw(3) << i << " | ";
        for (int j = 0; j < s.m; j++) cout << setw(3) << s.allocation[i][j];
        cout << " | ";
        for (int j = 0; j < s.m; j++) cout << setw(3) << s.max[i][j];
        cout << " | ";
        for (int j = 0; j < s.m; j++) cout << setw(3) << need[i][j];
        cout << " |\n";
    }

    cout << "+------+";
    for (int g = 0; g < 3; g++) { printDashes(width); cout << "+"; }
    cout << "\nAvailable = ";
    printVec(s.available);
    cout << "   Total = ";
    printVec(total);
    cout << "\n";
}

// ---------- Safety Algorithm ----------

bool checkSafety(const BankerState& s, vector<int>& safeSeq, bool verbose = true) {
    Matrix need = s.computeNeed();
    Vector work = s.available;
    vector<bool> finish(s.n, false);
    safeSeq.clear();

    if (verbose) {
        cout << "\n--- Safety Algorithm Trace ---\n";
        cout << "Initial Work = ";
        printVec(work);
        cout << "\n";
    }

    int pass = 0;
    while ((int)safeSeq.size() < s.n) {
        pass++;
        bool progressed = false;

        for (int i = 0; i < s.n; i++) {
            if (finish[i]) continue;

            if (vecLeq(need[i], work)) {
                Vector before = work;
                work = vecAdd(work, s.allocation[i]);
                finish[i] = true;
                safeSeq.push_back(i);
                progressed = true;

                if (verbose) {
                    cout << "  [Pass " << pass << "] P" << i << " RUN  | Need ";
                    printVec(need[i]);
                    cout << " <= Work ";
                    printVec(before);
                    cout << " -> Release ";
                    printVec(s.allocation[i]);
                    cout << " -> Work = ";
                    printVec(work);
                    cout << "\n";
                }
            } else if (verbose) {
                cout << "  [Pass " << pass << "] P" << i << " SKIP | Need ";
                printVec(need[i]);
                cout << " >  Work ";
                printVec(work);
                cout << "\n";
            }
        }

        if (!progressed) break;
    }

    bool isSafe = ((int)safeSeq.size() == s.n);
    if (verbose) {
        if (isSafe) {
            cout << "\n=> SAFE STATE! Safe sequence: ";
            printSeq(safeSeq);
            cout << " | Final Work = ";
            printVec(work);
            cout << "\n";
        } else {
            cout << "\n=> UNSAFE STATE! Stuck processes: ";
            for (int i = 0; i < s.n; i++) {
                if (!finish[i]) cout << "P" << i << " ";
            }
            cout << "\n";
        }
    }
    return isSafe;
}

// ---------- Resource-Request Algorithm ----------

RequestOutcome handleResourceRequest(BankerState& s, int pid, const Vector& req,
                                     vector<int>& safeSeq) {
    Matrix need = s.computeNeed();

    cout << "\n--- Resource Request: P" << pid << " requests ";
    printVec(req);
    cout << " ---\n";

    // Check 1: Request[i] <= Need[i]
    if (!vecLeq(req, need[pid])) {
        cout << "  [Check 1 FAILED] Request ";
        printVec(req);
        cout << " exceeds Need[P" << pid << "] ";
        printVec(need[pid]);
        cout << " -> ERROR (exceeds maximum claim).\n";
        return RequestOutcome::ERROR_EXCEEDS_NEED;
    }
    cout << "  [Check 1 PASSED] Request <= Need[P" << pid << "] ";
    printVec(need[pid]);
    cout << "\n";

    // Check 2: Request[i] <= Available
    if (!vecLeq(req, s.available)) {
        cout << "  [Check 2 FAILED] Request ";
        printVec(req);
        cout << " > Available ";
        printVec(s.available);
        cout << " -> MUST WAIT.\n";
        return RequestOutcome::MUST_WAIT;
    }
    cout << "  [Check 2 PASSED] Request <= Available ";
    printVec(s.available);
    cout << "\n";

    // Check 3: Tentative allocation + Safety Check
    Vector oldAvailable = s.available;
    Vector oldAllocRow = s.allocation[pid];

    s.available = vecSub(s.available, req);
    s.allocation[pid] = vecAdd(oldAllocRow, req);

    cout << "  [Tentative] New Available = ";
    printVec(s.available);
    cout << ", Allocation[P" << pid << "] = ";
    printVec(s.allocation[pid]);
    cout << "\n";

    if (checkSafety(s, safeSeq, true)) {
        cout << "=> RESULT: GRANTED! New state is SAFE along ";
        printSeq(safeSeq);
        cout << ".\n";
        return RequestOutcome::GRANTED;
    }

    // Unsafe — roll back!
    s.available = oldAvailable;
    s.allocation[pid] = oldAllocRow;
    cout << "=> RESULT: DENIED & ROLLED BACK! Granting would leave an UNSAFE state.\n";
    return RequestOutcome::ROLLED_BACK;
}

// ---------- All Safe Sequences (Backtracking) ----------

void findAllSafeSequencesDFS(const BankerState& s, const Matrix& need, Vector& work,
                             vector<bool>& finish, vector<int>& path,
                             vector<vector<int>>& results,
                             int maxCount, bool& truncated) {
    if ((int)results.size() >= maxCount) {
        truncated = true;
        return;
    }
    if ((int)path.size() == s.n) {
        results.push_back(path);
        return;
    }
    for (int i = 0; i < s.n; i++) {
        if (!finish[i] && vecLeq(need[i], work)) {
            finish[i] = true;
            path.push_back(i);
            Vector nextWork = vecAdd(work, s.allocation[i]);
            findAllSafeSequencesDFS(s, need, nextWork, finish, path, results, maxCount, truncated);
            path.pop_back();
            finish[i] = false;
            if ((int)results.size() >= maxCount) {
                truncated = true;
                return;
            }
        }
    }
}

// ---------- Presets & Input Helpers ----------

BankerState classicPreset() {
    BankerState s;
    s.n = 5;
    s.m = 3;
    s.allocation = {
        {0, 1, 0},
        {2, 0, 0},
        {3, 0, 2},
        {2, 1, 1},
        {0, 0, 2}
    };
    s.max = {
        {7, 5, 3},
        {3, 2, 2},
        {9, 0, 2},
        {2, 2, 2},
        {4, 3, 3}
    };
    s.available = {3, 3, 2};
    return s;
}

int readInt(const char* prompt, int lo, int hi) {
    while (true) {
        cout << prompt;
        int val = 0;
        if (cin >> val && val >= lo && val <= hi) return val;
        cin.clear();
        cin.ignore(numeric_limits<streamsize>::max(), '\n');
        cout << "  Please enter an integer between " << lo << " and " << hi << ".\n";
    }
}

BankerState readCustomState() {
    BankerState s;
    s.n = readInt("Number of processes (2-10): ", 2, 10);
    s.m = readInt("Number of resource types (1-10): ", 1, 10);
    s.allocation.assign(s.n, Vector(s.m, 0));
    s.max.assign(s.n, Vector(s.m, 0));
    s.available.assign(s.m, 0);

    cout << "Enter Allocation matrix (" << s.n << " rows x " << s.m << " ints):\n";
    for (int i = 0; i < s.n; i++) {
        cout << "  P" << i << ": ";
        for (int j = 0; j < s.m; j++) cin >> s.allocation[i][j];
    }

    cout << "Enter Max matrix (" << s.n << " rows x " << s.m << " ints):\n";
    for (int i = 0; i < s.n; i++) {
        cout << "  P" << i << ": ";
        for (int j = 0; j < s.m; j++) cin >> s.max[i][j];
    }

    cout << "Enter Available vector (" << s.m << " ints): ";
    for (int j = 0; j < s.m; j++) cin >> s.available[j];
    return s;
}

int main() {
    cout << "====================================================\n";
    cout << "  Banker's Algorithm — Deadlock Avoidance (C++17)\n";
    cout << "====================================================\n";
    cout << "1. Load Classic Textbook Preset (Silberschatz 5x3)\n";
    cout << "2. Enter Custom Matrices\n";
    int mode = readInt("Choose option [1-2]: ", 1, 2);

    BankerState state = (mode == 2) ? readCustomState() : classicPreset();
    char err[200];
    if (!state.validate(err, sizeof(err))) {
        cerr << "\nError: " << err << "\n";
        return 1;
    }

    printMatrices(state);

    vector<int> safeSeq;
    checkSafety(state, safeSeq, true);

    while (true) {
        cout << "\n--- Menu ---\n";
        cout << "1. Run Safety Algorithm\n";
        cout << "2. Submit a Resource Request (with Rollback)\n";
        cout << "3. List All Valid Safe Sequences\n";
        cout << "4. Show Current Matrices\n";
        cout << "0. Exit\n";
        int choice = readInt("Select [0-4]: ", 0, 4);

        if (choice == 0) break;

        if (choice == 1) {
            checkSafety(state, safeSeq, true);
        } else if (choice == 2) {
            char prompt[100];
            snprintf(prompt, sizeof(prompt),
                     "Requesting process index (0..%d): ", state.n - 1);
            int pid = readInt(prompt, 0, state.n - 1);

            Vector req(state.m, 0);
            cout << "Enter request vector (" << state.m << " ints): ";
            for (int j = 0; j < state.m; j++) cin >> req[j];
            handleResourceRequest(state, pid, req, safeSeq);
        } else if (choice == 3) {
            Matrix need = state.computeNeed();
            Vector work = state.available;
            vector<bool> finish(state.n, false);
            vector<int> path;
            vector<vector<int>> all;
            bool truncated = false;
            findAllSafeSequencesDFS(state, need, work, finish, path, all, 50, truncated);

            if (all.empty()) {
                cout << "\nNo valid safe sequences exist (UNSAFE state).\n";
            } else {
                cout << "\nFound " << all.size() << " safe sequence(s)"
                     << (truncated ? " (showing first 50):" : ":") << "\n";
                for (int k = 0; k < (int)all.size(); k++) {
                    cout << "  " << setw(2) << (k + 1) << ". ";
                    printSeq(all[k]);
                    cout << "\n";
                }
            }
        } else if (choice == 4) {
            printMatrices(state);
        }
    }

    return 0;
}
