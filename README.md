# FrameBill Studio — Admin Dashboard

Internal YouTube video editing & channel management operations and INR billing portal.

> **Current status:** Phase 1 complete (Admin Dashboard shell, design system, light/dark themes, integer-paise money engine, Demo Mode relational store, live dashboard KPIs/charts/activity/deadlines, and 4 functional quick-action modals).

## Tech Stack
- React 19, TypeScript, Vite 6, Tailwind CSS v4
- Lucide React, Recharts, React Router v7, date-fns
- Firebase (Auth, Cloud Firestore, Storage) + `firestore.rules`
- Vitest (unit testing financial calculations)

## Commands
```bash
npm install
npm run dev       # Start local dev server (http://localhost:5173)
npm run test      # Run Vitest unit tests (integer-paise billing math)
npm run build     # TypeScript check + production build
```

## Documentation
- [Architecture & First Principles Analysis](docs/ARCHITECTURE.md)
- [Master Design System](design-system/studio-ops/MASTER.md)
- [Firestore Database Schema](docs/DATABASE_SCHEMA.md)
- [8-Phase Implementation Roadmap](docs/ROADMAP.md)

## Connecting Firebase
Copy `.env.example` to `.env.local` and populate your `VITE_FIREBASE_*` keys. When omitted, the app runs in a clearly labelled **Demo Mode** stored in browser `localStorage` so every metric and action works immediately. You can reset demo data or clear to an empty workspace from **Settings**.
