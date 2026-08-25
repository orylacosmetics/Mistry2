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

app = FastAPI(title="ForgeOS Fabrication API")
api_router = APIRouter(prefix="/api")


# ----- Models -----
OrderStatus = Literal["Booked", "Assigned", "In Progress", "Job Done", "Out for Delivery"]


class CatalogItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    design_no: str
    name: str
    category: str
    material: str
    rate: str
    rate_value: int  # numeric per sq.ft for total computation
    icon: str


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
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class StatusUpdate(BaseModel):
    status: OrderStatus


# ----- Seed catalog -----
SEED_CATALOG = [
    {"design_no": "01", "name": "Linear Bloom", "category": "Gates", "material": "Steel 304", "rate": "₹ 185 / sq.ft", "rate_value": 185, "icon": "grid-outline"},
    {"design_no": "02", "name": "Arc House", "category": "Railings", "material": "GI Sheet", "rate": "₹ 145 / sq.ft", "rate_value": 145, "icon": "triangle-outline"},
    {"design_no": "03", "name": "Folded Light", "category": "Partitions", "material": "Black Iron", "rate": "₹ 110 / sq.ft", "rate_value": 110, "icon": "layers-outline"},
    {"design_no": "04", "name": "Cedar Lines", "category": "Balcony", "material": "Steel 202", "rate": "₹ 160 / sq.ft", "rate_value": 160, "icon": "remove-outline"},
    {"design_no": "05", "name": "Meadow Grid", "category": "Gates", "material": "Steel 304", "rate": "₹ 195 / sq.ft", "rate_value": 195, "icon": "apps-outline"},
    {"design_no": "06", "name": "Weft & Warp", "category": "Partitions", "material": "GI Sheet", "rate": "₹ 130 / sq.ft", "rate_value": 130, "icon": "reorder-four-outline"},
]


async def ensure_seed():
    existing = await db.catalog.count_documents({})
    if existing == 0:
        seeded = [CatalogItem(**item).dict() for item in SEED_CATALOG]
        await db.catalog.insert_many(seeded)
        logger.info(f"Seeded {len(seeded)} catalog items")


async def next_order_number() -> str:
    year = datetime.now(timezone.utc).year
    count = await db.orders.count_documents({})
    return f"DSN-{year}-{(count + 42):04d}"


# ----- Routes -----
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
    # Vendor sees orders assigned to workshop (all non-Booked jobs + Assigned/In Progress)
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


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def startup_event():
    await ensure_seed()
    # Seed a sample assigned job for vendor if empty
    if await db.orders.count_documents({}) == 0:
        sample_number = await next_order_number()
        sample = Order(
            order_number=sample_number,
            design_id="seed-linear-bloom",
            design_name="Linear Bloom",
            design_category="Gates",
            material="Steel 304 Grade",
            height_ft=6,
            width_ft=8,
            qty=2,
            customer_name="Ramesh Kumar",
            customer_phone="+91 98765 43210",
            customer_address="Plot 12, Nehru Nagar, Jaipur",
            customer_area="Nehru Nagar, Jaipur",
            payment_method="cash",
            token_amount=8000,
            total_amount=26702,
            status="In Progress",
        )
        d = sample.dict()
        d["created_at"] = d["created_at"].isoformat()
        await db.orders.insert_one(d)

        second_number = await next_order_number()
        sample2 = Order(
            order_number=second_number,
            design_id="seed-arc-house",
            design_name="Arc House",
            design_category="Railings",
            material="GI Sheet",
            height_ft=4,
            width_ft=7,
            qty=1,
            customer_name="Suman Sharma",
            customer_phone="+91 98111 22233",
            customer_address="Mansarovar, Jaipur",
            customer_area="Mansarovar, Jaipur",
            payment_method="online",
            token_amount=3500,
            total_amount=10150,
            status="Assigned",
        )
        d2 = sample2.dict()
        d2["created_at"] = d2["created_at"].isoformat()
        await db.orders.insert_one(d2)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
