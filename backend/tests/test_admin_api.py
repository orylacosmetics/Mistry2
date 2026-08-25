"""Admin console backend tests: /admin/verify, /admin/stats, vendors CRUD,
catalog CRUD, orders assign/status, customers aggregation."""
import pytest


# --- Admin PIN gate ---
class TestAdminVerify:
    def test_verify_correct_pin(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/admin/verify", json={"pin": "5840"})
        assert r.status_code == 200
        assert r.json() == {"ok": True}

    def test_verify_wrong_pin(self, api_client, base_url):
        r = api_client.post(f"{base_url}/api/admin/verify", json={"pin": "0000"})
        assert r.status_code == 401


# --- Admin stats ---
class TestAdminStats:
    def test_stats_shape(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/admin/stats")
        assert r.status_code == 200
        s = r.json()
        required = {"total_orders", "active_jobs", "completed", "unassigned",
                    "total_revenue", "vendors_count", "catalog_count",
                    "unique_customers", "breakdown"}
        assert required.issubset(s.keys())
        assert isinstance(s["breakdown"], dict)
        for k in ["Booked", "Assigned", "In Progress", "Job Done", "Out for Delivery"]:
            assert k in s["breakdown"]
        assert s["vendors_count"] >= 3
        assert s["catalog_count"] >= 6
        assert isinstance(s["total_revenue"], int)


# --- Vendors CRUD ---
@pytest.fixture(scope="module")
def vendor_ctx():
    return {}


class TestVendors:
    def test_list_vendors_seeded(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/vendors")
        assert r.status_code == 200
        vs = r.json()
        names = {v["name"] for v in vs}
        for expected in ["Mahesh Ironworks", "Ravi Fabricators", "Sunrise Metal Works"]:
            assert expected in names
        for v in vs:
            assert "_id" not in v
            assert v["status"] in ("active", "inactive")

    def test_create_vendor(self, api_client, base_url, vendor_ctx):
        payload = {"name": "TEST_Anvil Co", "phone": "+91 90000 11111",
                   "workshop_area": "TEST Sector 5", "skills": ["Steel 304"]}
        r = api_client.post(f"{base_url}/api/vendors", json=payload)
        assert r.status_code == 200, r.text
        v = r.json()
        assert v["name"] == payload["name"]
        assert v["status"] == "active"
        assert "id" in v and "_id" not in v
        vendor_ctx["v"] = v

    def test_update_vendor_fields(self, api_client, base_url, vendor_ctx):
        vid = vendor_ctx["v"]["id"]
        r = api_client.patch(f"{base_url}/api/vendors/{vid}",
                             json={"workshop_area": "TEST Sector 9"})
        assert r.status_code == 200
        assert r.json()["workshop_area"] == "TEST Sector 9"

    def test_update_vendor_status_toggle(self, api_client, base_url, vendor_ctx):
        vid = vendor_ctx["v"]["id"]
        r = api_client.patch(f"{base_url}/api/vendors/{vid}", json={"status": "inactive"})
        assert r.status_code == 200
        assert r.json()["status"] == "inactive"

    def test_update_vendor_no_fields(self, api_client, base_url, vendor_ctx):
        vid = vendor_ctx["v"]["id"]
        r = api_client.patch(f"{base_url}/api/vendors/{vid}", json={})
        assert r.status_code == 400

    def test_update_vendor_404(self, api_client, base_url):
        r = api_client.patch(f"{base_url}/api/vendors/nope-xyz", json={"name": "x"})
        assert r.status_code == 404

    def test_delete_vendor_unassigns_orders(self, api_client, base_url, vendor_ctx):
        # First: create an order, assign to a new dedicated vendor, then delete vendor.
        catalog = api_client.get(f"{base_url}/api/catalog").json()
        payload = {
            "design_id": catalog[0]["id"], "design_name": catalog[0]["name"],
            "design_category": catalog[0]["category"], "material": "Steel 304",
            "height_ft": 5, "width_ft": 6, "qty": 1,
            "customer_name": "TEST_DelChain", "customer_phone": "+91 90000 22222",
            "customer_address": "TEST addr", "customer_area": "TEST area",
            "payment_method": "cash", "token_amount": 1000, "total_amount": 8000,
        }
        order = api_client.post(f"{base_url}/api/orders", json=payload).json()
        v_new = api_client.post(f"{base_url}/api/vendors", json={
            "name": "TEST_Ephemeral", "phone": "+91 90000 33333"}).json()
        # assign
        a = api_client.patch(f"{base_url}/api/orders/{order['id']}/assign",
                             json={"vendor_id": v_new["id"]})
        assert a.status_code == 200
        assert a.json()["vendor_id"] == v_new["id"]
        # delete vendor
        d = api_client.delete(f"{base_url}/api/vendors/{v_new['id']}")
        assert d.status_code == 200
        assert d.json() == {"ok": True}
        # order should be unassigned
        o = api_client.get(f"{base_url}/api/orders/{order['id']}").json()
        assert o["vendor_id"] in (None, "")
        assert o["vendor_name"] in (None, "")

        # cleanup: delete first TEST vendor too
        api_client.delete(f"{base_url}/api/vendors/{vendor_ctx['v']['id']}")

    def test_delete_vendor_404(self, api_client, base_url):
        r = api_client.delete(f"{base_url}/api/vendors/nope-xyz")
        assert r.status_code == 404


# --- Catalog CRUD ---
@pytest.fixture(scope="module")
def catalog_ctx():
    return {}


class TestCatalogCrud:
    def test_create_catalog(self, api_client, base_url, catalog_ctx):
        payload = {"design_no": "TEST99", "name": "TEST_Design",
                   "category": "Gates", "material": "Steel 304",
                   "rate_value": 200, "icon": "grid-outline"}
        r = api_client.post(f"{base_url}/api/catalog", json=payload)
        assert r.status_code == 200, r.text
        it = r.json()
        assert it["rate"] == "₹ 200 / sq.ft"
        assert it["rate_value"] == 200
        catalog_ctx["it"] = it

    def test_patch_catalog_rate_refresh(self, api_client, base_url, catalog_ctx):
        iid = catalog_ctx["it"]["id"]
        r = api_client.patch(f"{base_url}/api/catalog/{iid}", json={"rate_value": 275})
        assert r.status_code == 200
        j = r.json()
        assert j["rate_value"] == 275
        assert j["rate"] == "₹ 275 / sq.ft"

    def test_patch_catalog_no_fields(self, api_client, base_url, catalog_ctx):
        iid = catalog_ctx["it"]["id"]
        r = api_client.patch(f"{base_url}/api/catalog/{iid}", json={})
        assert r.status_code == 400

    def test_patch_catalog_404(self, api_client, base_url):
        r = api_client.patch(f"{base_url}/api/catalog/nope-xyz", json={"name": "x"})
        assert r.status_code == 404

    def test_delete_catalog(self, api_client, base_url, catalog_ctx):
        iid = catalog_ctx["it"]["id"]
        r = api_client.delete(f"{base_url}/api/catalog/{iid}")
        assert r.status_code == 200
        assert r.json() == {"ok": True}
        # Verify gone
        listing = api_client.get(f"{base_url}/api/catalog").json()
        assert iid not in [i["id"] for i in listing]

    def test_delete_catalog_404(self, api_client, base_url):
        r = api_client.delete(f"{base_url}/api/catalog/nope-xyz")
        assert r.status_code == 404


# --- Orders assign / status ---
@pytest.fixture(scope="module")
def order_ctx():
    return {}


class TestOrderAssignStatus:
    def test_setup_order(self, api_client, base_url, order_ctx):
        catalog = api_client.get(f"{base_url}/api/catalog").json()
        payload = {
            "design_id": catalog[0]["id"], "design_name": catalog[0]["name"],
            "design_category": catalog[0]["category"], "material": "Steel 304",
            "height_ft": 5, "width_ft": 5, "qty": 1,
            "customer_name": "TEST_AssignFlow", "customer_phone": "+91 90000 44444",
            "customer_address": "TEST addr", "customer_area": "TEST area",
            "payment_method": "cash", "token_amount": 1000, "total_amount": 12000,
        }
        r = api_client.post(f"{base_url}/api/orders", json=payload)
        assert r.status_code == 200
        order_ctx["o"] = r.json()

    def test_assign_unknown_vendor_404(self, api_client, base_url, order_ctx):
        oid = order_ctx["o"]["id"]
        r = api_client.patch(f"{base_url}/api/orders/{oid}/assign",
                             json={"vendor_id": "nope-xyz"})
        assert r.status_code == 404

    def test_assign_unknown_order_404(self, api_client, base_url):
        vs = api_client.get(f"{base_url}/api/vendors").json()
        r = api_client.patch(f"{base_url}/api/orders/nope-xyz/assign",
                             json={"vendor_id": vs[0]["id"]})
        assert r.status_code == 404

    def test_assign_sets_vendor_and_status(self, api_client, base_url, order_ctx):
        vs = api_client.get(f"{base_url}/api/vendors").json()
        # pick an active vendor
        vendor = next(v for v in vs if v["status"] == "active")
        oid = order_ctx["o"]["id"]
        r = api_client.patch(f"{base_url}/api/orders/{oid}/assign",
                             json={"vendor_id": vendor["id"]})
        assert r.status_code == 200
        j = r.json()
        assert j["vendor_id"] == vendor["id"]
        assert j["vendor_name"] == vendor["name"]
        assert j["status"] == "Assigned"

    def test_status_change_arbitrary(self, api_client, base_url, order_ctx):
        oid = order_ctx["o"]["id"]
        for s in ["In Progress", "Job Done", "Out for Delivery", "Booked"]:
            r = api_client.patch(f"{base_url}/api/orders/{oid}/status",
                                 json={"status": s})
            assert r.status_code == 200, f"failed on {s}: {r.text}"
            assert r.json()["status"] == s

    def test_status_unknown_order_404(self, api_client, base_url):
        r = api_client.patch(f"{base_url}/api/orders/nope-xyz/status",
                             json={"status": "In Progress"})
        assert r.status_code == 404


# --- Customers aggregation ---
class TestCustomers:
    def test_list_customers_aggregated(self, api_client, base_url):
        r = api_client.get(f"{base_url}/api/customers")
        assert r.status_code == 200
        cs = r.json()
        assert isinstance(cs, list) and len(cs) >= 1
        required = {"name", "phone", "area", "orders", "total_value", "last_order_at"}
        for c in cs:
            assert required.issubset(c.keys())
            assert "_id" not in c
        # sorted newest first
        ts = [c["last_order_at"] or "" for c in cs]
        assert ts == sorted(ts, reverse=True)
        # aggregated: total orders across customers should match /api/orders count
        total_orders = sum(c["orders"] for c in cs)
        all_orders = api_client.get(f"{base_url}/api/orders").json()
        assert total_orders == len(all_orders)
