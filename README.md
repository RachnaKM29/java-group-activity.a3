# Meridian AdMarket

Full-stack Digital Advertising & Publishing System (Ad-Space Marketplace) with role-based dashboards for **Advertisers**, **Publishers**, and **Administrators**, plus a downloadable **Java 17 / Spring Boot 3 / MySQL 8** Maven project ZIP inside the app.

## Why Sign-In Fails on Static-Only Hosting

This repository is a **full-stack Node.js + Express + SQLite** application (`server.ts` serves both `/api/*` and the built React frontend from `dist/`).

If you deploy it to a **static-only host** (GitHub Pages, default Vercel Vite preset, or Netlify static publish), the Express backend never starts, so `POST /api/auth/login` cannot reach `/api/auth/login`.

## Supported Deployment (Node.js 22+)

- **Requires Node.js `>= 22.13.0`** (for native `node:sqlite` and TypeScript execution).
- **Build command:** `npm install && npm run build`
- **Start command:** `npm start` (`node server.ts`)
- **Health check:** `/api/health`

Ready-to-use deployment files are included:
- `render.yaml` — one-click full-stack deployment on **Render**
- `Dockerfile` — deploy to **Railway**, **Google Cloud Run**, **Fly.io**, or any Docker host

### Split Frontend / Backend (Optional)
If you host the static frontend separately from the Node.js backend:
- Set `VITE_API_BASE_URL` on the frontend build to your backend URL (e.g. `https://your-api.onrender.com`).
- Set `ALLOWED_ORIGIN` on the backend server to your frontend origin (e.g. `https://your-app.vercel.app`).

## Demo Accounts

- **Admin:** `admin@meridianads.com` / `Admin@2026`
- **Advertiser:** `advertiser@northstar.io` / `Advertiser@2026`
- **Publisher:** `publisher@techchronicle.com` / `Publisher@2026`
