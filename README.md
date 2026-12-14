# 🧡 Swiggy Campus Squad

**An AI-powered campus food ecosystem** that makes group ordering affordable for hostel students while helping restaurants and Swiggy capture organised batch demand.

Built for **Swiggy Food for Thought 2.0**. Full-stack: a React SPA backed by a FastAPI service with SQLite, JWT auth and a Swiggy MCP adapter.

---

## 📁 Project structure

```text
Swiggy/
├── frontend/                 # React 19 + Vite 8 + Tailwind CSS v4 SPA
│   ├── src/
│   │   ├── components/       # Layout, InviteModal, UpiSettleModal, Toast, VegBadge
│   │   ├── context/          # CartContext (API-backed app state)
│   │   ├── data/             # Demo restaurant catalog (also seeded into the DB)
│   │   ├── lib/              # api client, utils
│   │   └── pages/            # Login, Dashboard, MegaBatch, BudgetBasket,
│   │                         # DemandExchange, SmartPickup
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/                  # FastAPI + SQLModel + SQLite
│   ├── app/
│   │   ├── models.py         # campuses, restaurants, users, squads, orders...
│   │   ├── auth.py           # JWT + argon2 password hashing
│   │   ├── routers/          # auth, catalog, squads, orders, offers, demand, pickup, analytics
│   │   └── services/         # billing, basket AI, OTP, MCP, realtime
│   ├── tests/                # pytest suite
│   └── scripts/              # check_mcp.py, smoke_api.py
├── .github/workflows/        # GitHub Pages deploy (frontend)
├── PROJECT_REPORT.md         # Detailed technical report
└── USER_WALKTHROUGH.md       # Feature-by-feature user journey
```

---

## ✨ Features

| View | Module | What it does |
| :--- | :--- | :--- |
| **Dashboard** (`/`) | Ecosystem home | Campus selector, live MegaBatch status, batch slots, recommended budget baskets, active deals, savings & rewards, honest prototype analytics |
| **MegaBatch** (`/megabatch`) | Group ordering | Create/join squads with 6-character codes, QR/WhatsApp invites, multi-client live sync, batch pricing tiers (`₹40 / ₹20 / ₹0`), Gate Runner, UPI settle-up, loyalty rewards |
| **AI Budget Basket** (`/budget-basket`) | Meal planner | Budget, group size, veg/cuisine/mood preferences, dietary restrictions → 3 baskets with reasoning and 1-tap add to MegaBatch |
| **Demand Exchange** (`/demand-exchange`) | Campus demand | Students submit demand and redeem deals; restaurant dashboard shows aggregated demand and publishes offers |
| **Smart Pickup** (`/pickup`) | Handover | Pickup points, 4-digit OTP verification, per-member UPI settlement tracking |

---

## 🛠 Tech stack

**Frontend:** React 19, Vite 8, Tailwind CSS v4, React Router 7, lucide-react, qrcode.react
**Backend:** FastAPI, SQLModel/SQLAlchemy, SQLite (WAL), PyJWT, pwdlib/argon2, MCP Python SDK, pytest
**Optional AI:** Groq (`openai/gpt-oss-120b`, configurable) with a deterministic rule-based fallback

---

## 🚀 Quick start

### 1. Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
Copy-Item .env.example .env      # set JWT_SECRET (+ GROQ_API_KEY for LLM baskets)
.venv\Scripts\uvicorn app.main:app --reload
```

API docs: http://127.0.0.1:8000/docs

### 2. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and register a username + password. The frontend talks to
`http://127.0.0.1:8000` by default (override with `VITE_API_URL` in `frontend/.env`).

---

## 🔌 Swiggy MCP (optional)

The backend can pull restaurants and menus from Swiggy MCP:

- Food: `https://mcp.swiggy.com/food`
- Instamart: `https://mcp.swiggy.com/im`
- Dineout: `https://mcp.swiggy.com/dineout`
- Scenes: `https://mcp.swiggy.com/scenes`

The endpoint requires OAuth 2.1 (PKCE). The backend is the OAuth client: click
**Connect Swiggy** in the app (or call `POST /swiggy/auth/start`) and complete the
phone + OTP consent in the browser. Tokens are stored server-side and refreshed
automatically. You can also drop a short-lived access token into
`SWIGGY_MCP_TOKEN` in `backend/.env` for a quick test. Without a token the app
honestly serves the demo catalog and shows the real error at `/mcp/status`.

---

## 🧪 Tests

```powershell
# Backend (72 tests)
cd backend
.venv\Scripts\python -m pytest -q

# Frontend build + lint
cd frontend
npm run build
npm run lint
```

---

## 📌 Honest demo notes

Menus, prices, friends and OTP handover are demo/simulated data. UPI is a QR/deep
link, not a real payment. Analytics are computed from actions in this prototype,
not from Swiggy production data. The UI labels this explicitly throughout.
