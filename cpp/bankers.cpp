/**
 * Banker's Algorithm — Deadlock Avoidance (C++17 Implementation)
 * ----------------------------------------------------------------
 * Implements:
 *   1. Need Matrix calculation:      Need[i][j] = Max[i][j] - Allocation[i][j]
 *   2. Safety Algorithm:             Finds a safe sequence or proves UNSAFE state
 *   3. Resource-Request Algorithm:   Checks Req <= Need, Req <= Available,
 *                                    tentatively allocates, tests safety,
 *                                    commits (GRANTED) or restores (ROLLBACK)
 *   4. All Safe Sequences Finder:    Backtracking enumerator (capped safely)
 *
 * Compile:
 *   g++ -std=c++17 -O2 -Wall -Wextra cpp/bankers.cpp -o bankers
 * Run:
 *   ./bankers
 */

#include <algorithm>
#include <iomanip>
#include <iostream>
#include <limits>
#include <sstream>
#include <string>
#include <vector>

using Matrix = std::vector<std::vector<int>>;
using Vector = std::vector<int>;

struct BankerState {
    int n = 0;            // Number of processes
    int m = 0;            // Number of resource types
    Matrix allocation;    // Currently allocated resources [n][m]
    Matrix max;           // Maximum declared demand [n][m]
    Vector available;     // Currently free resources [m]

    Matrix computeNeed() const {
        Matrix need(n, Vector(m, 0));
        for (int i = 0; i < n; ++i) {
            for (int j = 0; j < m; ++j) {
                need[i][j] = max[i][j] - allocation[i][j];
            }
        }
        return need;
    }

    Vector computeTotal() const {
        Vector total = available;
        for (int i = 0; i < n; ++i) {
            for (int j = 0; j < m; ++j) {
                total[j] += allocation[i][j];
            }
        }
        return total;
    }

    bool validate(std::string& error) const {
        if (n <= 0 || m <= 0) {
            error = "Process count (n) and resource count (m) must be positive.";
            return false;
        }
        for (int j = 0; j < m; ++j) {
            if (available[j] < 0) {
                error = "Available resources cannot be negative.";
                return false;
            }
        }
        for (int i = 0; i < n; ++i) {
            for (int j = 0; j < m; ++j) {
                if (allocation[i][j] < 0 || max[i][j] < 0) {
                    error = "Allocation and Max entries cannot be negative.";
                    return false;
                }
                if (allocation[i][j] > max[i][j]) {
                    std::ostringstream oss;
                    oss << "Invalid input: Allocation[P" << i << "][R" << j
                        << "] (" << allocation[i][j] << ") exceeds Max ("
                        << max[i][j] << ").";
                    error = oss.str();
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

static bool vecLeq(const Vector& a, const Vector& b) {
    for (std::size_t j = 0; j < a.size(); ++j) {
        if (a[j] > b[j]) return false;
    }
    return true;
}

static Vector vecAdd(const Vector& a, const Vector& b) {
    Vector out(a.size(), 0);
    for (std::size_t j = 0; j < a.size(); ++j) out[j] = a[j] + b[j];
    return out;
}

static Vector vecSub(const Vector& a, const Vector& b) {
    Vector out(a.size(), 0);
    for (std::size_t j = 0; j < a.size(); ++j) out[j] = a[j] - b[j];
    return out;
}

static std::string fmtVec(const Vector& v) {
    std::ostringstream oss;
    oss << "[";
    for (std::size_t j = 0; j < v.size(); ++j) {
        oss << v[j] << (j + 1 < v.size() ? ", " : "");
    }
    oss << "]";
    return oss.str();
}

static std::string fmtSeq(const std::vector<int>& seq) {
    std::ostringstream oss;
    oss << "<";
    for (std::size_t i = 0; i < seq.size(); ++i) {
        oss << "P" << seq[i] << (i + 1 < seq.size() ? ", " : "");
    }
    oss << ">";
    return oss.str();
}

static char resName(int j) {
    if (j >= 0 && j < 26) return static_cast<char>('A' + j);
    return '?';
}

static void printMatrices(const BankerState& s) {
    Matrix need = s.computeNeed();
    Vector total = s.computeTotal();

    std::cout << "\n+------+";
    for (int g = 0; g < 3; ++g) {
        std::cout << std::string(static_cast<std::size_t>(s.m * 3 + 2), '-') << "+";
    }
    std::cout << "\n| Proc | " << std::left << std::setw(s.m * 3) << "Allocation"
              << " | " << std::setw(s.m * 3) << "Max"
              << " | " << std::setw(s.m * 3) << "Need (Max-Alloc)" << " |\n";

    std::cout << "|      | ";
    for (int g = 0; g < 3; ++g) {
        for (int j = 0; j < s.m; ++j) std::cout << std::setw(3) << resName(j);
        std::cout << " | ";
    }
    std::cout << "\n+------+";
    for (int g = 0; g < 3; ++g) {
        std::cout << std::string(static_cast<std::size_t>(s.m * 3 + 2), '-') << "+";
    }
    std::cout << "\n";

    for (int i = 0; i < s.n; ++i) {
        std::cout << "| P" << std::left << std::setw(3) << i << " | ";
        for (int j = 0; j < s.m; ++j) std::cout << std::setw(3) << s.allocation[i][j];
        std::cout << " | ";
        for (int j = 0; j < s.m; ++j) std::cout << std::setw(3) << s.max[i][j];
        std::cout << " | ";
        for (int j = 0; j < s.m; ++j) std::cout << std::setw(3) << need[i][j];
        std::cout << " |\n";
    }

    std::cout << "+------+";
    for (int g = 0; g < 3; ++g) {
        std::cout << std::string(static_cast<std::size_t>(s.m * 3 + 2), '-') << "+";
    }
    std::cout << "\nAvailable = " << fmtVec(s.available)
              << "   Total = " << fmtVec(total) << "\n";
}

/**
 * Safety Algorithm
 * Returns true iff the state is SAFE, filling safeSeq with a valid execution order.
 */
static bool checkSafety(const BankerState& s, std::vector<int>& safeSeq, bool verbose = true) {
    Matrix need = s.computeNeed();
    Vector work = s.available;
    std::vector<bool> finish(static_cast<std::size_t>(s.n), false);
    safeSeq.clear();

    if (verbose) {
        std::cout << "\n--- Safety Algorithm Trace ---\n";
        std::cout << "Initial Work = " << fmtVec(work) << "\n";
    }

    int pass = 0;
    while (static_cast<int>(safeSeq.size()) < s.n) {
        ++pass;
        bool progressed = false;

        for (int i = 0; i < s.n; ++i) {
            if (finish[static_cast<std::size_t>(i)]) continue;

            if (vecLeq(need[static_cast<std::size_t>(i)], work)) {
                Vector before = work;
                work = vecAdd(work, s.allocation[static_cast<std::size_t>(i)]);
                finish[static_cast<std::size_t>(i)] = true;
                safeSeq.push_back(i);
                progressed = true;

                if (verbose) {
                    std::cout << "  [Pass " << pass << "] P" << i << " RUN  | Need "
                              << fmtVec(need[static_cast<std::size_t>(i)])
                              << " <= Work " << fmtVec(before)
                              << " -> Release " << fmtVec(s.allocation[static_cast<std::size_t>(i)])
                              << " -> Work = " << fmtVec(work) << "\n";
                }
            } else if (verbose) {
                std::cout << "  [Pass " << pass << "] P" << i << " SKIP | Need "
                          << fmtVec(need[static_cast<std::size_t>(i)])
                          << " >  Work " << fmtVec(work) << "\n";
            }
        }

        if (!progressed) break;
    }

    bool isSafe = (static_cast<int>(safeSeq.size()) == s.n);
    if (verbose) {
        if (isSafe) {
            std::cout << "\n=> SAFE STATE! Safe sequence: " << fmtSeq(safeSeq)
                      << " | Final Work = " << fmtVec(work) << "\n";
        } else {
            std::cout << "\n=> UNSAFE STATE! Stuck processes: ";
            for (int i = 0; i < s.n; ++i) {
                if (!finish[static_cast<std::size_t>(i)]) std::cout << "P" << i << " ";
            }
            std::cout << "\n";
        }
    }
    return isSafe;
}

/**
 * Resource-Request Algorithm
 * Modifies state ONLY when outcome == RequestOutcome::GRANTED.
 */
static RequestOutcome handleResourceRequest(BankerState& s, int pid, const Vector& req,
                                            std::vector<int>& safeSeq) {
    Matrix need = s.computeNeed();

    std::cout << "\n--- Resource Request: P" << pid << " requests " << fmtVec(req) << " ---\n";

    // Check 1: Request[i] <= Need[i]
    if (!vecLeq(req, need[static_cast<std::size_t>(pid)])) {
        std::cout << "  [Check 1 FAILED] Request " << fmtVec(req)
                  << " exceeds Need[P" << pid << "] "
                  << fmtVec(need[static_cast<std::size_t>(pid)])
                  << " -> ERROR (exceeds maximum claim).\n";
        return RequestOutcome::ERROR_EXCEEDS_NEED;
    }
    std::cout << "  [Check 1 PASSED] Request <= Need[P" << pid << "] "
              << fmtVec(need[static_cast<std::size_t>(pid)]) << "\n";

    // Check 2: Request[i] <= Available
    if (!vecLeq(req, s.available)) {
        std::cout << "  [Check 2 FAILED] Request " << fmtVec(req)
                  << " > Available " << fmtVec(s.available)
                  << " -> MUST WAIT.\n";
        return RequestOutcome::MUST_WAIT;
    }
    std::cout << "  [Check 2 PASSED] Request <= Available " << fmtVec(s.available) << "\n";

    // Check 3: Tentative allocation + Safety Check
    Vector oldAvailable = s.available;
    Vector oldAllocRow = s.allocation[static_cast<std::size_t>(pid)];

    s.available = vecSub(s.available, req);
    s.allocation[static_cast<std::size_t>(pid)] = vecAdd(oldAllocRow, req);

    std::cout << "  [Tentative] New Available = " << fmtVec(s.available)
              << ", Allocation[P" << pid << "] = "
              << fmtVec(s.allocation[static_cast<std::size_t>(pid)]) << "\n";

    if (checkSafety(s, safeSeq, true)) {
        std::cout << "=> RESULT: GRANTED! New state is SAFE along " << fmtSeq(safeSeq) << ".\n";
        return RequestOutcome::GRANTED;
    }

    // Unsafe — roll back!
    s.available = oldAvailable;
    s.allocation[static_cast<std::size_t>(pid)] = oldAllocRow;
    std::cout << "=> RESULT: DENIED & ROLLED BACK! Granting would leave an UNSAFE state.\n";
    return RequestOutcome::ROLLED_BACK;
}

/**
 * Enumerates valid safe sequences using backtracking (capped at maxCount).
 */
static void findAllSafeSequencesDFS(const BankerState& s, const Matrix& need, Vector& work,
                                    std::vector<bool>& finish, std::vector<int>& path,
                                    std::vector<std::vector<int>>& results,
                                    std::size_t maxCount, bool& truncated) {
    if (results.size() >= maxCount) {
        truncated = true;
        return;
    }
    if (static_cast<int>(path.size()) == s.n) {
        results.push_back(path);
        return;
    }
    for (int i = 0; i < s.n; ++i) {
        if (!finish[static_cast<std::size_t>(i)] && vecLeq(need[static_cast<std::size_t>(i)], work)) {
            finish[static_cast<std::size_t>(i)] = true;
            path.push_back(i);
            Vector nextWork = vecAdd(work, s.allocation[static_cast<std::size_t>(i)]);
            findAllSafeSequencesDFS(s, need, nextWork, finish, path, results, maxCount, truncated);
            path.pop_back();
            finish[static_cast<std::size_t>(i)] = false;
            if (results.size() >= maxCount) {
                truncated = true;
                return;
            }
        }
    }
}

static BankerState classicPreset() {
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

static int readInt(const std::string& prompt, int lo, int hi) {
    while (true) {
        std::cout << prompt;
        int val = 0;
        if (std::cin >> val && val >= lo && val <= hi) return val;
        std::cin.clear();
        std::cin.ignore(std::numeric_limits<std::streamsize>::max(), '\n');
        std::cout << "  Please enter an integer between " << lo << " and " << hi << ".\n";
    }
}

static BankerState readCustomState() {
    BankerState s;
    s.n = readInt("Number of processes (2-10): ", 2, 10);
    s.m = readInt("Number of resource types (1-10): ", 1, 10);
    s.allocation.assign(static_cast<std::size_t>(s.n), Vector(static_cast<std::size_t>(s.m), 0));
    s.max.assign(static_cast<std::size_t>(s.n), Vector(static_cast<std::size_t>(s.m), 0));
    s.available.assign(static_cast<std::size_t>(s.m), 0);

    std::cout << "Enter Allocation matrix (" << s.n << " rows x " << s.m << " ints):\n";
    for (int i = 0; i < s.n; ++i) {
        std::cout << "  P" << i << ": ";
        for (int j = 0; j < s.m; ++j) std::cin >> s.allocation[static_cast<std::size_t>(i)][static_cast<std::size_t>(j)];
    }

    std::cout << "Enter Max matrix (" << s.n << " rows x " << s.m << " ints):\n";
    for (int i = 0; i < s.n; ++i) {
        std::cout << "  P" << i << ": ";
        for (int j = 0; j < s.m; ++j) std::cin >> s.max[static_cast<std::size_t>(i)][static_cast<std::size_t>(j)];
    }

    std::cout << "Enter Available vector (" << s.m << " ints): ";
    for (int j = 0; j < s.m; ++j) std::cin >> s.available[static_cast<std::size_t>(j)];
    return s;
}

int main() {
    std::cout << "====================================================\n";
    std::cout << "  Banker's Algorithm — Deadlock Avoidance (C++17)\n";
    std::cout << "====================================================\n";
    std::cout << "1. Load Classic Textbook Preset (Silberschatz 5x3)\n";
    std::cout << "2. Enter Custom Matrices\n";
    int mode = readInt("Choose option [1-2]: ", 1, 2);

    BankerState state = (mode == 2) ? readCustomState() : classicPreset();
    std::string err;
    if (!state.validate(err)) {
        std::cerr << "\nError: " << err << "\n";
        return 1;
    }

    printMatrices(state);

    std::vector<int> safeSeq;
    checkSafety(state, safeSeq, true);

    while (true) {
        std::cout << "\n--- Menu ---\n";
        std::cout << "1. Run Safety Algorithm\n";
        std::cout << "2. Submit a Resource Request (with Rollback)\n";
        std::cout << "3. List All Valid Safe Sequences\n";
        std::cout << "4. Show Current Matrices\n";
        std::cout << "0. Exit\n";
        int choice = readInt("Select [0-4]: ", 0, 4);

        if (choice == 0) break;
        if (choice == 1) {
            checkSafety(state, safeSeq, true);
        } else if (choice == 2) {
            int pid = readInt("Requesting process index (0.." + std::to_string(state.n - 1) + "): ", 0, state.n - 1);
            Vector req(static_cast<std::size_t>(state.m), 0);
            std::cout << "Enter request vector (" << state.m << " ints): ";
            for (int j = 0; j < state.m; ++j) std::cin >> req[static_cast<std::size_t>(j)];
            handleResourceRequest(state, pid, req, safeSeq);
        } else if (choice == 3) {
            Matrix need = state.computeNeed();
            Vector work = state.available;
            std::vector<bool> finish(static_cast<std::size_t>(state.n), false);
            std::vector<int> path;
            std::vector<std::vector<int>> all;
            bool truncated = false;
            findAllSafeSequencesDFS(state, need, work, finish, path, all, 50, truncated);
            if (all.empty()) {
                std::cout << "\nNo valid safe sequences exist (UNSAFE state).\n";
            } else {
                std::cout << "\nFound " << all.size() << " safe sequence(s)"
                          << (truncated ? " (showing first 50):" : ":") << "\n";
                for (std::size_t k = 0; k < all.size(); ++k) {
                    std::cout << "  " << std::setw(2) << (k + 1) << ". " << fmtSeq(all[k]) << "\n";
                }
            }
        } else if (choice == 4) {
            printMatrices(state);
        }
    }

    return 0;
}
