# Swiggy Campus Squad — Detailed Project Report

## 1. What this project is

**Swiggy Campus Squad** is a full-stack campus food-ordering ecosystem prototype built for *Swiggy Food for Thought 2.0*. Hostel students pool orders into a "MegaBatch", split the delivery fee, get AI-generated budget meal baskets, broadcast demand to restaurants, settle the bill over UPI, and collect food at a gate with a 4-digit OTP.

It is a React single-page app backed by a FastAPI service with SQLite storage, JWT auth, WebSocket sync, and an adapter for Swiggy's MCP servers.

---

## 2. Tech stack

| Layer | Technology |
|---|---|
| Frontend UI | React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), React Router 7 |
| Frontend libs | `lucide-react` icons, `qrcode.react` QR codes, `oxlint` |
| Backend | FastAPI, SQLModel / SQLAlchemy 2, SQLite (WAL mode) |
| Auth | JWT (PyJWT, HS256) + argon2 password hashing (`pwdlib`) |
| Realtime | WebSockets (FastAPI / Starlette) |
| AI | Groq `openai/gpt-oss-120b` (optional, configurable) + deterministic local engine |
| MCP | Official MCP Python SDK (Streamable HTTP client) |
| Tests | pytest + pytest-asyncio (backend) |
| Deployment | GitHub Actions → GitHub Pages (frontend) |

---

## 3. Repository structure

```text
Swiggy/
├── frontend/   # React SPA (src/, public/, index.html, vite.config.js, package.json)
├── backend/    # FastAPI service (app/, tests/, scripts/, requirements.txt)
├── .github/    # GitHub Pages deploy workflow
├── README.md
├── PROJECT_REPORT.md
└── USER_WALKTHROUGH.md
```

---

## 4. Features (5 navigation views = 4 core modules)

### Dashboard (`/`) — `frontend/src/pages/Dashboard.jsx`
KPI strip (savings, reward points, active MegaBatch, pickup status), upcoming batch slots with live demand counts, recommended budget baskets, active campus deals, and a prototype analytics panel computed from real stored activity.

### MegaBatch (`/megabatch`) — `frontend/src/pages/MegaBatch.jsx`
Create a squad or join by 6-character code, choose restaurant/pickup point/slot, invite via QR or WhatsApp, build a group cart with per-member items, watch the batch fee drop at 3 and 6 members, assign a Gate Runner, apply offers/loyalty rewards, and place the order.

### AI Budget Basket (`/budget-basket`) — `frontend/src/pages/BudgetBasket.jsx`
Six inputs (students, budget, veg, cuisine, moods, dietary restrictions) plus a free-text craving. Returns three baskets with per-person cost and reasoning, each addable to MegaBatch in one tap.

### Demand Exchange (`/demand-exchange`) — `frontend/src/pages/DemandExchange.jsx`
Student view: submit demand signals, browse and redeem offers. Restaurant view: KPIs, demand charts by category and slot, recent signals, and an offer publisher.

### Smart Pickup (`/pickup`) — `frontend/src/pages/SmartPickup.jsx`
Pickup point selection and configuration, UPI settle-up per member (QR + deep link + WhatsApp reminder), and strict 4-digit OTP verification with attempt feedback.

### Login (`/` gate) — `frontend/src/pages/Login.jsx`
Username + password sign-in / registration; the whole app is gated behind it.

---

## 5. Frontend architecture

```text
frontend/src/
├── App.jsx              # CartProvider > Router > AuthGate > Routes
├── context/CartContext.jsx  # API-backed global state
├── lib/
│   ├── api.js           # fetch wrapper, token storage, WebSocket helper
│   └── utils.js         # display helpers (formatting, expiry)
├── components/          # Layout, InviteModal, UpiSettleModal, Toast, VegBadge
└── pages/               # Login, Dashboard, MegaBatch, BudgetBasket,
                         # DemandExchange, SmartPickup
```

- **AuthGate** renders the login page until a JWT-backed user is loaded.
- **`CartContext`** maps backend snake_case payloads to the original camelCase UI shapes, so the pages kept their existing contract while the storage moved from `localStorage` to the API.
- **`api.js`** stores the JWT in `localStorage`, attaches `Authorization: Bearer`, and turns FastAPI error details into readable messages.
- **Live updates:** when a squad is active, the context opens a WebSocket (`/squads/{code}/ws`) and refetches squad/order state on `SQUAD_UPDATED`, `ORDER_PLACED` and `ORDER_UPDATED`.

---

## 6. Backend architecture (`backend/app`)

```text
backend/app/
├── main.py             # FastAPI app, CORS, lifespan (DB init, seed, MCP bootstrap)
├── config.py           # pydantic-settings (.env)
├── database.py         # engine, SQLite pragmas, session dependency
├── models.py           # SQLModel tables
├── schemas.py          # request/response models
├── auth.py             # hashing, JWT, current-user dependency
├── constants.py        # campuses, slots, categories, rewards, fee tiers
├── seed.py             # campuses, restaurants, offers, demand seeds
├── routers/            # auth, catalog, squads, orders, offers, demand, pickup, analytics
└── services/
    ├── billing.py      # bill engine (port of the original frontend math)
    ├── basket_ai.py    # AI Budget Basket (Groq + deterministic engine)
    ├── otp.py          # OTP generation + HMAC hashing
    ├── mcp_client.py   # Swiggy MCP client (tool discovery)
    ├── catalog_sync.py # MCP payload normalization → DB upsert
    └── realtime.py     # WebSocket rooms keyed by squad code
```

### Auth
`POST /auth/register` and `/auth/login` return a 7-day JWT; passwords are argon2-hashed. `GET /auth/me` returns the current user, and `get_current_user` protects every mutating route.

### Data model
`Campus`, `PickupPoint`, `Restaurant`, `MenuItem`, `User`, `Offer`, `Squad`, `SquadMember`, `SquadItem`, `Order`, `OrderMember`, `LoyaltyEntry`, `DemandSignal`. Menu item prices are illustrative demo data; restaurant rows can be MCP-synced (`external_id`, `is_live_mcp`, `synced_at`).

### AI Budget Basket
All recommendation logic runs on the server (`services/basket_ai.py`). The catalog is filtered by budget, cuisine, veg preference and dietary restrictions (allergens, spice level, protein). If `GROQ_API_KEY` is set, Groq (`openai/gpt-oss-120b` by default, configurable via `GROQ_MODEL`) is asked for three JSON baskets, which are validated against real menu names, prices and the budget; invalid output is discarded and backfilled. Without a key (or on any failure) a deterministic scoring engine ranks items by mood tags, craving keywords, protein and price, fills each basket greedily under budget, and returns the top three. The frontend only calls `POST /baskets/recommend`.

### Bill engine (`services/billing.py`)
Faithful port of the original frontend logic: tiered batch fee (₹40 for 1–2 members, ₹20 for 3–5, ₹0 for 6+), even split, ₹10 runner perk, offer eligibility (expiry + restaurant + minimum order), reward eligibility (points + minimum order + minimum members, fee-waiver cap), grand total, per-person average, savings vs a solo order, and proportional member shares adjusted so they sum exactly to the grand total.

### OTP lifecycle
Order placement generates a random 4-digit OTP, stores only its HMAC hash with an expiry, and returns it to the client only when `DEMO_MODE=true` (the UI shows it for the demo). Verification counts every failure, rejects malformed/expired/wrong codes, blocks after 5 failures (HTTP 429), and on success marks the order collected and awards loyalty points (`15 + ⌊total/25⌋ + 15` for a runner), writing a loyalty ledger entry.

### Realtime
An in-process `ConnectionManager` keeps WebSocket rooms per squad code. Because REST routes are synchronous, mutations schedule broadcasts onto the captured event loop (`run_coroutine_threadsafe`). The client socket authenticates with `?token=` and must be a squad member.

### Swiggy MCP
On startup (background, never blocking), the client loads any stored OAuth token, connects to `https://mcp.swiggy.com/food`, runs `initialize` + `tools/list`, then `catalog_sync` maps discovered tools by keyword, builds arguments from each tool's JSON schema, normalizes arbitrary JSON payloads by shape, and upserts restaurants/menus into SQLite.

Authentication follows Swiggy's OAuth 2.1 + PKCE flow (`/auth/authorize` → phone/OTP consent → `/auth/token`), with dynamic client registration and rotating refresh tokens. The FastAPI backend is the OAuth client (`/swiggy/auth/start`, `/swiggy/auth/callback`, `/swiggy/auth/status`, `/swiggy/auth/refresh`, `/swiggy/auth/logout`); the browser only gets redirected. Tokens are stored **per user**, so each account connects its own Swiggy session. Without a connected account the app falls back to the seeded demo catalog and reports the real error at `/mcp/status`. `POST /catalog/sync` re-runs the sync for the current user.

---

## 7. API surface

- **Auth:** `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
- **Catalog:** `GET /restaurants`, `GET /restaurants/{id}/menu`, `POST /catalog/sync`, `GET /mcp/status`
- **Squads:** `POST /squads`, `GET /squads/active`, `GET /squads/{code}`, `POST /squads/{code}/join`, `PATCH /squads/{code}`, `POST /squads/{code}/items`, `POST /squads/{code}/basket`, `PATCH|DELETE /squads/{code}/items/{id}`, `POST /squads/{code}/simulate-friends`, `POST /squads/{code}/fill`, `POST /squads/{code}/leave`, `WS /squads/{code}/ws`
- **Orders:** `POST /squads/{code}/order`, `GET /orders/current`, `GET /orders/{id}`, `POST /orders/{id}/otp`, `PATCH /orders/{id}/pickup-point`, `PATCH /orders/{id}/members/{mid}/paid`
- **Exchange:** `GET|POST /offers`, `POST /offers/{id}/redeem`, `GET|POST /demand-signals`, `GET /demand/aggregates`, `GET|POST /pickup-points`
- **Analytics:** `GET /analytics`
- **Config:** `GET /config` (campuses, batch slots, demand categories, loyalty rewards, pricing tiers)

---

## 8. UI & design system

Tailwind v4 theme tokens in `frontend/src/index.css` define Swiggy orange `#FC8019`, dark orange `#E26B09`, light orange `#FFF4EC`, charcoal `#1C1E26`, and the Inter font, plus custom animations. `Layout.jsx` provides a desktop sidebar, a sticky header with campus selector and notifications, and a mobile bottom tab bar. `VegBadge` renders FSSAI-style veg/non-veg markers.

---

## 9. Build, test & deployment

- **Backend:** `.venv\Scripts\uvicorn app.main:app --reload`; tests with `.venv\Scripts\python -m pytest -q` (**72 passing**); smoke test `scripts/smoke_api.py`.
- **Frontend:** `npm run dev`, `npm run build`, `npm run lint` (build passes, lint warnings only).
- **Deploy:** `.github/workflows/deploy.yml` builds `frontend/` on pushes to `main`, adds a `404.html` SPA fallback, and publishes to GitHub Pages (`base` is `/swiggy-campus-squad/` in CI).

---

## 10. Honest limitations

- Menus, prices, simulated friends, and rider tracking are demo data; there is no live Swiggy ordering.
- UPI is a QR/deep-link settlement tracker, not a payment processor.
- OTP is exposed in API responses in demo mode by design.
- Swiggy MCP requires OAuth credentials we don't have yet; live catalog sync is implemented but untested against the real server.
- SQLite is used for the demo (Postgres-ready via the database URL).
- No automated frontend tests; the backend is covered by 72 pytest tests.
