# Problem 3 Demo Case (30% Drop + 200-Seat Workshop) — Crisis Manager Report

## Step 0: Starting Plan
Initial feasible schedule optimized across timetable, venue capacities, volunteer shifts, priorities, and budget.

- **Budget Limit:** INR 500,000 | **Total Spend:** INR 463,000 | **Remaining Funds:** INR 37,000
- **Events:** 7 active (0 completed, 7 scheduled), 1 cancelled
- **Case Score:** 96.2/100 (Completed 27.0/30, Budget 19.2/20, Resources 20.0/20, Adaptation 20.0/20, Consistency 10.0/10) | **Infeasible:** 0

### Revised Schedule
| Event ID | Name | Slot | Room | Staffing | Status | Cost (INR) |
|---|---|---|---|---|---|---|
| EVT-01 | Opening Plenary | S1 | V-AUD (500) | 6/6 | scheduled | 100,000 |
| EVT-02 | Design Systems Talk | S1 | V-120 (120) | 3/3 | scheduled | 30,000 |
| EVT-03 | Applied AI Workshop (200) | S2 | V-240 (240) | 5/5 | scheduled | 56,000 |
| EVT-04 | Cloud Architecture Clinic | S2 | V-220 (220) | 3/3 | scheduled | 44,000 |
| EVT-05 | Robotics Showcase | S3 | V-AUD (500) | 6/6 | scheduled | 97,000 |
| EVT-06 | Product Management Panel | S3 | V-220 (220) | 4/4 | scheduled | 46,000 |
| EVT-08 | Closing Awards Gala | S4 | V-AUD (500) | 6/6 | scheduled | 90,000 |
| EVT-07 | Low-Priority Mixer | - | - | 0/3 | cancelled | 0 |

### Change Log
- **EVT-07 (Low-Priority Mixer)** [INITIAL_UNSCHEDULED]: -@- -> -@- | Cost INR 0 -> INR 0 | Insufficient revised budget: needs at least INR 60,000 (event + cheapest fitting room), only INR 37,000 remaining.

## Step 1: Demo Crisis: 30% Budget Cut + Workshop Room Closes
Morning Keynote (S1) completed and locked. Budget drops by 30% from INR 5,00,000 to INR 3,50,000, and Workshop Hall Alpha (V-240) closes. Applied AI Workshop (200 seats) must evaluate the 220-seat vs 120-seat replacements.

- **Budget Limit:** INR 350,000 | **Total Spend:** INR 320,000 | **Remaining Funds:** INR 30,000
- **Events:** 5 active (2 completed, 3 scheduled), 3 cancelled
- **Case Score:** 78.3/100 (Completed 19.5/30, Budget 15.4/20, Resources 20.0/20, Adaptation 13.4/20, Consistency 10.0/10) | **Infeasible:** 0

### Revised Schedule
| Event ID | Name | Slot | Room | Staffing | Status | Cost (INR) |
|---|---|---|---|---|---|---|
| EVT-01 | Opening Plenary | S1 | V-AUD (500) | 6/6 | completed | 100,000 |
| EVT-02 | Design Systems Talk | S1 | V-120 (120) | 3/3 | completed | 30,000 |
| EVT-03 | Applied AI Workshop (200) | S2 | V-220 (220) | 5/5 | scheduled | 54,000 |
| EVT-06 | Product Management Panel | S3 | V-220 (220) | 4/4 | scheduled | 46,000 |
| EVT-08 | Closing Awards Gala | S4 | V-AUD (500) | 6/6 | scheduled | 90,000 |
| EVT-04 | Cloud Architecture Clinic | - | - | 0/3 | cancelled | 0 |
| EVT-05 | Robotics Showcase | - | - | 0/6 | cancelled | 0 |
| EVT-07 | Low-Priority Mixer | - | - | 0/3 | cancelled | 0 |

### Change Log
- **EVT-01 (Opening Plenary)** [FIXED_COMPLETED]: S1@V-AUD -> S1@V-AUD | Cost INR 100,000 -> INR 100,000 | Finished by slot S1 and locked before processing update.
- **EVT-03 (Applied AI Workshop (200))** [MOVED_VENUE]: S2@V-240 -> S2@V-220 | Cost INR 56,000 -> INR 54,000 | Previous venue V-240 closed (Demo Crisis: 30% Budget Cut + Workshop Room Closes); relocated to V-220 (220 seats) in same slot.
- **EVT-05 (Robotics Showcase)** [CANCELLED]: S3@V-AUD -> -@- | Cost INR 97,000 -> INR 0 | Insufficient revised budget: needs at least INR 97,000 (event + cheapest fitting room), only INR 30,000 remaining.
- **EVT-02 (Design Systems Talk)** [FIXED_COMPLETED]: S1@V-120 -> S1@V-120 | Cost INR 30,000 -> INR 30,000 | Finished by slot S1 and locked before processing update.
- **EVT-04 (Cloud Architecture Clinic)** [CANCELLED]: S2@V-220 -> -@- | Cost INR 44,000 -> INR 0 | Insufficient revised budget: needs at least INR 32,000 (event + cheapest fitting room), only INR 30,000 remaining.
