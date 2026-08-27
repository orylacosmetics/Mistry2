import os
import io
import logging
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Literal, Optional

import requests
from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from fastapi.concurrency import run_in_threadpool
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

ADMIN_PIN = os.environ.get("ADMIN_PIN", "5840")
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "forgeos"

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


# ------------------- Object storage helpers -------------------
storage_key: Optional[str] = None


def init_storage() -> Optional[str]:
    global storage_key
    if storage_key:
        return storage_key
    if not EMERGENT_KEY:
        logger.warning("EMERGENT_LLM_KEY missing — object storage disabled")
        return None
    try:
        resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
        resp.raise_for_status()
        storage_key = resp.json()["storage_key"]
        return storage_key
    except Exception as e:
        logger.exception(f"Storage init failed: {e}")
        return None


def _put_bytes(path: str, data: bytes, content_type: str) -> dict:
    global storage_key
    key = init_storage()
    if not key:
        raise HTTPException(status_code=503, detail="Object storage unavailable")
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data,
        timeout=120,
    )
    if resp.status_code == 503:
        storage_key = None
        key = init_storage()
        if not key:
            raise HTTPException(status_code=503, detail="Object storage unavailable")
        resp = requests.put(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key, "Content-Type": content_type},
            data=data,
            timeout=120,
        )
    if resp.status_code == 402:
        raise HTTPException(status_code=402, detail="Storage credits exhausted")
    resp.raise_for_status()
    return resp.json()


def _get_bytes(path: str) -> tuple[bytes, str]:
    key = init_storage()
    if not key:
        raise HTTPException(status_code=503, detail="Object storage unavailable")
    resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    if resp.status_code >= 400:
        raise HTTPException(status_code=404, detail="Image not found")
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


# ------------------- Models -------------------
OrderStatus = Literal["Booked", "Assigned", "In Progress", "Job Done", "Out for Delivery"]
Status = Literal["active", "inactive"]


class Category(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    slug: str
    image_path: Optional[str] = None
    status: Status = "active"
    display_order: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class CategoryCreate(BaseModel):
    name: str
    slug: Optional[str] = None
    image_path: Optional[str] = None
    display_order: Optional[int] = 0


class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    image_path: Optional[str] = None
    status: Optional[Status] = None
    display_order: Optional[int] = None


class Subcategory(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    category_id: str
    name: str
    image_path: Optional[str] = None
    status: Status = "active"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class SubcategoryCreate(BaseModel):
    category_id: str
    name: str
    image_path: Optional[str] = None


class SubcategoryUpdate(BaseModel):
    name: Optional[str] = None
    image_path: Optional[str] = None
    status: Optional[Status] = None
    category_id: Optional[str] = None


class CatalogItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    design_no: str
    name: str
    category: str  # legacy display string, kept for backward compat
    material: str
    rate: str
    rate_value: int
    icon: str = "grid-outline"
    category_id: Optional[str] = None
    subcategory_id: Optional[str] = None
    image_path: Optional[str] = None


class CatalogCreate(BaseModel):
    design_no: str
    name: str
    category: str = ""
    material: str
    rate_value: int
    icon: str = "grid-outline"
    category_id: Optional[str] = None
    subcategory_id: Optional[str] = None
    image_path: Optional[str] = None


class CatalogUpdate(BaseModel):
    design_no: Optional[str] = None
    name: Optional[str] = None
    category: Optional[str] = None
    material: Optional[str] = None
    rate_value: Optional[int] = None
    icon: Optional[str] = None
    category_id: Optional[str] = None
    subcategory_id: Optional[str] = None
    image_path: Optional[str] = None


class Mistry(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    phone: str
    address: str = ""
    avatar_path: Optional[str] = None
    status: Status = "active"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class MistryCreate(BaseModel):
    name: str
    phone: str
    address: str = ""
    avatar_path: Optional[str] = None


class MistryUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    avatar_path: Optional[str] = None
    status: Optional[Status] = None


class Vendor(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    phone: str
    workshop_area: str = ""
    address: str = ""
    skills: List[str] = []
    avatar_path: Optional[str] = None
    status: Status = "active"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class VendorCreate(BaseModel):
    name: str
    phone: str
    workshop_area: str = ""
    address: str = ""
    skills: List[str] = []
    avatar_path: Optional[str] = None


class VendorUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    workshop_area: Optional[str] = None
    address: Optional[str] = None
    skills: Optional[List[str]] = None
    avatar_path: Optional[str] = None
    status: Optional[Status] = None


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
    mistry_id: Optional[str] = None
    mistry_name: Optional[str] = ""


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
    mistry_id: Optional[str] = None
    mistry_name: Optional[str] = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class StatusUpdate(BaseModel):
    status: OrderStatus


class AssignRequest(BaseModel):
    vendor_id: str


class PinVerify(BaseModel):
    pin: str


class OrderImage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    order_id: str
    path: str
    source: Literal["admin", "mistry", "vendor"]
    uploader_id: Optional[str] = None
    uploader_name: str = ""
    uploaded_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class Customer(BaseModel):
    name: str
    phone: str
    area: str = ""
    orders: int = 0
    total_value: int = 0
    last_order_at: Optional[str] = None


# ------------------- Seed data -------------------
SEED_CATEGORIES = [
    {"name": "Gates", "slug": "gates", "display_order": 1},
    {"name": "Railings", "slug": "railings", "display_order": 2},
    {"name": "Partitions", "slug": "partitions", "display_order": 3},
    {"name": "Balcony", "slug": "balcony", "display_order": 4},
    {"name": "Window", "slug": "window", "display_order": 5},
]

SEED_SUBCATEGORIES_BY_CAT = {
    "Gates": ["Main Gate", "Side Gate", "Sliding Gate"],
    "Railings": ["Staircase", "Balcony Railing"],
    "Partitions": ["Room Partition", "Office Partition"],
    "Balcony": ["Grill", "Panel"],
    "Window": ["Grill Window", "Frame"],
}

SEED_CATALOG = [
    {"design_no": "01", "name": "Linear Bloom", "category": "Gates", "material": "Steel 304", "rate_value": 185, "icon": "grid-outline"},
    {"design_no": "02", "name": "Arc House", "category": "Railings", "material": "GI Sheet", "rate_value": 145, "icon": "triangle-outline"},
    {"design_no": "03", "name": "Folded Light", "category": "Partitions", "material": "Black Iron", "rate_value": 110, "icon": "layers-outline"},
    {"design_no": "04", "name": "Cedar Lines", "category": "Balcony", "material": "Steel 202", "rate_value": 160, "icon": "remove-outline"},
    {"design_no": "05", "name": "Meadow Grid", "category": "Gates", "material": "Steel 304", "rate_value": 195, "icon": "apps-outline"},
    {"design_no": "06", "name": "Weft & Warp", "category": "Partitions", "material": "GI Sheet", "rate_value": 130, "icon": "reorder-four-outline"},
]

SEED_VENDORS = [
    {"name": "Mahesh Ironworks", "phone": "+91 98290 11122", "workshop_area": "Sitapura Industrial", "address": "Sitapura Industrial Area, Jaipur", "skills": ["Steel 304", "GI Sheet"]},
    {"name": "Ravi Fabricators", "phone": "+91 99503 44556", "workshop_area": "Vishwakarma Industrial", "address": "Vishwakarma Industrial Area, Jaipur", "skills": ["Black Iron", "Steel 202"]},
    {"name": "Sunrise Metal Works", "phone": "+91 98213 88112", "workshop_area": "Malviya Nagar", "address": "Malviya Nagar, Jaipur", "skills": ["Steel 304", "Black Iron"]},
]

SEED_MISTRIES = [
    {"name": "Arjun Sharma", "phone": "+91 98110 22334", "address": "Nehru Nagar, Jaipur"},
    {"name": "Rajesh Kumar", "phone": "+91 98220 33445", "address": "Kolkata, West Bengal"},
]


def _rate_str(rate_value: int) -> str:
    return f"₹ {rate_value} / sq.ft"


def _slugify(text: str) -> str:
    return "".join(c.lower() if c.isalnum() else "-" for c in text).strip("-")


async def ensure_seed():
    # Categories
    if await db.categories.count_documents({}) == 0:
        docs = []
        for i, c in enumerate(SEED_CATEGORIES):
            cat = Category(name=c["name"], slug=c["slug"], display_order=c["display_order"])
            d = cat.dict()
            d["created_at"] = d["created_at"].isoformat()
            docs.append(d)
        await db.categories.insert_many(docs)
        logger.info("Seeded categories")

    # Fetch category ids by name for subcategory + catalog linking
    cats_by_name = {c["name"]: c for c in await db.categories.find({}, {"_id": 0}).to_list(100)}

    if await db.subcategories.count_documents({}) == 0:
        docs = []
        for cat_name, subs in SEED_SUBCATEGORIES_BY_CAT.items():
            parent = cats_by_name.get(cat_name)
            if not parent:
                continue
            for s in subs:
                sub = Subcategory(category_id=parent["id"], name=s)
                d = sub.dict()
                d["created_at"] = d["created_at"].isoformat()
                docs.append(d)
        if docs:
            await db.subcategories.insert_many(docs)
        logger.info("Seeded subcategories")

    if await db.catalog.count_documents({}) == 0:
        docs = []
        for item in SEED_CATALOG:
            cat = cats_by_name.get(item["category"])
            c_item = CatalogItem(
                design_no=item["design_no"], name=item["name"], category=item["category"],
                material=item["material"], rate=_rate_str(item["rate_value"]),
                rate_value=item["rate_value"], icon=item["icon"],
                category_id=cat["id"] if cat else None,
            )
            docs.append(c_item.dict())
        await db.catalog.insert_many(docs)
        logger.info("Seeded catalog")

    # backfill category_id on existing catalog rows missing it
    async for doc in db.catalog.find({"category_id": {"$in": [None, ""]}}, {"_id": 0}):
        cat = cats_by_name.get(doc.get("category", ""))
        if cat:
            await db.catalog.update_one({"id": doc["id"]}, {"$set": {"category_id": cat["id"]}})

    if await db.vendors.count_documents({}) == 0:
        docs = []
        for v in SEED_VENDORS:
            vendor = Vendor(**v)
            d = vendor.dict()
            d["created_at"] = d["created_at"].isoformat()
            docs.append(d)
        await db.vendors.insert_many(docs)
        logger.info("Seeded vendors")

    if await db.mistries.count_documents({}) == 0:
        docs = []
        for m in SEED_MISTRIES:
            mistry = Mistry(**m)
            d = mistry.dict()
            d["created_at"] = d["created_at"].isoformat()
            docs.append(d)
        await db.mistries.insert_many(docs)
        logger.info("Seeded mistries")


async def next_order_number() -> str:
    year = datetime.now(timezone.utc).year
    count = await db.orders.count_documents({})
    return f"DSN-{year}-{(count + 42):04d}"


app = FastAPI(title="ForgeOS Fabrication API")
api_router = APIRouter(prefix="/api")


# ------------------- Public / Mistry -------------------
@api_router.get("/")
async def root():
    return {"message": "ForgeOS Fabrication API"}


@api_router.get("/catalog", response_model=List[CatalogItem])
async def get_catalog():
    items = await db.catalog.find({}, {"_id": 0}).to_list(1000)
    return [CatalogItem(**item) for item in items]


@api_router.get("/categories", response_model=List[Category])
async def list_categories():
    docs = await db.categories.find({}, {"_id": 0}).sort("display_order", 1).to_list(200)
    return [Category(**d) for d in docs]


@api_router.get("/subcategories", response_model=List[Subcategory])
async def list_subcategories(category_id: Optional[str] = None):
    q = {"category_id": category_id} if category_id else {}
    docs = await db.subcategories.find(q, {"_id": 0}).to_list(500)
    return [Subcategory(**d) for d in docs]


@api_router.get("/mistries", response_model=List[Mistry])
async def list_mistries():
    docs = await db.mistries.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return [Mistry(**d) for d in docs]


@api_router.get("/mistries/{mistry_id}", response_model=Mistry)
async def get_mistry(mistry_id: str):
    d = await db.mistries.find_one({"id": mistry_id}, {"_id": 0})
    if not d:
        raise HTTPException(status_code=404, detail="Mistry not found")
    return Mistry(**d)


@api_router.get("/vendors/{vendor_id}", response_model=Vendor)
async def get_vendor(vendor_id: str):
    d = await db.vendors.find_one({"id": vendor_id}, {"_id": 0})
    if not d:
        raise HTTPException(status_code=404, detail="Vendor not found")
    return Vendor(**d)


@api_router.post("/orders", response_model=Order)
async def create_order(payload: OrderCreate):
    order_number = await next_order_number()
    order = Order(order_number=order_number, **payload.dict())
    doc = order.dict()
    doc["created_at"] = doc["created_at"].isoformat()
    await db.orders.insert_one(doc)
    return order


@api_router.get("/orders", response_model=List[Order])
async def list_orders(mistry_id: Optional[str] = None):
    q = {"mistry_id": mistry_id} if mistry_id else {}
    docs = await db.orders.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [Order(**d) for d in docs]


@api_router.get("/orders/{order_id}", response_model=Order)
async def get_order(order_id: str):
    doc = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Order not found")
    return Order(**doc)


@api_router.get("/jobs", response_model=List[Order])
async def list_jobs(vendor_id: Optional[str] = None):
    q: dict = {"status": {"$in": ["Assigned", "In Progress", "Job Done"]}}
    if vendor_id:
        q["vendor_id"] = vendor_id
    docs = await db.orders.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)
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
        {"id": order_id}, {"$set": {"status": body.status}},
        return_document=True, projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Job not found")
    return Order(**result)


# ------------------- Object storage: upload + serve -------------------
ALLOWED_TYPES = {"image/jpeg", "image/jpg", "image/png"}
MAX_BYTES = 5 * 1024 * 1024  # 5 MB


@api_router.post("/upload")
async def upload_file(file: UploadFile = File(...), scope: str = Form("misc")):
    ctype = (file.content_type or "").lower()
    if ctype not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="Only JPG or PNG images allowed")
    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="Image exceeds 5 MB")
    ext = "png" if "png" in ctype else "jpg"
    scope_slug = _slugify(scope or "misc") or "misc"
    path = f"{APP_NAME}/uploads/{scope_slug}/{uuid.uuid4()}.{ext}"
    await run_in_threadpool(_put_bytes, path, data, ctype)
    return {"path": path, "size": len(data), "content_type": ctype}


@api_router.get("/files/{full_path:path}")
async def get_file(full_path: str):
    data, ctype = await run_in_threadpool(_get_bytes, full_path)
    return Response(content=data, media_type=ctype, headers={"Cache-Control": "public, max-age=86400"})


# ------------------- Admin -------------------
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
    mistries_count = await db.mistries.count_documents({})
    categories_count = await db.categories.count_documents({})
    unique_customers = len({(o.get("customer_phone") or o.get("customer_name")) for o in all_orders if o.get("customer_name")})
    breakdown = {"Booked": 0, "Assigned": 0, "In Progress": 0, "Job Done": 0, "Out for Delivery": 0}
    for o in all_orders:
        s = o.get("status")
        if s in breakdown:
            breakdown[s] += 1
    return {
        "total_orders": len(all_orders), "active_jobs": active_jobs, "completed": completed,
        "unassigned": unassigned, "total_revenue": total_revenue, "vendors_count": vendors_count,
        "catalog_count": catalog_count, "unique_customers": unique_customers,
        "mistries_count": mistries_count, "categories_count": categories_count,
        "breakdown": breakdown,
    }


# --- Categories CRUD ---
@api_router.post("/categories", response_model=Category)
async def create_category(payload: CategoryCreate):
    slug = payload.slug or _slugify(payload.name)
    existing = await db.categories.find_one({"$or": [{"name": payload.name}, {"slug": slug}]}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Category name or slug already exists")
    cat = Category(name=payload.name, slug=slug, image_path=payload.image_path, display_order=payload.display_order or 0)
    d = cat.dict()
    d["created_at"] = d["created_at"].isoformat()
    await db.categories.insert_one(d)
    return cat


@api_router.patch("/categories/{cat_id}", response_model=Category)
async def update_category(cat_id: str, payload: CategoryUpdate):
    update = {k: v for k, v in payload.dict().items() if v is not None}
    if "name" in update and not update.get("slug"):
        update["slug"] = _slugify(update["name"])
    if not update:
        raise HTTPException(status_code=400, detail="No fields provided")
    if "name" in update or "slug" in update:
        q = {"$or": []}
        if "name" in update:
            q["$or"].append({"name": update["name"]})
        if "slug" in update:
            q["$or"].append({"slug": update["slug"]})
        q["id"] = {"$ne": cat_id}
        clash = await db.categories.find_one(q, {"_id": 0})
        if clash:
            raise HTTPException(status_code=400, detail="Category name or slug already used")
    result = await db.categories.find_one_and_update(
        {"id": cat_id}, {"$set": update}, return_document=True, projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Category not found")
    return Category(**result)


@api_router.delete("/categories/{cat_id}")
async def delete_category(cat_id: str):
    subs = await db.subcategories.count_documents({"category_id": cat_id})
    if subs > 0:
        raise HTTPException(status_code=400, detail="Delete or reassign subcategories first")
    res = await db.categories.delete_one({"id": cat_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    # clear links on catalog rows
    await db.catalog.update_many({"category_id": cat_id}, {"$set": {"category_id": None}})
    return {"ok": True}


# --- Subcategories CRUD ---
@api_router.post("/subcategories", response_model=Subcategory)
async def create_subcategory(payload: SubcategoryCreate):
    parent = await db.categories.find_one({"id": payload.category_id}, {"_id": 0})
    if not parent:
        raise HTTPException(status_code=400, detail="Parent category not found")
    clash = await db.subcategories.find_one(
        {"category_id": payload.category_id, "name": payload.name}, {"_id": 0}
    )
    if clash:
        raise HTTPException(status_code=400, detail="Subcategory name already exists in category")
    sub = Subcategory(category_id=payload.category_id, name=payload.name, image_path=payload.image_path)
    d = sub.dict()
    d["created_at"] = d["created_at"].isoformat()
    await db.subcategories.insert_one(d)
    return sub


@api_router.patch("/subcategories/{sub_id}", response_model=Subcategory)
async def update_subcategory(sub_id: str, payload: SubcategoryUpdate):
    update = {k: v for k, v in payload.dict().items() if v is not None}
    if not update:
        raise HTTPException(status_code=400, detail="No fields provided")
    result = await db.subcategories.find_one_and_update(
        {"id": sub_id}, {"$set": update}, return_document=True, projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Subcategory not found")
    return Subcategory(**result)


@api_router.delete("/subcategories/{sub_id}")
async def delete_subcategory(sub_id: str):
    res = await db.subcategories.delete_one({"id": sub_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Subcategory not found")
    await db.catalog.update_many({"subcategory_id": sub_id}, {"$set": {"subcategory_id": None}})
    return {"ok": True}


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
        {"id": vendor_id}, {"$set": update}, return_document=True, projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Vendor not found")
    return Vendor(**result)


@api_router.delete("/vendors/{vendor_id}")
async def delete_vendor(vendor_id: str):
    res = await db.vendors.delete_one({"id": vendor_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Vendor not found")
    await db.orders.update_many({"vendor_id": vendor_id}, {"$set": {"vendor_id": None, "vendor_name": ""}})
    return {"ok": True}


# --- Mistries CRUD ---
@api_router.post("/mistries", response_model=Mistry)
async def create_mistry(payload: MistryCreate):
    mistry = Mistry(**payload.dict())
    d = mistry.dict()
    d["created_at"] = d["created_at"].isoformat()
    await db.mistries.insert_one(d)
    return mistry


@api_router.patch("/mistries/{mid}", response_model=Mistry)
async def update_mistry(mid: str, payload: MistryUpdate):
    update = {k: v for k, v in payload.dict().items() if v is not None}
    if not update:
        raise HTTPException(status_code=400, detail="No fields provided")
    result = await db.mistries.find_one_and_update(
        {"id": mid}, {"$set": update}, return_document=True, projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Mistry not found")
    return Mistry(**result)


@api_router.delete("/mistries/{mid}")
async def delete_mistry(mid: str):
    res = await db.mistries.delete_one({"id": mid})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Mistry not found")
    return {"ok": True}


# --- Catalog CRUD ---
@api_router.post("/catalog", response_model=CatalogItem)
async def create_catalog(payload: CatalogCreate):
    item = CatalogItem(**payload.dict(), rate=_rate_str(payload.rate_value))
    # backfill category display from category_id
    if payload.category_id and not payload.category:
        cat = await db.categories.find_one({"id": payload.category_id}, {"_id": 0})
        if cat:
            item.category = cat["name"]
    await db.catalog.insert_one(item.dict())
    return item


@api_router.patch("/catalog/{item_id}", response_model=CatalogItem)
async def update_catalog(item_id: str, payload: CatalogUpdate):
    update = {k: v for k, v in payload.dict().items() if v is not None}
    if "rate_value" in update:
        update["rate"] = _rate_str(update["rate_value"])
    if "category_id" in update and update["category_id"]:
        cat = await db.categories.find_one({"id": update["category_id"]}, {"_id": 0})
        if cat:
            update["category"] = cat["name"]
    if not update:
        raise HTTPException(status_code=400, detail="No fields provided")
    result = await db.catalog.find_one_and_update(
        {"id": item_id}, {"$set": update}, return_document=True, projection={"_id": 0},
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


# --- Order actions ---
@api_router.patch("/orders/{order_id}/assign", response_model=Order)
async def assign_order(order_id: str, body: AssignRequest):
    vendor = await db.vendors.find_one({"id": body.vendor_id}, {"_id": 0})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    result = await db.orders.find_one_and_update(
        {"id": order_id},
        {"$set": {"vendor_id": vendor["id"], "vendor_name": vendor["name"], "status": "Assigned"}},
        return_document=True, projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Order not found")
    return Order(**result)


@api_router.patch("/orders/{order_id}/status", response_model=Order)
async def update_order_status(order_id: str, body: StatusUpdate):
    result = await db.orders.find_one_and_update(
        {"id": order_id}, {"$set": {"status": body.status}},
        return_document=True, projection={"_id": 0},
    )
    if not result:
        raise HTTPException(status_code=404, detail="Order not found")
    return Order(**result)


# --- Order Images ---
@api_router.post("/orders/{order_id}/images", response_model=OrderImage)
async def add_order_image(
    order_id: str,
    path: str = Form(...),
    source: str = Form(...),
    uploader_id: str = Form(""),
    uploader_name: str = Form(""),
):
    if source not in ("admin", "mistry", "vendor"):
        raise HTTPException(status_code=400, detail="Invalid source")
    order = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    img = OrderImage(
        order_id=order_id, path=path, source=source,  # type: ignore[arg-type]
        uploader_id=uploader_id or None, uploader_name=uploader_name or "",
    )
    d = img.dict()
    d["uploaded_at"] = d["uploaded_at"].isoformat()
    await db.order_images.insert_one(d)
    return img


@api_router.get("/orders/{order_id}/images", response_model=List[OrderImage])
async def list_order_images(order_id: str):
    docs = await db.order_images.find({"order_id": order_id}, {"_id": 0}).sort("uploaded_at", 1).to_list(500)
    return [OrderImage(**d) for d in docs]


@api_router.delete("/orders/{order_id}/images/{img_id}")
async def delete_order_image(order_id: str, img_id: str):
    res = await db.order_images.delete_one({"id": img_id, "order_id": order_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Image not found")
    return {"ok": True}


# --- Customers ---
@api_router.get("/customers", response_model=List[Customer])
async def list_customers():
    docs = await db.orders.find({}, {"_id": 0}).to_list(2000)
    by_phone: dict[str, dict] = {}
    for d in docs:
        key = d.get("customer_phone") or d.get("customer_name") or "unknown"
        c = by_phone.setdefault(key, {
            "name": d.get("customer_name", ""), "phone": d.get("customer_phone", ""),
            "area": d.get("customer_area", ""), "orders": 0, "total_value": 0, "last_order_at": None,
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
    CORSMiddleware, allow_credentials=True,
    allow_origins=["*"], allow_methods=["*"], allow_headers=["*"],
)


@app.on_event("startup")
async def startup_event():
    init_storage()
    await ensure_seed()


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
