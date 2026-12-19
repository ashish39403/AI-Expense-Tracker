from datetime import date

import pytest


async def register_and_login(client, email: str) -> str:
    response = await client.post("/auth/signup", json={"email": email, "password": "strong-pass-123"})
    assert response.status_code == 201
    response = await client.post("/auth/login", data={"username": email, "password": "strong-pass-123"})
    assert response.status_code == 200
    return response.json()["access_token"]


def expense_payload(category: str = "food", expense_date: str = "2026-01-10"):
    return {"amount": "12.50", "category": category, "description": "Lunch", "date": expense_date}


@pytest.mark.asyncio
async def test_signup_login_and_current_user(client):
    token = await register_and_login(client, "reader@example.com")
    response = await client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    assert response.json()["email"] == "reader@example.com"


@pytest.mark.asyncio
async def test_expense_crud_and_owner_isolation(client):
    owner_token = await register_and_login(client, "owner@example.com")
    other_token = await register_and_login(client, "other@example.com")
    owner_headers = {"Authorization": f"Bearer {owner_token}"}
    other_headers = {"Authorization": f"Bearer {other_token}"}

    created = await client.post("/expenses", json=expense_payload(), headers=owner_headers)
    assert created.status_code == 201
    expense_id = created.json()["id"]
    assert created.json()["user_id"] != (await client.get("/auth/me", headers=other_headers)).json()["id"]

    assert (await client.get(f"/expenses/{expense_id}", headers=owner_headers)).status_code == 200
    assert (await client.get(f"/expenses/{expense_id}", headers=other_headers)).status_code == 404
    assert (await client.patch(f"/expenses/{expense_id}", json={"category": "travel"}, headers=other_headers)).status_code == 404
    assert (await client.delete(f"/expenses/{expense_id}", headers=other_headers)).status_code == 404

    updated = await client.patch(f"/expenses/{expense_id}", json={"category": "travel"}, headers=owner_headers)
    assert updated.status_code == 200
    assert updated.json()["category"] == "travel"
    assert (await client.delete(f"/expenses/{expense_id}", headers=owner_headers)).status_code == 204
    assert (await client.get(f"/expenses/{expense_id}", headers=owner_headers)).status_code == 404


@pytest.mark.asyncio
async def test_expense_filters_and_pagination(client):
    token = await register_and_login(client, "filter@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    await client.post("/expenses", json=expense_payload("food", "2026-01-10"), headers=headers)
    await client.post("/expenses", json=expense_payload("food", "2026-01-12"), headers=headers)
    await client.post("/expenses", json=expense_payload("travel", "2026-01-12"), headers=headers)

    response = await client.get("/expenses?category=food&start_date=2026-01-10&end_date=2026-01-12&limit=1", headers=headers)
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["category"] == "food"
    assert date.fromisoformat(response.json()[0]["date"]) == date(2026, 1, 12)


@pytest.mark.asyncio
async def test_auth_validation_and_missing_auth(client):
    assert (await client.get("/expenses")).status_code == 401
    assert (await client.post("/auth/signup", json={"email": "bad-email", "password": "short"})).status_code == 422
    token = await register_and_login(client, "invalid@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    assert (await client.post("/auth/signup", json={"email": "invalid@example.com", "password": "strong-pass-123"})).status_code == 409
    assert (await client.post("/expenses", json={**expense_payload(), "amount": "-1"}, headers=headers)).status_code == 422
    assert (await client.get("/expenses?start_date=2026-02-01&end_date=2026-01-01", headers=headers)).status_code == 422
