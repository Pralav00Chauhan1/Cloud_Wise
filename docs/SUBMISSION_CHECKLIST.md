# CloudWise — Final Hackathon Submission Checklist

## Verified Locally in Workspace
- [x] `npm test` — 25/25 unit tests passing (Recommendation, ABES Cost, Elasticity, Break-Even, Mixed Optimizer, AI Fallback Parser)
- [x] `npx tsc --noEmit` — 0 TypeScript errors
- [x] `npm run lint` — 0 ESLint errors or warnings
- [x] `npm run build` — Production build passing (28/28 routes)
- [x] Live HTTP QA check — All 11 UI pages (`200`), `/health` & `/api/health` (`200`), `/api/estimate` (`200`/`400`), `/api/cost-calculate` (`200`/`400`), `/api/simulate` (`200`), `/api/ai-assistant` (`200`), `/api/scenarios` (`503` when DB unconfigured)
- [x] `.env.example`, `.gitignore` (`!.env.example`), `README.md`, `docs/API.md`, `docs/DEMO_SCRIPT.md`, `docs/VIVA_GUIDE.md`

## Final User Deployment Steps (Free-Tier Only — No Card Required)
1. **Create Free PostgreSQL Database (Neon or Supabase):**
   - Copy `DATABASE_URL` and `DIRECT_URL` into `.env.local` (for local) and Vercel Environment Variables (for production).
   - Run `npx prisma db push` once to create the `scenarios` table.
2. **Set University Roll Number:**
   - Set `UNIVERSITY_ROLL_NUMBER="<your-actual-roll-number>"` in `.env.local` and Vercel Environment Variables.
3. **Optional Free AI Key:**
   - Set `HUGGINGFACE_API_KEY` from Hugging Face (free account, no card) or leave blank to use the local parser fallback.
4. **Push to GitHub & Deploy on Vercel (Hobby Free Tier):**
   - `git push origin main`
   - Import `Pralav00Chauhan1/Cloud_Wise` in Vercel → add env vars → Deploy.
   - Verify live `<VERCEL_URL>/health`, save a scenario on `/scenarios`, open `/scenario/{id}`, and export a PDF on `/reports`.
