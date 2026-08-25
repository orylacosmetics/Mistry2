# ForgeOS Fabrication Order Platform — PRD

## Overview
Mobile Mistry/Vendor app + Web Admin console. Modern, light, warm stone / forest-green palette.

## Products
1. **Mobile app** (Expo, iOS/Android/Web) — Mistry (booking) + Vendor (job execution)
2. **Admin web console** (Expo Router web-only at `/admin`) — orders/vendors/catalog/customers management

## Primary Flows
- **Mistry**: Browse catalog → customize → checkout → track order timeline
- **Vendor**: Job queue → Job detail → advance status (Accept → In Progress → Job Done → Out for Delivery)
- **Admin**: PIN 5840 → Dashboard KPIs → Manage orders (assign vendor, change status) → CRUD vendors → CRUD catalog → view customers

## Frontend Structure (`/app/frontend`)
- `app/index.tsx` — mobile app (role selection, Mistry/Vendor flows, in-app Toast)
- `app/admin/_layout.tsx` — PIN gate + sidebar shell
- `app/admin/index.tsx` — Dashboard (KPIs + status breakdown bar)
- `app/admin/orders.tsx` — orders table with search, status chip filter, Assign vendor modal, Status change modal
- `app/admin/vendors.tsx` — vendors grid CRUD (add/edit/toggle status/delete)
- `app/admin/catalog.tsx` — catalog grid CRUD with icon picker
- `app/admin/customers.tsx` — aggregated customers table
- `src/admin/ui.tsx` — shared admin theme (colors, buttons, cards, modal, toast, API_BASE, PIN_KEY)

## Backend (`/app/backend/server.py`)
FastAPI + MongoDB (Motor). Base URL: `${EXPO_PUBLIC_BACKEND_URL}/api`

### Mobile endpoints
- `GET /api/catalog`
- `POST/GET /api/orders`, `GET /api/orders/{id}`
- `GET /api/jobs`, `GET /api/jobs/{id}`, `PATCH /api/jobs/{id}/status`

### Admin endpoints
- `POST /api/admin/verify` (body: `{pin}`) → `{ok:true}` or 401
- `GET /api/admin/stats` — KPIs + status breakdown
- `GET/POST/PATCH/DELETE /api/vendors`
- `POST/PATCH/DELETE /api/catalog` (GET is public)
- `PATCH /api/orders/{id}/assign` (body: `{vendor_id}`)
- `PATCH /api/orders/{id}/status` (body: `{status}`)
- `GET /api/customers` — aggregated per phone

## Data Model (MongoDB)
- `catalog`: {id, design_no, name, category, material, rate, rate_value, icon}
- `vendors`: {id, name, phone, workshop_area, skills[], status, created_at}
- `orders`: {id, order_number, design_*, material, height_ft, width_ft, qty, customer_*, payment_method, token_amount, total_amount, status, vendor_id?, vendor_name?, created_at}

## Auth
- Mobile: no auth (single-user preview)
- Admin: PIN gate (client-side; PIN read from `ADMIN_PIN` in backend `.env`, default `5840`). **Known limitation**: server-side admin endpoints are currently unauthenticated — production hardening should add a session token issued by `/admin/verify`.

## Testing
- Backend: 24/24 admin tests + 10/11 mobile tests (1 stale-seed test, not a code issue)
- Frontend: E2E via testing agent — PIN gate, KPI dashboard, orders assign/status, vendors CRUD, catalog CRUD, customers list all pass.

## Deferred (Future)
- Server-side admin session tokens
- Reference image uploads (Object Storage)
- Dispute resolution, payouts / TDS-GST
- Real Hindi/English localization
