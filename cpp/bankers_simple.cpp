#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n, m;

    cout << "Enter number of processes: ";
    cin >> n;

    cout << "Enter number of resources: ";
    cin >> m;

    if (n <= 0 || m <= 0) {
        cout << "Invalid input!";
        return 0;
    }

    vector<vector<int>> alloc(n, vector<int>(m));
    vector<vector<int>> maxNeed(n, vector<int>(m));
    vector<vector<int>> need(n, vector<int>(m));

    vector<int> avail(m);

    cout << "\nEnter Allocation Matrix:\n";
    for (int i = 0; i < n; i++)
        for (int j = 0; j < m; j++)
            cin >> alloc[i][j];

    cout << "\nEnter Maximum Matrix:\n";
    for (int i = 0; i < n; i++)
        for (int j = 0; j < m; j++)
            cin >> maxNeed[i][j];

    cout << "\nEnter Available Resources:\n";
    for (int j = 0; j < m; j++)
        cin >> avail[j];

    // Calculate Need Matrix
    for (int i = 0; i < n; i++) {
        for (int j = 0; j < m; j++) {
            if (maxNeed[i][j] < alloc[i][j]) {
                cout << "Invalid allocation!";
                return 0;
            }
            need[i][j] = maxNeed[i][j] - alloc[i][j];
        }
    }

    vector<bool> finish(n, false);
    vector<int> safeSequence;
    vector<int> work = avail;

    // Safety Algorithm
    for (int count = 0; count < n; count++) {
        bool found = false;

        for (int i = 0; i < n; i++) {
            if (!finish[i]) {
                bool possible = true;

                for (int j = 0; j < m; j++) {
                    if (need[i][j] > work[j]) {
                        possible = false;
                        break;
                    }
                }

                if (possible) {
                    for (int j = 0; j < m; j++)
                        work[j] += alloc[i][j];

                    safeSequence.push_back(i);
                    finish[i] = true;
                    found = true;
                }
            }
        }

        if (!found)
            break;
    }

    if (safeSequence.size() == n) {
        cout << "\nSystem is in SAFE STATE\n";
        cout << "Safe Sequence: ";

        for (int p : safeSequence)
            cout << "P" << p << " ";

    } else {
        cout << "\nSystem is in UNSAFE STATE";
    }

    return 0;
}
