# CloudWise — 2 to 3 Minute Demo Video Script

**Target Duration:** ~2 minutes 40 seconds

---

## 0:00 – 0:25 | Hook & Problem Statement
- **Show:** `/dashboard`
- **Say:**
  > "Hi, I'm presenting **CloudWise**, our ABES Engineering College Cloud Hackathon 2026 Problem 2 solution. Startups and colleges often waste 40–60% of their cloud budget by over-provisioning fixed VMs or choosing SaaS/On-Premise without checking data residency and traffic spikes. CloudWise solves this with deterministic rate-card math, rule-based architecture recommendations, and 24-hour elasticity simulation."

## 0:25 – 1:05 | AI Workload Assistant & Workload Advisor
- **Show:** `/advisor`
- **Action:** Type *"I want to host a college ERP for 800 students with 100 GB storage. The student records must remain on campus."* and click **Fill Form**. Then click **Run CloudWise Analysis** and **Save Scenario**.
- **Say:**
  > "In the Workload Advisor, users can either describe their workload in plain English using our AI Workload Assistant—which falls back cleanly if offline—or pick templates like College ERP and Food Delivery. Notice how our 24-hour traffic curve, storage, transfer out, OS control, and campus residency toggles feed directly into the backend."

## 1:05 – 1:35 | Viva-Ready Recommendation Engine
- **Show:** `/recommendations`
- **Say:**
  > "Here is the Intelligent Recommendation Engine. It evaluates IaaS, PaaS, and SaaS alongside Public, Private, Hybrid, and Community Cloud. Every rule trace is shown transparently—so anyone can see why Campus Residency or OS-level control drove the final decision."

## 1:35 – 2:05 | ABES Cost Comparison, Break-Even & Mixed Optimizer
- **Show:** `/cost-comparison`
- **Action:** Change Peak Traffic to `350 req/s` to show On-Premise turning **Infeasible** (exceeding 70% of 400 req/s = 280 req/s) and never being selected as cheapest feasible. Scroll down to Break-Even Analysis and Mixed Pricing Optimizer.
- **Say:**
  > "Using only the ABES Cloud Rate Card, CloudWise compares On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise. Infeasible options are never picked as the cheapest valid solution. Below, we also calculate the exact On-Premise break-even month and the optimal Reserved + On-Demand mixed blend."

## 2:05 – 2:30 | Elasticity Simulator (1-Hour Scale-Up Delay)
- **Show:** `/simulator`
- **Action:** Click **Sudden Flash Spike** template.
- **Say:**
  > "In the Elasticity Simulator, newly requested instances have a realistic 1-hour boot delay. You can see the exact SLA breach hour on the timeline when traffic jumps faster than instances can boot, plus total instance-hours and over-provisioning waste eliminated."

## 2:30 – 2:45 | Saved Scenarios, Compare, PDF Report & `/health`
- **Show:** `/scenarios` → `/compare` → `/reports` (click **Export PDF**) → `/health`
- **Say:**
  > "Scenarios persist in Neon/Supabase PostgreSQL with shareable `/scenario/{id}` links, side-by-side comparison, one-click downloadable PDF reports, and our mandatory `/health` endpoint reporting Problem 2, our roll number, and the live Git commit hash. Thank you!"
