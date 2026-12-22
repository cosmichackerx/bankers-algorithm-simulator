# Banker's Algorithm Simulator (Deadlock Avoidance + C++17)

Interactive, step-by-step **Banker's Algorithm** deadlock avoidance simulator built with plain HTML, CSS, JavaScript, and SVG — works completely offline with zero build step — plus a complete standalone **C++17** console implementation (`cpp/bankers.cpp`).

Sibling projects in the same OS Simulator suite:
- [OS Scheduler Simulator](https://github.com/cosmichackerx/os-scheduler-simulator) (FCFS, SJF, SRTF, Round Robin)
- [Page Replacement Simulator](https://github.com/cosmichackerx/page-replacement-simulator) (FIFO, LRU, Optimal/OPT, Clock)

## Features

- **Safety Algorithm** (`safety.js`):
  - Computes `Need = Max − Allocation` automatically in real time.
  - Traces every pass (`Need[i] ≤ Work` → execute & release `Work += Allocation[i]`, or skip).
  - Detects both **SAFE** states (with full safe sequence) and **UNSAFE** states (with stuck processes).
- **Resource-Request Algorithm** (`request.js`):
  - Interactive request picker (`Pi` requests `[rA, rB, rC, ...]`).
  - Steps through all 3 checks: `Request ≤ Need[i]` (else **ERROR**), `Request ≤ Available` (else **WAIT**), and tentative allocation + nested Safety Check (**GRANTED** or **DENIED & ROLLED BACK**).
  - One-click **Commit Granted State** button to chain multiple safe requests!
- **All Safe Sequences Explorer**:
  - Enumerates valid safe execution sequences via backtracking (capped at 60 for readability).
- **3 Interactive Visual Modes** (playback-gated traveling process ID bubbles):
  - **Isometric Flow Diagram**: `Processes → Safety Gate (Need ≤ Work) → Resource Bank (Work) → Safe Sequence` with completion meter and skip/rollback loopback.
  - **Lifecycle State Diagram**: `Pending`, `Claim Check`, `Safety Check`, `Granted / Safe`, and `Wait / Rollback` ovals with curved transition arcs.
  - **Interactive Pipeline Canvas**: 8 draggable node cards with curved Bézier wires, pan/zoom, `Fit`, and `Reset Layout`.
- **Synchronized Code + Live Inline Values**:
  - **Simple (Pseudocode)**, **C++**, **Python**, and **JavaScript** tabs with Python Tutor-style `→` runtime badges, `Values: On / Off` toggle, and one-click copy.
- **GUI Interface (In-Browser C++ Console)**:
  - Interactive compiler-style tab: switch between **`cpp/bankers_simple.cpp`** (concise beginner version) and **`cpp/bankers.cpp`** (full menu-driven lab version).
  - Edit raw `stdin` values directly (or click **Sync from Matrices** / preset buttons), press **▶ Run C++** (or `Ctrl+Enter`), and inspect exact terminal-style `stdout` output offline with zero backend.
- **Standalone C++17 Implementations**:
  - **`cpp/bankers_simple.cpp`**: Concise beginner-friendly Safety Algorithm using `using namespace std;`, `vector`, and direct `cout`.
  - **`cpp/bankers.cpp`**: Zero-dependency lab-exam friendly implementation (`using namespace std;`, `char[]` / `const char*` + `snprintf()`, and direct `cout` printing — no `std::string` or `std::ostringstream`) covering Safety Algorithm trace, Resource-Request with rollback, backtracking All Safe Sequences, Classic Silberschatz preset, and custom input.
- **Editable Matrices, Presets & Theme**:
  - Resize processes `n` (2–6) and resource types `m` (2–4: `A–D`), edit any cell directly, load 6 built-in presets or generate random systems, and toggle Light / Dark mode (follows OS preference by default).

## Project Structure

```text
bankers-algorithm-simulator/
├── index.html
├── README.md
├── cpp/
│   ├── bankers_simple.cpp      # Concise beginner-friendly Safety Algorithm C++ example
│   └── bankers.cpp             # Complete standalone C++17 CLI implementation
├── css/
│   ├── base.css                # Indigo theme tokens, dark-mode toggle, layout, controls
│   ├── components.css          # Story, editable matrices, trace, sequences, code panel
│   └── visuals.css             # Isometric flow, state diagram, pipeline canvas
└── js/
    ├── app.js                  # Main UI controller & state management
    ├── core/
    │   ├── helpers.js          # Pure matrix math, validation, presets (no DOM)
    │   └── highlighter.js      # Syntax highlighter (incl. C++) & BANKER_CODE registry
    ├── algorithms/
    │   ├── safety.js           # Pure Safety Algorithm & All Safe Sequences DFS
    │   └── request.js          # Pure Resource-Request Algorithm w/ rollback
    ├── code/
    │   ├── safety-code.js      # Safety templates (Simple, C++, Python, JS)
    │   └── request-code.js     # Resource-Request templates
    ├── ui/
    │   ├── step-presenter.js   # Colors, badges, titles, math chips, trace text
    │   └── code-values.js      # Live inline debugger values beside code lines
    └── visuals/
        ├── flow-diagram.js     # Isometric SVG flow visualizer
        ├── state-diagram.js    # 5-oval lifecycle state diagram
        └── pipeline-canvas.js  # Draggable 8-node pipeline canvas
```

## Running the Web Simulator

Open `index.html` directly in any modern browser, or deploy directly with GitHub Pages.

### Keyboard Shortcuts
- `Space`: Auto Play / Pause
- `←` / `→`: Previous / Next step
- `R`: Reset to Step 0

## Compiling & Running the C++17 Implementations

```bash
# Simple concise version
g++ -std=c++17 -O2 -Wall -Wextra cpp/bankers_simple.cpp -o bankers_simple
./bankers_simple

# Full menu-driven version (Safety + Resource-Request w/ rollback + All Safe Sequences)
g++ -std=c++17 -O2 -Wall -Wextra cpp/bankers.cpp -o bankers
./bankers
```

### Example Preset Output (Silberschatz Classic 5×3)
- Safe Sequence: `<P1, P3, P4, P0, P2>`
- Final `Work` = `Total` = `[10, 5, 7]`
- Request `P1: [1, 0, 2]` → **GRANTED** (`<P1, P3, P4, P0, P2>`)
- Request `P4: [3, 3, 0]` → **DENIED & ROLLED BACK** (would create an unsafe state)
- Request `P0: [4, 2, 0]` → **MUST WAIT** (exceeds `Available [3, 3, 2]`)
- Request `P1: [2, 0, 0]` → **ERROR** (exceeds `Need[P1] [1, 2, 2]`)
