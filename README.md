# 4HIM Logistics — Order & Dispatch System

Production-structured React + Vite multi-page application with separate Client and Admin entry points, salted SHA-256 local authentication, and a clean service layer ready to connect to a backend server.

## Architecture & Security Separation

- **Client Portal (`index.html`)**
  - Requires company registration or sign-in (`src/client/ClientAuth.jsx`).
  - Passwords are salted and hashed with **Web Crypto API SHA-256** (`src/services/crypto.js`) before local persistence.
  - Strictly scoped to the authenticated company's own orders.
  - **No links or access to the Admin Console.**
- **Operations & Admin Console (`admin.html`)**
  - Separate HTML entry point with its own isolated authentication gate (`src/admin/AdminAuth.jsx`).
  - On first launch (when no admin account exists), prompts for **Initial Master Administrator Setup**.
  - Rejects customer/client accounts with an explicit access-denied error.
  - Manages quarry stock & pricing, Automatic Dispatch vs. Manual Override fleet controls, and live map tracking of all dispatched orders.

## Local Setup

```bash
npm install
npm run dev
```

- **Client Portal:** `http://localhost:5173/`
- **Admin Console (Staff Only):** `http://localhost:5173/admin.html`

## Connecting to a Server Later

All persistence and authentication calls are isolated inside:
- `src/services/authService.js`
- `src/services/logisticsService.js`

Replace the `localStorage` reads/writes in those two files with `fetch()` calls to your REST API (Django, Node/Express, or Supabase) without changing any React UI components.
