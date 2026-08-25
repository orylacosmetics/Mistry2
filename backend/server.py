from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

ADMIN_PIN = os.environ.get("ADMIN_PIN", "5840")

app = FastAPI(title="ForgeOS Fabrication API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


# ----- Models -----
OrderStatus = Literal["Booked", "Assigned", "In Progress", "Job Done", "Out for Delivery"]


class CatalogItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    design_no: str
    name: str
    category: str
    material: str
    rate: str
    rate_value: int
    icon: str


class CatalogCreate(BaseModel):
    design_no: str
    name: str
    category: str
    material: str
    rate_value: int
    icon: str = "grid-outline"


class CatalogUpdate(BaseModel):
    design_no: Optional[str] = None
    name: Optional[str] = None
    category: Optional[str] = None
    material: Optional[str] = None
    rate_value: Optional[int] = None
    icon: Optional[str] = None


class Vendor(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    phone: str
    workshop_area: str = ""
    skills: List[str] = []
    status: Literal["active", "inactive"] = "active"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class VendorCreate(BaseModel):
    name: str
    phone: str
    workshop_area: str = ""
    skills: List[str] = []


class VendorUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    workshop_area: Optional[str] = None
    skills: Optional[List[str]] = None
    status: Optional[Literal["active", "inactive"]] = None


class OrderCreate(BaseModel):
    design_id: str
    design_name: str
    design_category: str
    material: str
    height_ft: int
    width_ft: int
    qty: int
    customer_name: str
    customer_phone: str
    customer_address: str
    customer_area: Optional[str] = ""
    payment_method: Literal["cash", "online"] = "cash"
    token_amount: int
    total_amount: int


class Order(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    order_number: str
    design_id: str
    design_name: str
    design_category: str
    material: str
    height_ft: int
    width_ft: int
    qty: int
    customer_name: str
    customer_phone: str
    customer_address: str
    customer_area: str = ""
    payment_method: str = "cash"
    token_amount: int = 0
    total_amount: int = 0
    status: OrderStatus = "Booked"
    vendor_id: Optional[str] = None
    vendor_name: Optional[str] = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class StatusUpdate(BaseModel):
    status: OrderStatus


class AssignRequest(BaseModel):
    vendor_id: str


class PinVerify(BaseModel):
    pin: str


class Customer(BaseModel):
    name: str
    phone: str
    area: str = ""
    orders: int = 0
    total_value: int = 0
    last_order_at: Optional[str] = None


# ----- Seed catalog -----
SEED_CATALOG = [
    {"design_no": "01", "name": "Linear Bloom", "category": "Gates", "material": "Steel 304", "rate": "₹ 185 / sq.ft", "rate_value": 185, "icon": "grid-outline"},
    {"design_no": "02", "name": "Arc House", "category": "Railings", "material": "GI Sheet", "rate": "₹ 145 / sq.ft", "rate_value": 145, "icon": "triangle-outline"},
    {"design_no": "03", "name": "Folded Light", "category": "Partitions", "material": "Black Iron", "rate": "₹ 110 / sq.ft", "rate_value": 110, "icon": "layers-outline"},
    {"design_no": "04", "name": "Cedar Lines", "category": "Balcony", "material": "Steel 202", "rate": "₹ 160 / sq.ft", "rate_value": 160, "icon": "remove-outline"},
    {"design_no": "05", "name": "Meadow Grid", "category": "Gates", "material": "Steel 304", "rate": "₹ 195 / sq.ft", "rate_value": 195, "icon": "apps-outline"},
    {"design_no": "06", "name": "Weft & Warp", "category": "Partitions", "material": "GI Sheet", "rate": "₹ 130 / sq.ft", "rate_value": 130, "icon": "reorder-four-outline"},
]

SEED_VENDORS = [
    {"name": "Mahesh Ironworks", "phone": "+91 98290 11122", "workshop_area": "Sitapura Industrial", "skills": ["Steel 304", "GI Sheet"]},
    {"name": "Ravi Fabricators", "phone": "+91 99503 44556", "workshop_area": "Vishwakarma Industrial", "skills": ["Black Iron", "Steel 202"]},
    {"name": "Sunrise Metal Works", "phone": "+91 98213 88112", "workshop_area": "Malviya Nagar", "skills": ["Steel 304", "Black Iron"]},
]


def _rate_str(rate_value: int) -> str:
    return f"₹ {rate_value} / sq.ft"


async def ensure_seed():
    if await db.catalog.count_documents({}) == 0:
        await db.catalog.insert_many([CatalogItem(**i).dict() for i in SEED_CATALOG])
        logger.info("Seeded catalog")

    if await db.vendors.count_documents({}) == 0:
        docs = []
        for v in SEED_VENDORS:
            vendor = Vendor(**v)
            d = vendor.dict()
            d["created_at"] = d["created_at"].isoformat()
            docs.append(d)
        await db.vendors.insert_many(docs)
        logger.info("Seeded vendors")


async def next_order_number() -> str:
    year = datetime.now(timezone.utc).year
    count = await db.orders.count_documents({})
    return f"DSN-{year}-{(count + 42):04d}"


# ----- Public routes -----
@api_router.get("/")
async def root():
    return {"message": "ForgeOS Fabrication API"}


@api_router.get("/catalog", response_model=List[CatalogItem])
async def get_catalog():
    items = await db.catalog.find({}, {"_id": 0}).to_list(1000)
    return [CatalogItem(**item) for item in items]


@api_router.post("/orders", response_model=Order)
async def create_order(payload: OrderCreate):
    order_number = await next_order_number()
    order = Order(order_number=order_number, **payload.dict())
    doc = order.dict()
    doc["created_at"] = doc["created_at"].isoformat()
    await db.orders.insert_one(doc)
    return order


@api_router.get("/orders", response_model=List[Order])
async def list_orders():
    docs = await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [Order(**d) for d in docs]


@api_router.get("/orders/{order_id}", response_model=Order)
async def get_order(order_id: str):
    doc = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found")
    return Order(**doc)


@api_router.get("/jobs", response_model=List[Order])
async def list_jobs():
    docs = await db.orders.find(
        {"status": {"$in": ["Assigned", "In Progress", "Job Done"]}},
        {"_id": 0},
    ).sort("created_at", -1).to_list(1000)
    return [Order(**d) for d in docs]


@api_router.get("/jobs/{order_id}", response_model=Order)
async def get_job(order_id: str):
    doc = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Job not found")
    return Order(**doc)


@api_router.patch("/jobs/{order_id}/status", response_model=Order)
async def update_job_status(order_id: str, body: StatusUpdate):
    result = await db.orders.find_one_and_update(
        {"id": order_id},
        {"$set": {"status": body.status}},
        return_document=True,
        projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Job not found")
    return Order(**result)


# ----- Admin routes -----
@api_router.post("/admin/verify")
async def admin_verify(body: PinVerify):
    if body.pin.strip() == ADMIN_PIN:
        return {"ok": True}
    raise HTTPException(status_code=401, detail="Invalid PIN")


@api_router.get("/admin/stats")
async def admin_stats():
    all_orders = await db.orders.find({}, {"_id": 0}).to_list(2000)
    active_statuses = ["Assigned", "In Progress"]
    total_revenue = sum(o.get("total_amount", 0) for o in all_orders)
    active_jobs = sum(1 for o in all_orders if o.get("status") in active_statuses)
    completed = sum(1 for o in all_orders if o.get("status") in ["Job Done", "Out for Delivery"])
    unassigned = sum(1 for o in all_orders if not o.get("vendor_id") and o.get("status") == "Booked")
    vendors_count = await db.vendors.count_documents({})
    catalog_count = await db.catalog.count_documents({})
    unique_customers = len({(o.get("customer_phone") or o.get("customer_name")) for o in all_orders if o.get("customer_name")})

    # Status breakdown
    breakdown = {"Booked": 0, "Assigned": 0, "In Progress": 0, "Job Done": 0, "Out for Delivery": 0}
    for o in all_orders:
        s = o.get("status")
        if s in breakdown:
            breakdown[s] += 1

    return {
        "total_orders": len(all_orders),
        "active_jobs": active_jobs,
        "completed": completed,
        "unassigned": unassigned,
        "total_revenue": total_revenue,
        "vendors_count": vendors_count,
        "catalog_count": catalog_count,
        "unique_customers": unique_customers,
        "breakdown": breakdown,
    }


# --- Vendors CRUD ---
@api_router.get("/vendors", response_model=List[Vendor])
async def list_vendors():
    docs = await db.vendors.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [Vendor(**d) for d in docs]


@api_router.post("/vendors", response_model=Vendor)
async def create_vendor(payload: VendorCreate):
    vendor = Vendor(**payload.dict())
    d = vendor.dict()
    d["created_at"] = d["created_at"].isoformat()
    await db.vendors.insert_one(d)
    return vendor


@api_router.patch("/vendors/{vendor_id}", response_model=Vendor)
async def update_vendor(vendor_id: str, payload: VendorUpdate):
    update = {k: v for k, v in payload.dict().items() if v is not None}
    if not update:
        raise HTTPException(status_code=400, detail="No fields provided")
    result = await db.vendors.find_one_and_update(
        {"id": vendor_id},
        {"$set": update},
        return_document=True,
        projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Vendor not found")
    return Vendor(**result)


@api_router.delete("/vendors/{vendor_id}")
async def delete_vendor(vendor_id: str):
    res = await db.vendors.delete_one({"id": vendor_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Vendor not found")
    # Also clear vendor from any assigned orders
    await db.orders.update_many({"vendor_id": vendor_id}, {"$set": {"vendor_id": None, "vendor_name": ""}})
    return {"ok": True}


# --- Catalog CRUD (admin) ---
@api_router.post("/catalog", response_model=CatalogItem)
async def create_catalog(payload: CatalogCreate):
    item = CatalogItem(**payload.dict(), rate=_rate_str(payload.rate_value))
    await db.catalog.insert_one(item.dict())
    return item


@api_router.patch("/catalog/{item_id}", response_model=CatalogItem)
async def update_catalog(item_id: str, payload: CatalogUpdate):
    update = {k: v for k, v in payload.dict().items() if v is not None}
    if "rate_value" in update:
        update["rate"] = _rate_str(update["rate_value"])
    if not update:
        raise HTTPException(status_code=400, detail="No fields provided")
    result = await db.catalog.find_one_and_update(
        {"id": item_id},
        {"$set": update},
        return_document=True,
        projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Catalog item not found")
    return CatalogItem(**result)


@api_router.delete("/catalog/{item_id}")
async def delete_catalog(item_id: str):
    res = await db.catalog.delete_one({"id": item_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Catalog item not found")
    return {"ok": True}


# --- Assign order to vendor + admin status change ---
@api_router.patch("/orders/{order_id}/assign", response_model=Order)
async def assign_order(order_id: str, body: AssignRequest):
    vendor = await db.vendors.find_one({"id": body.vendor_id}, {"_id": 0})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    result = await db.orders.find_one_and_update(
        {"id": order_id},
        {"$set": {
            "vendor_id": vendor["id"],
            "vendor_name": vendor["name"],
            "status": "Assigned",
        }},
        return_document=True,
        projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Order not found")
    return Order(**result)


@api_router.patch("/orders/{order_id}/status", response_model=Order)
async def update_order_status(order_id: str, body: StatusUpdate):
    result = await db.orders.find_one_and_update(
        {"id": order_id},
        {"$set": {"status": body.status}},
        return_document=True,
        projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Order not found")
    return Order(**result)


# --- Customers (aggregated from orders) ---
@api_router.get("/customers", response_model=List[Customer])
async def list_customers():
    docs = await db.orders.find({}, {"_id": 0}).to_list(2000)
    by_phone = {}
    for d in docs:
        key = d.get("customer_phone") or d.get("customer_name") or "unknown"
        c = by_phone.setdefault(key, {
            "name": d.get("customer_name", ""),
            "phone": d.get("customer_phone", ""),
            "area": d.get("customer_area", ""),
            "orders": 0,
            "total_value": 0,
            "last_order_at": None,
        })
        c["orders"] += 1
        c["total_value"] += int(d.get("total_amount", 0) or 0)
        created = d.get("created_at")
        if isinstance(created, datetime):
            created = created.isoformat()
        if created and (not c["last_order_at"] or created > c["last_order_at"]):
            c["last_order_at"] = created
    return [Customer(**c) for c in sorted(by_phone.values(), key=lambda x: x["last_order_at"] or "", reverse=True)]


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup_event():
    await ensure_seed()
    if await db.orders.count_documents({}) == 0:
        n1 = await next_order_number()
        s1 = Order(
            order_number=n1,
            design_id="seed-linear-bloom",
            design_name="Linear Bloom",
            design_category="Gates",
            material="Steel 304 Grade",
            height_ft=6, width_ft=8, qty=2,
            customer_name="Ramesh Kumar", customer_phone="+91 98765 43210",
            customer_address="Plot 12, Nehru Nagar, Jaipur", customer_area="Nehru Nagar, Jaipur",
            payment_method="cash", token_amount=8000, total_amount=26702,
            status="In Progress",
        )
        d = s1.dict(); d["created_at"] = d["created_at"].isoformat()
        await db.orders.insert_one(d)

        n2 = await next_order_number()
        s2 = Order(
            order_number=n2,
            design_id="seed-arc-house",
            design_name="Arc House",
            design_category="Railings",
            material="GI Sheet",
            height_ft=4, width_ft=7, qty=1,
            customer_name="Suman Sharma", customer_phone="+91 98111 22233",
            customer_address="Mansarovar, Jaipur", customer_area="Mansarovar, Jaipur",
            payment_method="online", token_amount=3500, total_amount=10150,
            status="Assigned",
        )
        d2 = s2.dict(); d2["created_at"] = d2["created_at"].isoformat()
        await db.orders.insert_one(d2)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
