# Salmikkhang Community Portal

Village youth community portal for **Gaira & Jolchotro, Madhupur, Tangail** featuring a nature glassmorphism interface, public website, member portal, admin & president dashboard, village resident census, treasury funds ledger with official voucher printing (`A4`, `A5`, `80mm`, `58mm`), youth forum, role-based access control, and installable PWA support (English / Bengali, Light / Dark / System themes).

## Architecture

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, `vite-plugin-pwa`
- **Backend & Persistence**: Firebase Authentication (Google Sign-In) + Cloud Firestore with hardened security rules (`firestore.rules`) and PII sub-collections
- **Automatic Email Alerts**: Express server (`server.ts`) for local/Node hosting and Vercel Serverless Functions (`api/auto-notify.ts`, `api/auto-notify/status.ts`) for Vercel deployments via Nodemailer SMTP

## Local Setup

Prerequisite: **Node.js 22+**

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` if you want to override Firebase config (`VITE_FIREBASE_*`) or enable server-side SMTP email alerts (`SMTP_*`).
3. Start the development server (runs on `http://localhost:3000`):
   ```bash
   npm run dev
   ```

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Express + Vite development server on port `3000` |
| `npm run build` | Build the production frontend bundle (`dist/`) |
| `npm start` | Start the Node production server (`node server.ts`) serving `dist/` and `/api/*` |
| `npm run preview` | Preview the built Vite static bundle |
| `npm test` | Run all unit tests (`src/lib/*.test.ts`) |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint:rules` | Validate `firestore.rules` with `@firebase/eslint-plugin-security-rules` |
| `npm run clean` | Remove the `dist/` build directory (cross-platform) |

## Deployment (Vercel & Firebase)

- **Vercel**: Connect the repository and configure `SMTP_USER`, `SMTP_PASS`, and optional `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM_NAME`, and `VITE_FIREBASE_*` environment variables in Vercel Project Settings. `vercel.json` routes `/api/*` to the serverless email functions, `/__/auth/*` to Firebase Auth, and all other routes to the SPA.
- **Firestore Security Rules**: Validate with `npm run lint:rules` and deploy `firestore.rules` to your Firebase project whenever role or schema rules change.
