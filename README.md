# The Crisis Manager — Hackathon Problem 3

A constraint-aware festival planner and live disruption simulator for **Problem 3: The Crisis Manager** (*5,000 attendees, 50 volunteers, 10 venues, 30 events, INR 5 lakh budget*).

## Key Features
- **Feasible Baseline Planner**: Optimizes event placement across time slots, venue capacities, volunteer shift availability, priorities, and operating costs.
- **Sequential Disruption Processor**: Applies updates in chronological order (speaker cancellation → dual venue closure → sponsor withdrawal / budget cut) while freezing completed events.
- **Hard Constraint Auditor**: Enforces zero room/volunteer double-booking, strict venue capacity (`capacity >= attendees`), minimum staffing, and revised budget limits (`infeasible assignments = 0`).
- **1-Hop Chain Relocation & Cost Downgrade**: Moves displaced high-priority events (e.g., the Demo Case 200-attendee workshop into the 220-seat room, never cramming into a 120-seat room) and downgrades oversized rooms to save events under budget cuts.
- **100-Point Case Score & Explainable Change Log**: Scores every step across Completed Events (30), Budget Efficiency (20), Resource Allocation (20), Disruption Adaptation (20), and Consistency (10), with full before/after change logs and reasons.
- **Interactive Command Center Dashboard**: Switch between the **Full 30-Event Festival** and the **Exact Demo Case**, inject custom live disruptions, upload custom `.json`/`.csv` datasets, and export `.md` / `.csv` / `.json` reports.

## Quick Start

### 1. Open the Interactive Web Dashboard (Zero-Install)
Open [dashboard/index.html](file:///C:/Users/Tanishk%20Chauhan/.gemini/antigravity/scratch/crisis-manager/dashboard/index.html) directly in Chrome or Edge. It works completely offline with built-in datasets, live custom disruption injection, CSV/JSON upload, and report export.

### 2. Run the Python CLI & Exporters
```powershell
python -m engine.cli --dataset full --out-dir ./output_full
python -m engine.cli --dataset demo --out-dir ./output_demo
```

### 3. Run the Automated Test Suite
```powershell
python -m unittest discover -s tests -v
```

### 4. Optional FastAPI Backend
```powershell
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```
Then visit `http://localhost:8000`.

### 5. Deploy to Render
This repository includes a Render Blueprint at [`render.yaml`](./render.yaml). In Render, choose **New → Blueprint**, connect this GitHub repository, and apply the `crisis-manager` web service. Render will install the backend requirements, start the FastAPI app, and use `/api/health` for health checks. The dashboard is served by the same service.
