# Swiggy Campus Squad — User Walkthrough (Feature by Feature)

A first-person walkthrough of how a hostel student would actually use the app, feature by feature.

---

## 0. Landing in the app (the shell)

I open the app and see the **Login** screen. I register a username and password (or sign in if I already have an account). The whole app is gated behind this, and my token is remembered in the browser.

Once signed in, I land on the **Dashboard**. Before doing anything, I glance at the top bar:

- **Campus selector** — I pick *IIT Bombay — Powai Campus*. Everything (pickup points, offers, demand) is scoped to this campus, and it's remembered in my browser.
- **Status pill** — it says "Demo Prototype" (amber dot). That tells me honestly I'm not looking at live Swiggy data.
- **Bell icon** — notifications from actions I take (squad created, offer applied, OTP generated) pile up here.

---

## 1. Dashboard (`/`) — my control room

As a user I use it to decide what to do next, not to do work:

1. I see my **Personal Savings** and **Reward Points** (I start with 45 points). If I have 40+ points, it says a reward is ready.
2. I see **Upcoming Campus Batch Slots** with "X interested" counts next to each slot. If the 9:30 PM dinner batch has the most interest, that nudges me to order then.
3. I see **Recommended Budget Baskets (≤ ₹180)**. If one looks good, I press **+ Add to MegaBatch** right there.
4. I see **Active Campus Deals** with countdown timers (e.g. "₹35 Off Hostel Biryani MegaBatch • 2h 30m left"). I press **Redeem**.
5. The **Prototype Analytics** panel shows my own activity (orders, average basket, OTP pickup rate) with a note that it's computed from demo actions, not Swiggy production data.

**Behind the scenes:** each Redeem/Add button mutates shared context state, which persists to `localStorage`, and if a MegaBatch doesn't exist yet, one is created for me automatically with a fresh 6-character code.

---

## 2. Demand Exchange (`/demand-exchange`) — I talk to the restaurants

This one has two "hats" I can wear, switched by the toggle in the header.

### As a student
1. I pick the categories my wing wants tonight (e.g. *Biryani & Bowls* + *Late-Night Maggi & Rolls*).
2. I choose my preferred slot (dinner batch) and how many students are interested (say 6).
3. I optionally type a note: "Hostel H12 wing dinner craving."
4. I press **Submit Demand Signal**.
5. Below, I browse **Campus Deals & Limited-Time Offers** and press **Redeem in MegaBatch** on a biryani deal.

**Behind the scenes:** my submission becomes a signal object, is aggregated with the seeded baseline signals, is saved to `localStorage`, and is broadcast to other tabs. Redeeming attaches the offer to my squad and increments its redemption counter.

### As a restaurant partner (demo)
1. I flip to **Restaurant Dashboard**.
2. I see KPI cards: most demanded category, most popular slot, total interested students, offer engagement.
3. I see horizontal bar charts for demand by category and by slot, plus a recent demand feed showing which entries are "Baseline" seeds vs "Live Input" from me.
4. I fill the offer form (restaurant, headline, discount ₹, min basket, slot, expiry) and press **Publish Offer to Student Deals**.
5. Back in the student view, that offer now appears instantly for redemption.

**Behind the scenes:** the charts are real sums over the stored signal list, not fake numbers. Publishing an offer adds it to the shared offer list and broadcasts it.

---

## 3. AI Budget Basket (`/budget-basket`) — I ask for meal ideas

1. I set **students = 3** and drag the **budget slider** to ₹450 (roughly ₹150/person).
2. I choose **Veg Only** or "All", maybe cuisine = *Biryani & Bowls*.
3. I tap mood chips: **Spicy**, **Filling**.
4. I tick a restriction: **No Dairy** (my friend is lactose intolerant).
5. I type a craving: "exam night, something heavy."
6. I press **Generate AI Baskets (₹450 for 3)**.

I get back **3 basket cards**, each with:

- The restaurant name and items with prices and veg badges,
- A per-person estimate,
- An "AI Reasoning" line explaining why it fits (matches Spicy & Filling, respects No Dairy, under budget),
- An **Add Basket to MegaBatch** button.

**Behind the scenes:** the catalog is filtered by my restrictions/budget first. If a Groq API key is configured, the LLM is asked for JSON combos; its answer is validated against real menu names and prices (it can never invent a dish or price). If there's no key or the model misbehaves, a deterministic scoring engine produces the same 3 cards.

If I press Add, the basket's items are spread across squad members (as a "squad feast" when there's more than one student) and I'm taken to MegaBatch.

---

## 4. MegaBatch (`/megabatch`) — where the group order lives

### Creating one
1. I press **Create MegaBatch**.
2. I set my display name, pick a **pickup point** (Hostel Gate A), a **slot** (9:30 PM), and a **restaurant**.
3. I press **Create MegaBatch & Generate Code** → I get something like `K7QP2M`.

### Inviting friends
1. I press **Invite** → a modal opens with a **QR code**, a **Copy Link** button, a **WhatsApp** share, and an **Open 2nd Tab** button.
2. My friend scans the QR or opens the link `.../megabatch?code=K7QP2M` on another tab of the same browser, enters their name, and joins. The join form even detects a live squad and says "Live MegaBatch detected in another tab!"

### Ordering together
1. Each member taps their name at the top of the menu ("Adding items for: Priya") and adds dishes with +/−.
2. On the right I watch **Member Contributions** grow, each person with their own items and net share.
3. I watch the **Smart Batch Fee Tier** meter: at 1–2 members we pay ₹40, at 3–5 it drops to ₹20, at 6 it becomes ₹0. There's a demo button to fill to 6 members.
4. I assign someone as **Gate Runner** (they get a ₹10 perk for collecting food).
5. I can apply a **loyalty reward** (e.g. ₹15 off for 40 points) or keep the redeemed campus offer.
6. The **Bill Summary** shows items total, split batch fee, offer discount, reward discount, runner perk, grand total, and per-person average with estimated savings.
7. I press **Place MegaBatch Order • ₹XXX**.

**Behind the scenes:** the bill is recomputed exactly (shares are allocated proportionally so they sum to the grand total). Placing the order creates an order object with a **deterministic 4-digit OTP derived from the squad code**, deletes the squad snapshot, and broadcasts "order placed" to other tabs so their carts close too.

---

## 5. Smart Pickup (`/pickup`) — collecting the food and settling up

### If there's no order yet
I see "No Active Campus Handover Yet" and a directory of **Approved Pickup Points** for my campus, with instructions for each. I can even **Configure Point** to add my own (e.g. "Hostel 8 Quad") with custom instructions.

### After placing an order
1. The status banner says **Ready for OTP Verification** with restaurant, squad code, and slot.
2. I can change the **pickup point** from the list, and the collection instructions update.
3. The OTP box shows the **generated demo OTP** (there's a hide/show toggle) and tells me to try a wrong one first.
4. I type `0000` → red error: "Incorrect OTP. Collection rejected" with a failed-attempt counter. Nothing is collected.
5. I type the real 4 digits → **OTP Verified — Order Marked as Collected!** My loyalty points increase, savings update, and the attempt/success stats feed the dashboard analytics.
6. On the right, **UPI Settle-Up** lists each member's share. I tap a member → a modal with a **UPI QR**, a copyable UPI ID, and an **Open UPI App** deep link. After paying, I mark them **Paid**.
7. I press **Send WhatsApp Settle Reminder** to nudge people who still owe money.

---

## 6. The cross-cutting things I'd notice as a user

- **My data is on the server:** squads, orders, offers, demand, loyalty and my account live in the backend database, so signing in from another browser shows the same state. (The demo OTP is still shown on screen in demo mode.)
- **Multi-client feels live:** when another squad member changes the cart, my open tab receives a WebSocket update and refreshes the squad without a manual reload.
- **Everything is honest about being a demo:** the OTP is shown on screen, prices are labelled "Demo Catalog", rider tracking is explicitly absent, and UPI is just a QR/deep link, not a real payment.

---

A typical full session looks like: **Dashboard → Demand Exchange (submit demand / grab a deal) → AI Budget Basket → MegaBatch (invite friends, fill cart, place order) → Smart Pickup (settle UPI, verify OTP)**.
