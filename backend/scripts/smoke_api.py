"""End-to-end smoke test against a running API.

Usage:
    .venv\\Scripts\\python scripts\\smoke_api.py [base_url]
"""

import sys
import time

import httpx

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")


def wait_for_server() -> None:
    for _ in range(30):
        try:
            httpx.get(f"{BASE}/health", timeout=2)
            return
        except httpx.HTTPError:
            time.sleep(0.5)
    raise SystemExit("API did not become healthy in time")


def main() -> None:
    wait_for_server()
    print("health:", httpx.get(f"{BASE}/health").json())

    reg = httpx.post(
        f"{BASE}/auth/register",
        json={"username": "smoke_user", "password": "secret123"},
    )
    if reg.status_code == 400:
        reg = httpx.post(
            f"{BASE}/auth/login",
            json={"username": "smoke_user", "password": "secret123"},
        )
    reg.raise_for_status()
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    print("auth:", reg.status_code, reg.json()["user"]["username"])

    squad_resp = httpx.post(
        f"{BASE}/squads", json={"restaurant_id": "chai-point"}, headers=headers
    )
    squad_resp.raise_for_status()
    code = squad_resp.json()["code"]
    print("squad:", code)

    menu = httpx.get(f"{BASE}/restaurants/chai-point/menu").json()["items"]
    item_resp = httpx.post(
        f"{BASE}/squads/{code}/items",
        json={"menu_item_id": menu[0]["id"]},
        headers=headers,
    )
    item_resp.raise_for_status()
    print("item added, items total:", item_resp.json()["bill"]["items_total"])

    order_resp = httpx.post(f"{BASE}/squads/{code}/order", headers=headers)
    order_resp.raise_for_status()
    order = order_resp.json()
    print("order:", order["code"], "demo OTP:", order["demo_otp"])

    wrong = "0000" if order["demo_otp"] != "0000" else "1111"
    bad = httpx.post(
        f"{BASE}/orders/{order['id']}/otp", json={"otp": wrong}, headers=headers
    )
    print("wrong OTP:", bad.status_code)

    good = httpx.post(
        f"{BASE}/orders/{order['id']}/otp",
        json={"otp": order["demo_otp"]},
        headers=headers,
    )
    good.raise_for_status()
    print(
        "correct OTP:",
        good.json()["order"]["status"],
        "earned:",
        good.json()["earned_points"],
    )

    mcp = httpx.get(f"{BASE}/mcp/status").json()
    print("MCP connected:", mcp["connected"], "|", mcp["last_error"])

    print("\nSMOKE TEST PASSED")


if __name__ == "__main__":
    main()
