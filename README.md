<div align="center">

# 🧡 Swiggy Campus Squad

**An AI-powered campus food ecosystem making food ordering affordable for students while helping restaurants and Swiggy capture organised group demand.**

*Built for **Swiggy Food for Thought 2.0***

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Groq](https://img.shields.io/badge/Groq-Llama_3.1_8B-F55036?style=for-the-badge)](https://groq.com/)

</div>

---

## 🎯 Ecosystem Overview (5 Navigation Views, 4 Core Modules)

| Navigation View | Core Module | Capabilities |
| :--- | :--- | :--- |
| **Dashboard** (`/`) | **Ecosystem Home & Telemetry** | Active campus selector, live MegaBatch status, upcoming batch slots, recommended budget baskets, active campus deals, personal savings & rewards, and honest prototype analytics. |
| **MegaBatch** (`/megabatch`) | **1. Smart Campus MegaBatch** | Create or join squads with validated 6-character codes, QR/WhatsApp invites, multi-tab `BroadcastChannel` sync, scheduled ordering slots, configurable batch pricing (`1–2: ₹40`, `3–5: ₹20`, `6+: ₹0`), UPI Settle-Up, and integrated Loyalty & Rewards. |
| **AI Budget Basket** (`/budget-basket`) | **2. AI Budget Basket** | Takes total budget, student count, veg/non-veg preference, cuisine preference, food preferences, and dietary restrictions (`No Dairy`, `No Nuts`, `No Egg`, `No Gluten`, `Low Spice`, `High Protein`); recommends 3 baskets with per-person cost, reasoning, and 1-tap **Add to MegaBatch**. |
| **Demand Exchange** (`/demand-exchange`) | **3. Campus Demand Exchange** | **Student View:** Submit food category & slot preferences, browse limited-time campus deals, and redeem eligible offers into MegaBatch. **Restaurant Partner Dashboard:** View real aggregated campus demand by category & time slot, publish limited-time campus offers, and track redemptions. |
| **Smart Pickup** (`/pickup`) | **4. Smart Campus Pickup** | Approved & configurable campus pickup points, Gate Runner assignment, collection instructions, UPI payment settlement tracker (`Paid` / `Pending`), and strict 4-digit OTP verification (rejects incorrect OTPs; updates collection & rewards on valid OTP). |

---

## 🔌 Swiggy MCP Adapter & Data Honesty

`src/lib/swiggyMcp.js` isolates UI components from MCP transport/tool schemas:
- **Live MCP Mode (Optional):** Set `VITE_SWIGGY_MCP_BRIDGE_URL` in `.env` to connect a verified Swiggy MCP HTTP bridge for restaurant discovery and menu retrieval.
- **Demo Fallback Mode (Default):** When no Swiggy MCP bridge is connected, the app runs on `src/data/restaurants.json` and explicitly labels menus, batch pricing assumptions, UPI settlement tracking, and prototype telemetry as **Demo / Simulated** — never claiming fabricated live Swiggy pricing or live GPS rider tracking.
- **AI Fallback:** When `VITE_GROQ_API_KEY` is absent or unavailable, `src/lib/groq.js` seamlessly uses the deterministic rule-based basket engine (`recommendBasketLocally`).

---

## 📁 Project Architecture

```text
src/
├── components/
│   ├── InviteModal.jsx       # QR code, WhatsApp share & 2nd-tab live sync launcher
│   ├── Layout.jsx            # 5-tab responsive shell, campus selector & notifications
│   ├── Toast.jsx             # Floating toast notifications
│   ├── UpiSettleModal.jsx    # Per-member UPI QR code & payment status modal
│   └── VegBadge.jsx          # FSSAI Veg / Non-Veg indicator
├── context/
│   └── CartContext.jsx       # Unified ecosystem state, BroadcastChannel sync, loyalty & BI aggregates
├── data/
│   └── restaurants.json      # 6 demo campus restaurants with allergen, protein & spice metadata
├── lib/
│   ├── groq.js               # Groq Llama 3.1 + dietary-aware rule-based AI Budget Basket engine
│   ├── swiggyMcp.js          # Swiggy MCP integration adapter + honest demo catalog fallback
│   └── utils.js              # Campuses, categories, batch slots, demo pricing tiers & OTP helpers
└── pages/
    ├── Dashboard.jsx         # Ecosystem hub & prototype business impact analytics
    ├── MegaBatch.jsx         # Smart Campus MegaBatch (Group Cart + Loyalty + Batch Pricing)
    ├── BudgetBasket.jsx      # AI Budget Basket (6 inputs + reasoning + Add to MegaBatch)
    ├── DemandExchange.jsx    # Student Demand & Deals + Restaurant Partner BI Dashboard
    └── SmartPickup.jsx       # Pickup point selector, UPI settle-up & 4-digit OTP verification
```

---

## 🚀 Setup & Build

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure Groq API key & Swiggy MCP Bridge URL
cp .env.example .env

# 3. Start local dev server
npm run dev

# 4. Production build & lint check
npm run build
npm run lint
```

---

## 🎬 Competition Demo Walkthrough

1. **Dashboard (`/`)**: Select a campus in the top bar (e.g., *IIT Bombay — Powai Campus*) and review personal savings, reward points, active deals, and prototype telemetry.
2. **Demand Exchange (`/demand-exchange`)**:
   - In **Student View**, select a category & slot and click **Submit Demand Signal**.
   - Switch to **Restaurant Dashboard** to watch the demand bars update live, then create a limited-time offer (e.g., *₹40 Off Hostel Biryani*).
   - Switch back to **Student View** and click **Redeem in MegaBatch**.
3. **AI Budget Basket (`/budget-basket`)**: Set budget (`₹450`), group size (`3 students`), dietary preferences (`No Dairy`), and click **Generate AI Baskets** → click **Add Basket to MegaBatch**.
4. **Smart Campus MegaBatch (`/megabatch`)**: Simulate friends or fill to 6 members to watch the demo batch fee drop (`₹40 → ₹20 → ₹0`), apply a loyalty reward, inspect exact per-member shares, and click **Place MegaBatch Order**.
5. **Smart Campus Pickup (`/pickup`)**: Verify UPI settle-up status, enter an **incorrect OTP** (confirming rejection), then enter the **generated 4-digit demo OTP** to complete collection and earn loyalty points.
