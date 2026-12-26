# CloudWise — Intelligent Cloud Service Model & Cost Advisor

**ABES Engineering College Cloud Hackathon 2026 · Problem 2**

CloudWise is an enterprise-grade cloud architecture and financial advisory platform that helps startups and educational institutions select the optimal cloud service model (**IaaS, PaaS, SaaS**), deployment model (**Public, Private, Hybrid, Community**), pricing strategy (**On-Demand IaaS, Reserved IaaS, Mixed Reserved+On-Demand, PaaS, SaaS, On-Premise**), and elastic scaling configuration based on actual workload requirements.

---

## 1. Project Overview

Choosing the wrong cloud model leads to either massive idle-server waste or unexpected egress/seat bills and SLA breaches during traffic spikes. CloudWise solves this with four deterministic, zero-black-box engines:

- **Intelligent Cloud Recommendation Engine:** Rule-based evaluation of `IaaS`, `PaaS`, `SaaS` and `Public`, `Private`, `Hybrid`, `Community` Cloud with confidence scoring and plain-English viva explanations.
- **ABES Cloud 5-Option Cost Calculator:** Computes exact monthly **Compute**, **Storage**, **Transfer Out**, and **Total** expenditures using a centralized rate card, excluding infeasible options from cheapest selection.
- **24-Hour Elasticity Simulator:** Models hourly traffic curves at `70%` target utilization, `1` minimum instance floor, and a strict **1-hour scale-up delay**, detecting SLA breach hours and quantifying over-provisioning waste.
- **Advanced Financial Optimizers & Exports:** Includes **On-Premise Break-Even Analysis**, **Automatic Mixed Pricing Optimizer** (Reserved base + On-Demand hourly peak), **AI Workload Assistant** (free Hugging Face + deterministic fallback), **Saved & Compare Scenarios** with shareable `/scenario/{id}` URLs, and **Downloadable PDF Reports**.

---

## 2. System Parameters

All pricing and elasticity parameters are centralized in [`src/config/abes-rate-card.ts`](src/config/abes-rate-card.ts) and [`src/config/recommendation-rules.ts`](src/config/recommendation-rules.ts):

| Parameter | Value |
|---|---|
| Monthly Period / Hours | `30 days` / `720 hours` |
| Target Utilization | `70%` (`0.70`) |
| Minimum Instances | `1` at every hour |
| Scale-Up Delay | `1 hour` (newly requested instances serve traffic in hour `t + 1`) |
| Required Instances Formula | `Ceiling(requests_per_sec / (capacity × 0.70))`, min `1` |
| IaaS Small / Medium / Large | `₹4/hr` (100 req/s, 2 vCPU, 4 GB) · `₹8/hr` (200 req/s, 4 vCPU, 8 GB) · `₹16/hr` (400 req/s, 8 vCPU, 16 GB) |
| Reserved IaaS | `40% discount` (`On-Demand × 0.60`), charged for all `720 hours` |
| PaaS Instance | `₹6/hr` (`150 req/s`), scales 1 instance at a time hourly |
| SaaS | `₹150/user/month`, unlimited capacity |
| On-Premise | `₹2,40,000` initial server amortized over `36 months` (`₹6,666.67/mo`) + `₹3,000/mo` upkeep (`400 req/s` max) |
| Storage / Transfer Out | `₹2 / GB-month` · `₹5 / GB` |

---

## 3. Technical Architecture

```mermaid
flowchart LR
  UI["Next.js 16 + React 19 + Tailwind CSS + Recharts"] --> API["Next.js Serverless API Routes (/api/*, /health)"]
  API --> VAL["Zod Input Validation"]
  VAL --> REC["Recommendation Engine (src/lib/recommendation)"]
  VAL --> COST["ABES Cost & Finance Engines (src/lib/calculations)"]
  VAL --> SIM["Elasticity Simulator (src/lib/simulation)"]
  VAL --> AI["AI Workload Assistant (HF Free API + Local Fallback)"]
  API --> PRISMA["Prisma ORM"]
  PRISMA --> PG["Neon / Supabase Free-Tier PostgreSQL (scenarios table)"]
```

### Folder Structure
- `src/app/(dashboard)/` — Dashboard, Workload Advisor, Recommendations, Cost Comparison, Elasticity Simulator, Saved Scenarios, Shareable `/scenario/[id]`, Compare Scenarios, How We Decide, Reports, Settings
- `src/app/api/` & `src/app/health/` — REST APIs (`/api/estimate`, `/api/recommend`, `/api/cost-calculate`, `/api/simulate`, `/api/scenarios`, `/api/scenarios/[id]`, `/api/ai-assistant`, `/api/health`, `/health`)
- `src/config/` — Centralized ABES rate card & decision rules
- `src/lib/` — Pure calculation, recommendation, elasticity, PDF export, AI parser, and validation modules + unit tests
- `src/services/` — Service orchestration & health metadata
- `prisma/` — PostgreSQL schema (`scenarios` table)

---

## 4. Proof of Zero Cost

CloudWise is architected to run **100% on free-tier services with zero credit/debit card required**:

| Layer | Provider | Plan & Cost |
|---|---|---|
| Frontend & Serverless Backend | **Vercel** | Hobby Free Tier (`₹0 / $0`, no card required) |
| Persistent PostgreSQL Database | **Neon** or **Supabase** | Free Tier PostgreSQL (`₹0 / $0`, no card required) |
| AI Workload Assistant | **Hugging Face Inference API** | Free Tier (`HUGGINGFACE_API_KEY` optional; automatic local fallback) |
| PDF Generation & Charts | **jsPDF + Recharts + Lucide** | Open-source MIT/Apache libraries (`₹0`) |

---

## 5. Scaling to 800 Users (Worked ABES Example)

Consider a **College ERP** for **800 students**, `100 GB` storage, `200 GB` monthly transfer out, campus-hours traffic peaking at `70 req/s`, and campus residency required:

- **Storage Cost:** `100 × ₹2 = ₹200/month`
- **Transfer Cost:** `200 × ₹5 = ₹1,000/month`
- **On-Demand IaaS (`IaaS Small`, 100 req/s):** `Ceiling(70 / (100 × 0.70)) = 1` instance → `1 × ₹4 × 720 = ₹2,880` compute → **`₹4,080/month` total**
- **Reserved IaaS (40% Off):** `1 × (₹4 × 0.60) × 720 = ₹1,728` compute → **`₹2,928/month` total**
- **PaaS (Hourly Scaling):** `1` instance/hr × `720 × ₹6 = ₹4,320` compute → **`₹5,520/month` total**
- **SaaS:** `800 × ₹150 = ₹1,20,000` compute → **`₹1,21,200/month` total** (also restricted by campus residency)
- **On-Premise:** `(₹2,40,000 / 36) + ₹3,000 = ₹9,666.67` compute → **`₹10,866.67/month` total** (feasible since `70 ≤ 280 req/s`)
- **Recommendation:** `IaaS` or `PaaS` on `Hybrid Cloud` / `Private Cloud` (when campus residency is strictly enforced).

---

## 6. Setup and API

### Local Setup
```bash
git clone https://github.com/Pralav00Chauhan1/Cloud_Wise.git
cd Cloud_Wise
npm install
cp .env.example .env.local
# Add Neon/Supabase DATABASE_URL, DIRECT_URL, and UNIVERSITY_ROLL_NUMBER in .env.local
npx prisma generate
npx prisma db push
npm test
npm run dev
```

### Key API Endpoints (Full Reference: [`docs/API.md`](docs/API.md))
- `GET /health` & `GET /api/health` — Returns status, `problemNumber: 2`, `universityRollNumber`, `gitCommitHash`, and DB ping.
- `POST /api/estimate` — Runs recommendation, ABES 5-option cost breakdown, and elasticity simulation.
- `POST /api/recommend` — Standalone rule-based recommendation engine.
- `POST /api/cost-calculate` — Standalone ABES cost calculator + Break-Even + Mixed Pricing Optimizer.
- `POST /api/simulate` — 24-hour elasticity simulator with 1-hour scale-up delay.
- `POST /api/ai-assistant` — Plain-English workload parser with local fallback.
- `GET / POST /api/scenarios` & `GET / PUT / DELETE /api/scenarios/[id]` — PostgreSQL CRUD.

---

## 7. Important Links

- **GitHub Repository:** https://github.com/Pralav00Chauhan1/Cloud_Wise
- **Live Application (Vercel):** _Set after deploying to Vercel Hobby_
- **Health Endpoint:** `<LIVE_URL>/health`
- **API Documentation:** [`docs/API.md`](docs/API.md)
- **Demo Video Script:** [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)
- **Viva Preparation Guide:** [`docs/VIVA_GUIDE.md`](docs/VIVA_GUIDE.md)

---

## 8. Declaration and AI Tools Used

This project was designed and built for the **ABES Engineering College Cloud Hackathon 2026 (Problem 2)**. All cost formulas, elasticity rules, recommendation heuristics, and database persistence are deterministic, verifiable, and unit-tested (`npm test` — 25/25 passing).

**AI Tools Used:**
- Antigravity AI coding assistant was used to accelerate TypeScript scaffolding, UI component implementation, unit test authoring, and documentation review. All architecture decisions, rate-card formulas, and final verification checks were reviewed and executed directly in the workspace.
- Optional runtime AI parsing (`POST /api/ai-assistant`) uses Hugging Face's free Inference API (`Qwen/Qwen2.5-7B-Instruct`) with a deterministic local fallback; AI never invents costs or overrides recommendations.
