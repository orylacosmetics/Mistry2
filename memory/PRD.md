# ForgeOS Fabrication Manager — Product Requirements

## Problem statement
Build a modern, lightweight mobile app from `Designer-latest.md` for a fabrication order platform. The first milestone is screens and navigation; backend work follows later.

## Architecture
- Expo SDK 54 / React Native mobile frontend.
- Expo Router entry with a single screen-first prototype flow.
- Future FastAPI + MongoDB backend planned for catalog, accounts, orders, assignments, payments, and vendor payouts.

## User personas
- **Mistry:** books fabrication orders for customers, previews pricing, collects token payment, and tracks delivery.
- **Vendor:** receives price-free fabrication jobs, updates workshop status, and submits completion proof.
- **Admin:** future web control center for approvals, catalog, assignments, financial control, payouts, and reporting.

## Core requirements (static)
- Role-based entry for Mistry and Vendor.
- Mistry catalog browsing, search, category navigation, design configuration, size/quantity, customer details, token payment choice, receipt/order tracking.
- Vendor availability, assigned job queue, price-free job detail, status progression, completion-proof control.
- Vendor must never see sale price, token, balance, or payment information.
- Modern light visual system based on warm stone surfaces and forest green accents.

## Implemented — 2026-08-25
- Built role selection and workspace switching.
- Built Mistry catalog, search field, category pills, design cards, customization, checkout, order timeline, and receipt summary.
- Built Vendor workshop queue, availability panel, job detail, strict price isolation, and status advancement.
- Added responsive mobile spacing, safe-area layouts, vector icons, bottom navigation, loading-ready screen structure, and TypeScript/ESLint-clean code.

## Prioritized backlog
- **P0:** Connect authentication/onboarding and approval states; persist users and language preference; connect catalog and order APIs; implement real image upload; integrate Razorpay/cash reconciliation.
- **P1:** Add Admin web panel, vendor assignment, completion photo review, cancellation/refund rules, payouts, GST/delivery settings, and real Hindi/English translations.
- **P2:** Job card PDF/share export, analytics, quality ratings, bulk image export, dispute resolution, and platform commission model.

## Next tasks
1. Define auth and account approval API contracts.
2. Add MongoDB models and FastAPI endpoints from the supplied data model.
3. Replace local prototype data with API-backed loading, empty, retry, and error states.
4. Add real camera/gallery permissions and base64 image handling for custom references and completion proof.

## Prototype notes
The backend, payment processing, upload persistence, language persistence, and server sync are intentionally deferred for this screen-first milestone. Current displayed catalog, order, and job data are local prototype data.