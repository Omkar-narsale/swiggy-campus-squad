<div align="center">

# 🧡 Swiggy Campus Squad

**Split hostel delivery fees, discover AI-curated budget combos, and track group orders to your campus gate.**

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Groq](https://img.shields.io/badge/Groq-Llama_3.1_8B-F55036?style=for-the-badge)](https://groq.com/)
[![Responsive Web App](https://img.shields.io/badge/Responsive_Web_App-Desktop_+_Mobile-FC8019?style=for-the-badge)](#)

[**Live Demo (GitHub Pages)**](https://omkar-narsale.github.io/swiggy-campus-squad/) · [**60s Demo Script**](#-60-second-hackathon-demo-script) · [**Setup Guide**](#-local-setup)

</div>

---

## ✨ Why Swiggy Campus Squad?

College students ordering solo from hostels pay a flat **₹40 delivery fee** on every order. **Swiggy Campus Squad** turns hostel cravings into a 1-tap group experience:

| Feature | Tab | What It Solves |
| :--- | :--- | :--- |
| **Hostel Group Cart & Gate Runner** | `Squad` | Generate a 6-char squad code, assign a **Gate Runner** for an instant **₹10 perk**, and split delivery fees equally across members. |
| **Scheduled Hostel Mega-Batch Slots** | `Squad` | Pick **9:30 PM Mega-Batch** or **1:30 AM Exam Drop** to unlock dynamic fee drops (`1–2: ₹40 → 3–5: ₹20 → 6+: ₹0 FREE Delivery`). |
| **Live Multi-Tab Sync + QR Invite** | `Squad` | Share a QR code, WhatsApp invite, or `?code=` deep-link and sync items & placed orders live across tabs with zero backend via `BroadcastChannel` + `localStorage`. |
| **1-Tap UPI Split & Settle-Up** | `Track` | Generate per-member `upi://pay` QR codes & app deep-links, track **Paid / Pending** status live, and ping friends on WhatsApp. |
| **AI Budget Meal & Squad Feast Finder** | `Budget AI` | Switch between **Solo Meal (`₹80–₹400`)** and **Squad Feast (`₹250–₹1500` for 2–6 friends)**, type a natural-language craving prompt, pick mood chips, toggle Veg-Only, and load a full group feast into your Squad Cart via **Groq Llama 3.1 8B Instant** (or local fallback). |
| **Campus Route Map, OTP & Drop Tracker** | `Track` | Live SVG campus route map with animated rider marker, 4-digit Pickup OTP, 4-stage timeline (`Placed → Preparing → Out for Delivery → Arrived`), and persistent Campus Savings Vault. |

---

## 🗺️ Interactive User Flow

```mermaid
flowchart LR
    A["Squad Tab"] -->|"Start Order / Join with Code"| B["Simulate 3 Friends"]
    B -->|"Add Items per Member"| C["Split ₹40 Fee & See Savings"]
    D["Budget AI Tab"] -->|"Budget + Mood + Veg Filter"| E["Groq Llama 3.1 / Local Engine"]
    E -->|"Add to Squad Cart"| C
    C -->|"Place Squad Order"| F["Track Tab (5s Auto-Stages)"]
    F -->|"Arrived at Drop Point"| G["Picked Up!"]
```

---

## 💰 Delivery Split Math

| Squad Size | Express Fee (`₹40`) | Mega-Batch Fee | Saved Per Student (Mega-Batch) |
| :---: | :---: | :---: | :---: |
| 1 student | ₹40 each | ₹40 total | ₹0 |
| 2 students | ₹20 each | ₹40 total (₹20 each) | **₹20 saved** |
| 4 students | ₹10 each | ₹20 total (₹5 each) | **₹35 saved** |
| 6+ students | ₹6.67 each | **₹0 FREE** | **₹40 saved (100% Free!)** |

---

## 🤖 Budget AI Pipeline

```mermaid
sequenceDiagram
    participant U as Student UI
    participant F as filterMenusForBudget()
    participant G as Groq (llama-3.1-8b-instant)
    participant L as Local Rule Engine

    U->>F: mode (Solo/Squad Feast), budget, moods, cravingPrompt, vegOnly
    F-->>U: Filtered campus menu JSON
    alt VITE_GROQ_API_KEY configured
        U->>G: Request 3 JSON combos/feasts <= budget
        G-->>U: Combos JSON -> validateCombos()
    else No key or API failure
        U->>L: Score & combine items by mood + craving keywords
        L-->>U: 3 guaranteed combos/feasts <= budget
    end
```

<details>
<summary><strong>🎬 60-Second Hackathon Demo Script (Click to expand)</strong></summary>

1. **0:00–0:10 — Setup & Start Squad (`Squad` tab)**
   > *"Students in hostels pay ₹40 delivery each when ordering solo. With Swiggy Campus Squad, I pick Biryani Blues, select Hostel Gate B as our drop point, and tap Start Squad Order to generate a 6-character code."*
2. **0:10–0:22 — Live QR Invite, Friends Join & Savings Highlight**
   > *"I tap Invite to show a scannable QR code, WhatsApp share link, or open a 2nd browser tab with `?code=` where carts sync live in real time — or tap Simulate 3 Friends Joining. Aarav, Priya, and Rohan appear with their items grouped by member. Immediately, the green banner shows: Each of you saved ₹30 vs ordering solo because the ₹40 fee splits to ₹10 each."*
3. **0:22–0:38 — AI Budget Meal & Squad Feast Finder (`Budget AI` tab)**
   > *"Not sure what fits your pocket? In Budget AI, I toggle Squad Feast for 4 friends under ₹600, tap Spicy, type 'exam all-nighter chai + spicy snacks', and hit Build 3 Squad Feasts. Groq Llama 3.1 (or our instant local fallback) returns 3 validated group feasts (~₹145/person) and distributes the items across all 4 members in 1 tap!"*
4. **0:38–0:60 — Place Order, UPI Settle-Up & Drop Point Tracker (`Track` tab)**
   > *"Back in Squad, I assign a Gate Runner for ₹10 off and tap Place Squad Order. We land on the Campus Drop Point Tracker showing Hostel Gate B, our pickup slot, live 5-second stage updates, and a UPI Settle-Up card where friends can scan a QR or open GPay/PhonePe to pay their exact share. Once arrived, tapping Picked up completes the squad order!"*

</details>

<details>
<summary><strong>🍽️ Included Campus Restaurants & Menu Coverage (6 Spots)</strong></summary>

- **Chai Point** (`0.4 km`) — Ginger Masala Chai Flask, Bun Maska Jam, Punjabi Samosa, Chicken Keema Puff, Honey Lemon Green Tea, Banana Walnut Cake Slice
- **Biryani Blues** (`0.9 km`) — Hyderabadi Chicken Dum Biryani, Paneer 65 Biryani Bowl, Egg Masala Biryani, Veg Subz Dum Biryani, Double Ka Meetha, Chicken Seekh Kebab
- **Burger Hub** (`0.6 km`) — Crispy Aloo Tikki Burger, Fiery Peri-Peri Chicken Burger, Double Cheese Paneer Burger, Masala Fries, Oreo Brownie Thick Shake
- **South Spice** (`0.3 km`) — Ghee Karam Masala Dosa, Steamed Idli Vada Combo, Podi Button Idli, Chicken Pepper Roast & Parotta, Filter Coffee Flask, Ragi Malt & Pineapple Kesari
- **Maggi Junction** (`0.2 km`) — Tadka Cheese Maggi, Egg Bhurji Maggi Bowl, Steamed Chicken Momos, Tandoori Paneer Kathi Roll, Cold Milo Shake, Chilli Garlic Veg Noodles
- **Healthy Bowl** (`0.8 km`) — Grilled Chicken Herb Quinoa Bowl, Peri-Peri Paneer Protein Salad, Rajma Chawal Fit Box, Peanut Butter Banana Smoothie, Boiled Egg & Avocado Toast, Dark Chocolate Berry Chia Cup

</details>

<details>
<summary><strong>📁 Project Structure</strong></summary>

```text
.github/workflows/deploy.yml  # Auto-deploy to GitHub Pages on push to main
public/manifest.webmanifest       # PWA-ready web app manifest
src/
├── components/
│   ├── CampusDropMap.jsx     # Interactive SVG campus route map & 4-digit Pickup OTP
│   ├── InviteModal.jsx       # QR code, WhatsApp share & 2nd-tab live sync launcher
│   ├── Layout.jsx            # Responsive Web App shell (desktop sidebar + mobile bottom tabs)
│   ├── Toast.jsx             # Floating toast notifications
│   ├── UpiSettleModal.jsx    # Per-member UPI QR code & app deep-link settle modal
│   └── VegBadge.jsx          # FSSAI Veg / Non-Veg indicator
├── context/
│   └── CartContext.jsx       # Squad state, Mega-Batch fee drop, BroadcastChannel sync & order timer
├── data/
│   └── restaurants.json      # 6 campus restaurants with tagged menu items
├── lib/
│   ├── groq.js               # Groq Llama 3.1 integration + local fallback engine
│   └── utils.js              # Drop points, Mega-Batch slots & rupee formatting helpers
├── pages/
│   ├── Squad.jsx             # Hostel Group Cart
│   ├── BudgetAI.jsx          # AI Budget Meal Finder
│   └── Track.jsx             # Campus Drop Point Tracker
├── App.jsx
├── index.css
└── main.jsx
```

</details>

---

## 🚀 Local Setup

```bash
# 1. Clone the repository
git clone https://github.com/Omkar-narsale/swiggy-campus-squad.git
cd swiggy-campus-squad

# 2. Install dependencies
npm install

# 3. (Optional) Add your Groq API key for live Llama 3.1 recommendations
cp .env.example .env
# Edit .env and set VITE_GROQ_API_KEY=gsk_...

# 4. Run the dev server
npm run dev
```

> **Zero-breakage Guarantee:** If `.env` or `VITE_GROQ_API_KEY` is omitted, **Budget AI** seamlessly uses the built-in local rule-based recommender.

---

## 🌐 Interactive GitHub Pages Deployment

This repo includes [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) to automatically build and host the live interactive app at:

`https://omkar-narsale.github.io/swiggy-campus-squad/`

To activate it once in your GitHub repository:
1. Open **Settings → Pages** in GitHub.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Push to `main` (or run the workflow manually from the **Actions** tab).
