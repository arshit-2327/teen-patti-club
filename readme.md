# 3 Patti Club — Friendly Multiplayer Teen Patti Platform

A full-stack multiplayer **Teen Patti (3 Patti)** web application built with **React + TypeScript + Vite + Tailwind CSS + Framer Motion** and **Java 21 + Spring Boot 3.4.5 + Spring WebSocket + Spring Security**.

Designed for friendly card nights with virtual tokens—no physical chips or real money required.

---

## Architecture

- **`backend/`** — Java 21 + Spring Boot 3.4.5 (Maven Wrapper `./mvnw.cmd`)
  - `engine/`: Server-authoritative 52-card `SecureRandom` deck, Teen Patti hand evaluator (`Trail > Pure Sequence > Sequence > Color > Pair > High Card`, including `A-K-Q > A-2-3 > K-Q-J`), and tie-breakers.
  - `model/` & `service/`: Thread-safe (`ConcurrentHashMap` + `ReentrantLock`) in-memory `RoomManager`, `GameService`, `WalletService`, and `RateLimiterService`.
  - `websocket/` & `controller/`: Real-time WebSocket sync (`/ws`) with heartbeats, reconnection, duplicate-action prevention, REST room creation/joining (`/api/rooms`), and health check (`/api/health`).
- **`frontend/`** — React 18 + Vite + TypeScript + Tailwind CSS v4 + Framer Motion + Zustand
  - Premium emerald & gold dark landing page (`/`), pre-game lobby (`/lobby/:code`), and animated 6-seat felt game table (`/table/:code`).
  - 3D card flip animations, sequential dealing, **Hand Rank Visualizer**, **Token Bank**, **Ledger & Net Settlement**, and **Host-Only** private invite & pre-game player removal controls.

> **In-Memory Storage Notice:** This version intentionally uses in-memory storage (`ConcurrentHashMap`) without a database. Restarting the backend server clears all active rooms, wallets, and session history.

---

## Running Locally

### 1. Start the Spring Boot Backend (Port `8080`)
```powershell
cd "X:\all in one\All_Projects\teen-patti-club\backend"
.\mvnw.cmd spring-boot:run
```
Run backend tests:
```powershell
.\mvnw.cmd test
```

### 2. Start the React Frontend (Port `5173`)
```powershell
cd "X:\all in one\All_Projects\teen-patti-club\frontend"
npm.cmd run dev
```
Open `http://localhost:5173` in your browser. (Vite proxies `/api` and `/ws` to `http://localhost:8080` automatically.)

---

## Deploying to Render (Backend) + Vercel (Frontend)

### Step 1: Deploy Backend on Render
1. Push this repository to GitHub.
2. In [Render](https://dashboard.render.com/), click **New + -> Blueprint** (or **New Web Service** with Docker).
3. Select your GitHub repository — Render will detect [render.yaml](render.yaml) and [backend/Dockerfile](backend/Dockerfile).
4. Once deployed, copy your Render backend URL (e.g., `https://three-patti-club-backend.onrender.com`).

### Step 2: Deploy Frontend on Vercel
1. In [Vercel](https://vercel.com/new), import the same GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://three-patti-club-backend.onrender.com` *(your Render URL, no trailing slash)*
4. Click **Deploy** (SPA routing is handled automatically by [frontend/vercel.json](frontend/vercel.json)).
5. *(Recommended)* In Render -> Environment Variables, update `CORS_ALLOWED_ORIGINS` to your exact Vercel URL (e.g., `https://your-app.vercel.app`).
