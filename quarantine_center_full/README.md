
# Quarantine Center — Full Prototype (Option C)

This is a ready-to-deploy **Next.js** prototype implementing the "Full" option:
- Nurse / Doctor / Admin dashboards
- Patient & bed management (support up to 74 beds)
- Temperature logging (multiple readings per day)
- Doctor visits logging
- Automatic suggestion for discharge after 3 consecutive fever-free days
- Mortality tracking and a simple mortality chart
- LocalStorage-backed fake backend so you can deploy without external DB

## How to run locally

1. Install dependencies:
```bash
npm install
```

2. Run dev server:
```bash
npm run dev
```
Open http://localhost:3000

## Deploy to Vercel

1. Create a new GitHub repository and push this project.
2. Go to https://vercel.com, import the GitHub repository, and deploy.
   - Framework: Next.js (Vercel will auto-detect)
   - Build command: `npm run build`
   - Output: `.next` (default)

No environment variables needed for the demo — data is persisted in the browser's localStorage.

## Notes / Next steps

- Replace localStorage persistence with a real DB (Firebase / Supabase / Postgres) for production.
- Add authentication, role-based access controls, audit logs, and real-time updates.
- Add automated alerts (email/SMS) when mortality rises above threshold.
