# Swiggy Campus Squad — Backend

FastAPI backend for the Swiggy Campus Squad prototype. SQLite + SQLModel for
storage, JWT auth, and a Swiggy MCP client for restaurant discovery.

## Setup

```powershell
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
Copy-Item .env.example .env   # edit secrets / MCP settings if needed
```

## Run

```powershell
.venv\Scripts\uvicorn app.main:app --reload
```

- API docs: http://127.0.0.1:8000/docs
- Health: http://127.0.0.1:8000/health
- Swiggy MCP status: http://127.0.0.1:8000/mcp/status

## Test

```powershell
.venv\Scripts\python -m pytest -q
```

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health` | Health check |
| GET | `/config` | Static UI configuration (campuses, slots, rewards, categories) |
| POST | `/auth/register` | Create account (username + password) → JWT |
| POST | `/auth/login` | Log in → JWT |
| GET | `/auth/me` | Current user (Bearer token) |
| GET | `/restaurants?campus=` | Restaurant catalog with menus |
| GET | `/restaurants/{id}/menu` | Menu for one restaurant |
| POST | `/catalog/sync` | Refresh the catalog from Swiggy MCP (auth) |
| POST | `/baskets/recommend` | AI Budget Basket (Groq when configured, else the deterministic engine) |
| GET | `/mcp/status` | Swiggy MCP connection status & discovered tools |
| POST | `/swiggy/auth/start` | Begin Swiggy OAuth (returns authorize URL) |
| GET | `/swiggy/auth/callback` | OAuth redirect target (exchanges the code) |
| GET | `/swiggy/auth/status` | OAuth connection status |
| POST | `/swiggy/auth/refresh` | Refresh the Swiggy access token |
| POST | `/swiggy/auth/logout` | Revoke and clear the Swiggy session |
| POST | `/squads` | Create a MegaBatch |
| GET | `/squads/active` | Current user's active MegaBatch |
| GET | `/squads/{code}` | View a MegaBatch |
| POST | `/squads/{code}/join` | Join a MegaBatch |
| PATCH | `/squads/{code}` | Update pickup point, slot, restaurant, runner, UPI, offer, reward |
| POST | `/squads/{code}/items` | Add a menu item for a member |
| POST | `/squads/{code}/basket` | Add an AI basket (optionally distributed across members) |
| PATCH | `/squads/{code}/items/{id}` | Change item quantity (`delta`) |
| DELETE | `/squads/{code}/items/{id}` | Remove an item |
| POST | `/squads/{code}/simulate-friends` | Demo: add 3 simulated friends |
| POST | `/squads/{code}/fill` | Demo: fill to 6 members (₹0 fee tier) |
| POST | `/squads/{code}/leave` | Leave / close the MegaBatch |
| WS | `/squads/{code}/ws?token=` | Live squad/order updates |
| POST | `/squads/{code}/order` | Place the order → OTP for pickup || GET | `/orders/current` | Latest order for the user |
| GET | `/orders/{id}` | Order detail |
| POST | `/orders/{id}/otp` | Verify pickup OTP (max 5 wrong attempts) |
| PATCH | `/orders/{id}/pickup-point` | Change pickup location |
| PATCH | `/orders/{id}/members/{mid}/paid` | Toggle UPI settled status |
| GET | `/offers` | Campus offers |
| POST | `/offers` | Publish an offer (auth) |
| POST | `/offers/{id}/redeem` | Attach an offer to the active MegaBatch |
| GET | `/demand-signals` | Submitted demand signals |
| POST | `/demand-signals` | Submit a demand signal |
| GET | `/demand/aggregates` | Aggregated demand by category & slot |
| GET | `/pickup-points?campus_id=` | Pickup points |
| POST | `/pickup-points` | Add a custom pickup point |
| GET | `/analytics` | Prototype business metrics from real DB data |

## Swiggy MCP

Endpoints are configured in `.env`:

- Food: `https://mcp.swiggy.com/food` (used by the app)
- Instamart: `https://mcp.swiggy.com/im`
- Dineout: `https://mcp.swiggy.com/dineout`
- Scenes: `https://mcp.swiggy.com/scenes`

Tool names are discovered at startup (`tools/list`) and never hardcoded. If the
endpoint is unreachable or requires auth we don't have, the API transparently
serves the seeded demo catalog and reports the real error at `/mcp/status`.

### Connecting your Swiggy account (OAuth)

Swiggy uses OAuth 2.1 + PKCE with dynamic client registration. The backend is the
OAuth client; tokens never reach the browser.

1. Make sure `SWIGGY_OAUTH_REDIRECT_URI` points at this API
   (`http://localhost:8000/swiggy/auth/callback` by default). Swiggy must
   allowlist that exact URI (email builders@swiggy.in for new ones).
2. In the app, click **Connect Swiggy** (or call `POST /swiggy/auth/start`).
3. Complete the phone + OTP consent in the browser. Swiggy redirects back to
   `/swiggy/auth/callback`, the backend exchanges the code, stores the tokens and
   syncs the live catalog.

Tokens are stored **per user** in the `swiggycredential` table (access token ~5 days, rotating
refresh token ~30 days) and refreshed automatically when they are about to expire.

Diagnose connectivity manually:

```powershell
.venv\Scripts\python scripts\check_mcp.py
```

For a quick test you can also paste a short-lived access token into
`SWIGGY_MCP_TOKEN` in `.env`.

## Milestones

- [x] **M1** — Scaffold, SQLite, seeded catalog, username/password auth + JWT, MCP client with tool discovery
- [x] **M2** — Squads, members, items, server-side bill engine
- [x] **M3** — Orders, OTP verification, UPI settlement tracking
- [x] **M4** — Offers, demand signals, aggregates, pickup points, analytics
- [x] **M5** — WebSocket sync + frontend integration (login page, API-backed context)
- [x] **M6** — MCP catalog mapping (code complete; goes live once Swiggy OAuth access is provided)

## Smoke test

With the server running:

```powershell
.venv\Scripts\python scripts\smoke_api.py
```

## Diagnostics

| Script | Purpose |
| --- | --- |
| `scripts/check_mcp.py` | Raw MCP connectivity + full exception tree |
| `scripts/inspect_swiggy.py [tool] [json]` | List tools/schemas or call one tool |
| `scripts/sync_catalog.py` | Run the catalog sync with the stored token |
| `scripts/probe_token.py` | Check the stored token's HTTP status (401 vs 429) |
| `scripts/smoke_api.py` | End-to-end API smoke test |

If Swiggy rate-limits you (`429`), wait for the window to reset before syncing again.
The sync uses a single MCP session for all calls to stay well under the limit.
