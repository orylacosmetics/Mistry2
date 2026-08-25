"""ForgeOS backend API tests: catalog, orders and vendor jobs flows."""
import re
import pytest


# --- Health / Catalog ---
class TestCatalog:
    def test_root(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/")
        assert r.status_code == 200
        assert r.json().get("message") == "ForgeOS Fabrication API"

    def test_catalog_seeded(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/catalog")
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        assert len(items) >= 6
        required = {"id", "design_no", "name", "category", "material", "rate", "rate_value", "icon"}
        for it in items:
            assert required.issubset(it.keys()), f"missing fields in {it}"
            assert "_id" not in it
            assert isinstance(it["rate_value"], int)
        design_nos = {it["design_no"] for it in items}
        for n in ["01", "02", "03", "04", "05", "06"]:
            assert n in design_nos


# --- Orders CRUD ---
@pytest.fixture(scope="module")
def created_order_ctx():
    return {}


class TestOrders:
    def test_create_order(self, api_client, base_url, created_order_ctx):
        catalog = api_client.get(f"{base_url}/api/catalog").json()
        first = catalog[0]
        payload = {
            "design_id": first["id"],
            "design_name": first["name"],
            "design_category": first["category"],
            "material": "Steel 304",
            "height_ft": 6,
            "width_ft": 8,
            "qty": 2,
            "customer_name": "TEST_Ram",
            "customer_phone": "+91 90000 00000",
            "customer_address": "TEST Ashok Nagar, Jaipur",
            "customer_area": "TEST Ashok Nagar",
            "payment_method": "cash",
            "token_amount": 5000,
            "total_amount": 20000,
        }
        r = api_client.post(f"{base_url}/api/orders", json=payload)
        assert r.status_code == 200, r.text
        order = r.json()
        assert "_id" not in order
        assert order["status"] == "Booked"
        assert re.match(r"^DSN-\d{4}-\d{4}$", order["order_number"]), order["order_number"]
        assert order["customer_name"] == "TEST_Ram"
        assert order["total_amount"] == 20000
        created_order_ctx["order"] = order

    def test_list_orders_sorted(self, api_client, base_url, created_order_ctx):
        r = api_client.get(f"{base_url}/api/orders")
        assert r.status_code == 200
        orders = r.json()
        assert isinstance(orders, list) and orders
        ids = [o["id"] for o in orders]
        assert created_order_ctx["order"]["id"] in ids
        # Newest first - our created should appear before older seeded ones
        created_at = [o["created_at"] for o in orders]
        assert created_at == sorted(created_at, reverse=True)
        assert all("_id" not in o for o in orders)

    def test_get_order_by_id(self, api_client, base_url, created_order_ctx):
        oid = created_order_ctx["order"]["id"]
        r = api_client.get(f"{base_url}/api/orders/{oid}")
        assert r.status_code == 200
        assert r.json()["id"] == oid

    def test_get_order_404(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/orders/nonexistent-id-xyz")
        assert r.status_code == 404


# --- Vendor Jobs ---
class TestJobs:
    def test_jobs_only_vendor_statuses(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/jobs")
        assert r.status_code == 200
        jobs = r.json()
        assert isinstance(jobs, list)
        allowed = {"Assigned", "In Progress", "Job Done"}
        for j in jobs:
            assert j["status"] in allowed, f"unexpected status {j['status']}"
            assert "_id" not in j

    def test_jobs_include_seed(self, api_client, base_url):
        jobs = api_client.get(f"{base_url}/api/jobs").json()
        nums = [j["order_number"] for j in jobs]
        # At least the two seeded jobs should exist
        assert len(nums) >= 2

    def test_job_status_transitions(self, api_client, base_url):
        jobs = api_client.get(f"{base_url}/api/jobs").json()
        assigned = next((j for j in jobs if j["status"] == "Assigned"), None)
        if not assigned:
            pytest.skip("No Assigned job present to progress")
        jid = assigned["id"]

        r = api_client.patch(f"{base_url}/api/jobs/{jid}/status", json={"status": "In Progress"})
        assert r.status_code == 200
        assert r.json()["status"] == "In Progress"

        r = api_client.patch(f"{base_url}/api/jobs/{jid}/status", json={"status": "Job Done"})
        assert r.status_code == 200
        assert r.json()["status"] == "Job Done"

        r = api_client.patch(f"{base_url}/api/jobs/{jid}/status", json={"status": "Out for Delivery"})
        assert r.status_code == 200
        assert r.json()["status"] == "Out for Delivery"

        # After Out for Delivery, job should not appear in vendor jobs list
        jobs2 = api_client.get(f"{base_url}/api/jobs").json()
        assert jid not in [j["id"] for j in jobs2]

    def test_job_status_404(self, api_client, base_url):
        r = api_client.patch(f"{base_url}/api/jobs/nonexistent-xyz/status", json={"status": "In Progress"})
        assert r.status_code == 404

    def test_get_job_404(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/jobs/nonexistent-xyz")
        assert r.status_code == 404
