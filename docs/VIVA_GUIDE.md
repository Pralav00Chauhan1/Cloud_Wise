# CloudWise — Viva Preparation Guide (2nd-Year BTech Friendly)

## 1. Recommendation Engine (`src/lib/recommendation/recommendation-engine.ts`)
- **How does it choose IaaS vs PaaS vs SaaS?**
  - **IaaS** wins when `requiresOsControl` is true (you need root/OS access) or traffic is very steady/storage-heavy.
  - **PaaS** wins when you build custom code (`food-delivery`, `e-commerce`, `custom-web-api`), don't need OS access, and have spiky traffic that needs autoscaling.
  - **SaaS** wins for standard ready-to-use workflows (`office-application`, `college-erp` without custom code) when neither OS control nor campus residency restricts vendor hosting.
- **How does it choose Deployment Model?**
  - **Public Cloud:** No campus restriction (`requiresCampusResidency = false`). Lowest upfront cost.
  - **Private Cloud:** Campus residency required AND traffic is steady or OS control is needed.
  - **Hybrid Cloud:** Campus residency required AND traffic is spiky or egress is high (keep sensitive data on campus, burst web traffic to cloud).
  - **Community Cloud:** Multiple organizations/colleges share the same system and compliance rules (`sharedOrganizations = true`).

## 2. ABES Cost Calculation Engine (`src/lib/calculations/abes-cost-engine.ts`)
- **Core Formula:** `Required instances = Ceiling(traffic / (capacity × 0.70))`, minimum `1`.
- **Why 0.70?** We target 70% CPU/capacity utilization so servers have 30% headroom before saturating.
- **Why is On-Premise marked Infeasible above 280 req/s?** One on-premise server has `400 req/s` max capacity; at 70% target utilization, safe capacity is `400 × 0.70 = 280 req/s`. Above 280 req/s, 1 server fails the capacity check and is excluded from `cheapestFeasible`.
- **Total Cost Invariant:** `Total = Compute + Storage (GB × ₹2) + Transfer Out (GB × ₹5)`.

## 3. Elasticity Simulator (`src/lib/simulation/abes-elasticity-engine.ts`)
- **What is the 1-hour scale-up delay?** If traffic spikes at hour `t` (e.g. `18:00`), the autoscaler requests new instances at `18:00`, but they finish booting and serve traffic at `19:00` (`t + 1`). During `18:00`, if `traffic > actualCapacity`, an **SLA breach** is recorded.
- **Scale-down policy:** Supports `"immediate"` (releases idle instances at hour boundary) or `"1h-cooldown"` (waits 1 quiet hour before terminating), always keeping at least `1` instance.

## 4. Break-Even & Mixed Pricing (`src/lib/calculations/advanced-finance.ts`)
- **Break-Even:** Solves `2,40,000 + m × (3,000 + storage + transfer) = m × cloudMonthlyCost` to find the exact month `m` where buying a server becomes cheaper than renting cloud.
- **Mixed Optimizer:** Searches every integer number of Reserved instances (`0..maxRequired`, 40% off for 720 hrs) + hourly On-Demand burst instances to find the minimum monthly cost.

## 5. Database & `/health`
- **PostgreSQL + Prisma (`scenarios` table):** Stores input config, 24h traffic curve, recommendation JSON, cost breakdown JSON, and elasticity JSON.
- **`GET /health`:** Returns `problemNumber: 2`, configured `universityRollNumber`, live `gitCommitHash`, and database ping status.
