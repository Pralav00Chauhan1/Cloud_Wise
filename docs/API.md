# CloudWise Backend & Database API Documentation

ABES Engineering College Cloud Hackathon 2026 — Problem 2

## Architecture & Persistence

- **Runtime:** Next.js 16 App Router Serverless API Routes (Vercel-compatible)
- **Database:** Neon or Supabase PostgreSQL (free tier, no credit card) via Prisma ORM (`prisma/schema.prisma`)
- **Primary Table:** `scenarios` (`WorkloadScenario` model) storing:
  - `id` (unique CUID), `name`, `description`, `industry`, `teamSize`
  - `inputJson` (workload configuration)
  - `trafficCurveJson` (24-hour traffic curve)
  - `recommendationJson` (service & deployment recommendation results)
  - `costBreakdownJson` (ABES 5-option cost breakdown)
  - `elasticityJson` (24-hour elasticity simulation results)
  - `createdAt`, `updatedAt`

## Environment Variables (`.env.example`)

```env
DATABASE_URL="postgresql://..."
DIRECT_URL="postgresql://..."
UNIVERSITY_ROLL_NUMBER="<your-roll-number>"
GIT_COMMIT_SHA="" # optional; auto-resolved via VERCEL_GIT_COMMIT_SHA or git rev-parse HEAD
```

Initialize schema on Neon/Supabase:
```bash
npx prisma db push
```

---

## Endpoints

### 1. `GET /health` (Mandatory Hackathon Health) & `GET /api/health`
Returns backend health, configured `universityRollNumber`, `problemNumber: 2`, actual `gitCommitHash`, and live PostgreSQL connectivity status.
- **200 OK**

### 2. `POST /api/estimate`
Validates workload JSON and executes the Recommendation Engine, ABES Cost Calculation Engine, and Elasticity Simulation Engine in one call.
- **200 OK**: `{ workload, peakTrafficRps, recommendation, costBreakdown, elasticitySimulation, legacyAnalysis }`
- **400 Bad Request**: Invalid JSON or Zod validation failure (`code: "INVALID_JSON" | "VALIDATION_ERROR"`)

### 3. `GET /api/scenarios`
Lists saved scenarios from PostgreSQL (`?search=`, `?model=`, `?favorites=true`).
- **200 OK**: `{ scenarios: [...] }`
- **503 Service Unavailable**: PostgreSQL not configured or unreachable (`code: "DATABASE_UNAVAILABLE"`)

### 4. `POST /api/scenarios`
Validates scenario payload, computes recommendation, cost breakdown, and elasticity simulation, and persists the scenario to PostgreSQL `scenarios`.
- **201 Created**: `{ scenario }`
- **400 Bad Request**: Validation error
- **503 Service Unavailable**: Database not configured/unreachable

### 5. `GET /api/scenarios/[id]`
Retrieves a single saved scenario by ID.
- **200 OK**: `{ scenario }`
- **404 Not Found**: Scenario does not exist
- **503 Service Unavailable**: Database not configured/unreachable

### 6. `PUT /api/scenarios/[id]` (and `PATCH /api/scenarios/[id]`)
Updates scenario metadata (`name`, `description`, `isFavorite`, `tags`) or full `input` (automatically recomputing recommendation, cost breakdown, and elasticity simulation).
- **200 OK**: `{ scenario }`
- **400 Bad Request**: Validation error
- **404 Not Found**: Scenario does not exist
- **503 Service Unavailable**: Database not configured/unreachable

### 7. `DELETE /api/scenarios/[id]`
Deletes a saved scenario from PostgreSQL.
- **200 OK**: `{ deleted: true, id }`
- **404 Not Found**: Scenario does not exist
- **503 Service Unavailable**: Database not configured/unreachable

### Additional Module Endpoints
- `POST /api/recommend` — Standalone recommendation engine
- `POST /api/cost-calculate` — Standalone ABES 5-option cost calculator
- `POST /api/simulate` — Standalone 24-hour elasticity simulator (with 1-hour scale-up delay)
- `POST /api/compare` — Side-by-side comparison of 2–4 saved scenarios
- `GET /api/dashboard` — Aggregated dashboard metrics
- `GET / POST /api/reports` — Report export audit logs
- `GET / PATCH /api/settings` — Persisted workspace settings & weights
