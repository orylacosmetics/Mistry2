# ForgeOS Fabrication Order Platform — PRD

## Overview
Mobile-first Mistry (retailer) + Vendor (workshop) fabrication order platform. Modern, light-weight, warm stone/forest-green palette.

## Roles & Primary Flows
1. **Mistry** — Browses catalog, customizes design (material, size, qty), places order for a customer.
2. **Vendor** — Sees job queue (Assigned / In Progress / Job Done), opens work order, updates status to next stage.

## Frontend (Expo + React Native)
- Single-file `/app/frontend/app/index.tsx` implementing:
  - Role selection screen
  - Mistry: Home (catalog + search + chip filters), Customize (material/size/qty with live total incl. 18% GST), Checkout (customer details + payment method), Orders (active order + timeline + past orders)
  - Vendor: Job queue, Job Detail with status advance
  - Global `Toast` (DOM-observable, testID `global-toast`) replaces native Alert for verifiable state changes.

## Backend (FastAPI + MongoDB, Motor)
Base URL: `${EXPO_PUBLIC_BACKEND_URL}/api`
- `GET /api/catalog` — list seeded catalog items
- `POST /api/orders` — create order (auto number `DSN-YYYY-XXXX`, status "Booked")
- `GET /api/orders` — list orders (newest first)
- `GET /api/orders/{id}` — single order
- `GET /api/jobs` — vendor view (Assigned / In Progress / Job Done)
- `GET /api/jobs/{id}` — single job
- `PATCH /api/jobs/{id}/status` — update job status

Startup seeds 6 catalog items and 2 sample jobs (DSN-2026-0042 In Progress, DSN-2026-0043 Assigned).

## Data Model (MongoDB)
- `catalog`: {id, design_no, name, category, material, rate, rate_value, icon}
- `orders`: {id, order_number, design_id, design_name, design_category, material, height_ft, width_ft, qty, customer_name/phone/address/area, payment_method, token_amount, total_amount, status, created_at}

## Testing
- Backend: 11/11 pytest passing (`/app/backend/tests/test_forgeos_api.py`)
- Frontend: E2E via testing agent — role select, catalog fetch, booking flow, vendor status advance, toast observability all pass.

## Deferred (Future)
- Admin console, auth (JWT/OAuth), dispute resolution, tax treatment (TDS/GST), reference-image uploads (Object Storage), payouts.
