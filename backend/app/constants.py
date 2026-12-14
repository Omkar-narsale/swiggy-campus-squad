"""Static campus-domain configuration, mirrored from the frontend's src/lib/utils.js."""

CAMPUSES = [
    {
        "id": "iitb",
        "name": "IIT Bombay — Powai Campus",
        "short_name": "IITB Powai",
        "pickup_points": [
            {
                "id": "iitb-hostel-gate-a",
                "name": "Hostel Gate A (H1–H6)",
                "instructions": "Meet near the Hostel 4 security desk. Verify the 4-digit OTP before handing over bags.",
            },
            {
                "id": "iitb-hostel-gate-b",
                "name": "Hostel Gate B (H12–H15)",
                "instructions": "Collect from the shaded cycle stand counter opposite H12 main gate.",
            },
            {
                "id": "iitb-library-entrance",
                "name": "Central Library Porch",
                "instructions": "Wait outside the ground-floor reading hall turnstile. No food inside reading rooms.",
            },
        ],
    },
    {
        "id": "nitk",
        "name": "NITK Surathkal — Hostel Zone",
        "short_name": "NITK Surathkal",
        "pickup_points": [
            {
                "id": "nitk-mega-tower-gate",
                "name": "Mega Tower Block Gate",
                "instructions": "Collect at the Mega Tower ground porch bench. Confirm squad code & OTP.",
            },
            {
                "id": "nitk-girls-hostel-gate",
                "name": "GH Block Main Gate",
                "instructions": "Handover at the GH security kiosk counter. Verify 4-digit pickup OTP.",
            },
            {
                "id": "nitk-main-bldg-circle",
                "name": "Academic Pavilion Circle",
                "instructions": "Meet near the central atrium steps next to the campus shuttle stop.",
            },
        ],
    },
    {
        "id": "bits",
        "name": "BITS Pilani — Campus",
        "short_name": "BITS Pilani",
        "pickup_points": [
            {
                "id": "bits-fk-circle",
                "name": "FD-II & Akshay Gate",
                "instructions": "Collect near the Akshay Supermarket steps. Verify OTP before closing order.",
            },
            {
                "id": "bits-ram-budh-gate",
                "name": "Ram–Budh Hostel Chowk",
                "instructions": "Handover at the hostel quad lamp post desk. Gate Runner checks OTP.",
            },
            {
                "id": "bits-library-lawn",
                "name": "Central Library Lawn",
                "instructions": "Meet at the library entry bollard counter before taking parcels to rooms.",
            },
        ],
    },
]

DEMAND_CATEGORIES = [
    "Biryani & Bowls",
    "Chai & Bakery",
    "Burgers & Fries",
    "South Indian",
    "Late-Night Maggi & Rolls",
    "Healthy & Protein",
]

BATCH_SLOTS = [
    {"id": "lunch-batch", "label": "1:00 PM Lunch Batch", "window": "1:00 PM – 1:15 PM", "tag": "Between Lectures"},
    {"id": "evening-batch", "label": "5:30 PM Chai & Snacks", "window": "5:30 PM – 5:45 PM", "tag": "Post-Lab Drop"},
    {"id": "dinner-batch", "label": "9:30 PM Mega-Batch", "window": "9:30 PM – 9:45 PM", "tag": "Most Popular Slot"},
    {"id": "night-batch", "label": "1:30 AM Exam Drop", "window": "1:30 AM – 1:45 AM", "tag": "All-Nighter Batch"},
]

BATCH_PRICING_TIERS = [
    {"min_members": 1, "max_members": 2, "fee": 40, "label": "1–2 members: ₹40 batch fee"},
    {"min_members": 3, "max_members": 5, "fee": 20, "label": "3–5 members: ₹20 batch fee"},
    {"min_members": 6, "max_members": 99, "fee": 0, "label": "6+ members: ₹0 batch fee"},
]

LOYALTY_REWARDS = [
    {
        "id": "chai-pass",
        "title": "Campus Chai Credit",
        "description": "₹15 instant discount on any MegaBatch order ≥ ₹150",
        "points_cost": 40,
        "discount_amount": 15,
        "min_order": 150,
        "min_members": 1,
        "waives_batch_fee": False,
    },
    {
        "id": "batch-waiver",
        "title": "Zero-Fee Batch Boost",
        "description": "Waives up to ₹20 batch delivery fee on 2+ member squads",
        "points_cost": 80,
        "discount_amount": 20,
        "min_order": 100,
        "min_members": 1,
        "waives_batch_fee": True,
    },
    {
        "id": "feast-bonus",
        "title": "Squad Feast ₹35 Booster",
        "description": "₹35 off group orders ≥ ₹350 with 3+ members",
        "points_cost": 140,
        "discount_amount": 35,
        "min_order": 350,
        "min_members": 3,
        "waives_batch_fee": False,
    },
]

RUNNER_INCENTIVE = 10
SOLO_FEE_ASSUMPTION = 40


def compute_batch_fee(member_count: int) -> int:
    count = max(1, member_count)
    if count >= 6:
        return 0
    if count >= 3:
        return 20
    return 40
