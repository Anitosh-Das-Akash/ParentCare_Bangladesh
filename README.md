# ParentCare Bangladesh

A MERN-style web platform for coordinating caregiver services for parents and family members in Bangladesh.

## Current core workflow

1. A customer registers and signs in.
2. Family members can create parent links; the parent accepts the invitation.
3. A caregiver registers, creates a professional profile and waits for Admin review.
4. Admin approves a caregiver and sets the official hourly, daily, weekly and monthly rates.
5. A customer browses approved caregivers and submits a booking request for themselves or an accepted linked parent.
6. The caregiver accepts the booking, starts service, checks in and checks out with a service report.
7. The customer or an authorized accepted family member confirms each visit.
8. The caregiver completes the booking after all visits are resolved; the customer confirms booking completion.
9. Invoices are calculated from confirmed service visits. The customer can pay through SSLCommerz.
10. SSLCommerz callbacks are verified server-to-server before the invoice is marked paid.

## Business rules

- Caregiver rates are Admin-controlled. Caregivers and customers cannot submit or change the trusted rate used for booking calculations.
- Hourly booking estimates use inclusive calendar days × hours per day × Admin hourly rate.
- Daily estimates use inclusive calendar days × Admin daily rate.
- Weekly estimates use Admin weekly rate ÷ 7 per calendar day.
- Monthly estimates use Admin monthly rate ÷ 30 per calendar day.
- Start and end dates are inclusive. Same-day bookings are valid.
- Holidays and Fridays are not excluded from booking dates.
- Final invoices are based on confirmed service visits, not client-submitted estimates.
- Incomplete or disputed visits must be resolved before they can be billed.
- Payments are collected after service through invoices; the project does not take full advance booking payments.
- The current ParentCare commission default is 0% and can be configured in the invoice business logic later.

## Repository structure

```text
ParentCare-Bangladesh/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middlewares/
│   │   ├── models/
│   │   ├── routes/
│   │   └── services/
│   ├── tests/
│   ├── server.js
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── components/
    │   ├── context/
    │   ├── pages/
    │   └── services/
    └── .env.example
```

## Requirements

- Node.js 22.12 or later (required by the current Vite toolchain)
- npm
- MongoDB Atlas or a local MongoDB replica set (transactions require replica-set support)
- SSLCommerz sandbox credentials for gateway testing

## Backend setup

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and configure:

- `MONGO_URI`
- `JWT_SECRET` (use a long random secret)
- `SSLCOMMERZ_STORE_ID`
- `SSLCOMMERZ_STORE_PASSWORD`
- `SSLCOMMERZ_IS_SANDBOX=true`
- `BACKEND_URL`
- `FRONTEND_URL`
- `CORS_ORIGIN`

Run the API:

```bash
npm run dev
```

Health check: `GET http://localhost:5000/`

### Create an Admin account

1. Register a normal account through the website.
2. Put that exact account email in `ADMIN_EMAIL` in `backend/.env`.
3. Run the one-time role promotion command:

```bash
npm run make:admin
```

4. Sign out and sign in again. Public registration does not permit users to choose the Admin role.

## Frontend setup

```bash
cd frontend
npm install
```

Copy `.env.example` to `.env` and set `VITE_API_BASE_URL` (default: `http://localhost:5000/api`).

Run the frontend:

```bash
npm run dev
```

## Tests and checks

Backend unit tests:

```bash
cd backend
npm test
```

Frontend lint and production build:

```bash
cd frontend
npm run lint
npm run build
```

## Main API areas

- `/api/auth` — registration, login, current user and logout
- `/api/parent-links` — family linking and consent
- `/api/parent-profile` — parent care profile
- `/api/trusted-contacts` — trusted contact invitations and phone verification
- `/api/caregivers` — caregiver profile and approved caregiver discovery
- `/api/admin` — caregiver review and Admin-managed rates
- `/api/caregiver-bookings` — booking lifecycle
- `/api/caregiver-visits` — check-in, check-out and visit confirmation
- `/api/invoices` — invoice creation and access
- `/api/payments` — payment attempts and SSLCommerz callbacks
- `/api/medicines` — medicine schedules and dose logs
- `/api/emergency` — emergency alert creation and status updates
- `/api/notifications` — in-app notification feed and read status

## Security notes

- Never commit `.env` files or production credentials.
- SSLCommerz success, fail, cancel and IPN callbacks are public endpoints by design; callback data is not trusted without server-side validation.
- The invoice is marked paid only after SSLCommerz transaction validation and database consistency checks.
- Use HTTPS for deployed frontend and backend origins.
- Admin role assignment is performed through the one-time server-side script, not public registration.

## Deployment note

Set `BACKEND_URL`, `FRONTEND_URL`, `CORS_ORIGIN` and `VITE_API_BASE_URL` to the actual deployed HTTPS origins. Configure SSLCommerz callback URLs to be publicly reachable. Use a MongoDB replica set because payment verification uses database transactions.

## Feature status

The existing core includes authentication, family linking, trusted contacts, caregiver profiles, Admin rates/review, booking and visit workflow, invoices and SSLCommerz integration. Medicine schedule management and dose logging are implemented. Emergency SOS alert recording and alert status management are implemented. Automatic medicine reminders, external SMS/voice-call escalation, trusted-contact self-service acknowledgement links, and production monitoring are not yet integrated or verified.

## Medicine Management

Authenticated medicine endpoints are mounted at `/api/medicines`:

- `POST /` — create a medicine for yourself or a care recipient connected through an accepted ParentLink.
- `GET /recipient/:careRecipientId` — list medicines for the care recipient. Assigned caregivers can view records for recipients in their bookings.
- `PATCH /:medicineId` — update prescription details; only the care recipient or an accepted family member can do this.
- `POST /:medicineId/logs` — record a scheduled dose as `taken` or `skipped`. A caregiver can record only while assigned to an in-progress booking for that recipient.
- `GET /:medicineId/logs` — view dose history.

Schedule times are interpreted in `Asia/Dhaka`. Caregivers cannot create or modify prescriptions. Automatic push/SMS reminders and automatic missed-dose generation are not included in this increment; they require a notification delivery provider and background scheduler.


## Emergency SOS

Authenticated emergency endpoints are mounted at `/api/emergency`:

- `POST /alerts` — create an emergency alert for yourself or an accepted linked parent. An assigned caregiver may also create an alert for a recipient in an active booking.
- `GET /alerts/my-alerts` — view alerts for yourself, accepted linked parents, or currently assigned care recipients.
- `PATCH /alerts/:alertId/status` — acknowledge, resolve, or cancel an alert subject to authorization.

The alert stores the first accepted, phone-verified and available trusted contact by priority. The system currently records the alert and creates in-app notifications for the care recipient and linked family members; it does not send SMS, place calls, contact emergency services, or provide live dispatch. In-app notifications are available at `/api/notifications`. Users must contact the trusted person or local emergency services directly during a real emergency.


## Verification status (19 December 2026)

The following checks were run against this working copy:

- Backend JavaScript syntax check: passed for all backend `.js` files.
- Booking-pricing unit tests: 9 passed, 0 failed (`node --test backend/tests/bookingPricing.test.js`). The pricing/date helpers are isolated from database dependencies so these unit tests can run without installing Mongoose.
- Frontend relative-import resolution: passed; no missing relative imports were found.
- Frontend JavaScript/JSX syntax parse: passed for all 28 `.js`/`.jsx` source files using the available TypeScript parser. This is a syntax check, not a Vite production build.
- Backend local destructured-import/export consistency: passed for all local imports checked. A missing export in `admin.controller.js` (which prevented the Admin routes from loading) was found and fixed.
- Frontend production build and ESLint: not run; `npm ci` did not complete within the available environment time limit, so frontend dependencies were unavailable.
- Full API/database integration tests, SSLCommerz sandbox payment, and browser end-to-end tests: not run. These require installed dependencies, a reachable MongoDB replica set, configured credentials, and a running browser environment.

Do not treat the project as production-deployed or payment-provider-certified until those remaining checks have passed.

## Pre-deployment checklist

1. Install dependencies separately in `backend/` and `frontend/` using `npm ci`.
2. Create production environment variables; never upload `.env` files or gateway credentials to Git.
3. Set a strong, unique `JWT_SECRET` and `NODE_ENV=production`.
4. Set `BACKEND_URL`, `FRONTEND_URL`, `CORS_ORIGIN` and `VITE_API_BASE_URL` to the actual HTTPS deployment origins. `CORS_ORIGIN` accepts a comma-separated allowlist.
5. Use MongoDB Atlas or another MongoDB replica set; payment verification uses a database transaction.
6. Keep SSLCommerz in sandbox mode until success, fail, cancel, duplicate callback, invalid amount, and invalid transaction scenarios are tested end-to-end.
7. Deploy backend and frontend, then verify authentication cookies across the deployed origins and confirm HTTPS / secure cookie settings.
8. Run the manual acceptance checklist below with separate customer, family-member, caregiver and Admin accounts.

## Manual acceptance checklist

- Register/login/logout and `/auth/me` session restoration.
- Create a family link, accept it from the parent account, and reject access before acceptance.
- Submit caregiver profile, Admin approval, and Admin-only rate updates; confirm caregiver/customer cannot change rates.
- Create same-day and multi-day bookings; test invalid dates, unauthorized recipients, and each booking status transition.
- Caregiver check-in/check-out; customer or accepted family member confirms visits; disputed/incomplete visits do not generate automatic full charges.
- Generate hourly/daily/weekly/monthly invoices and compare them with confirmed visit records.
- Complete SSLCommerz sandbox success/fail/cancel/IPN flows and confirm an invoice is paid only after server-side validation.
- Create/update medicine schedules and record taken/skipped doses using Dhaka time.
- Trigger SOS, verify alert visibility only to the recipient, accepted family and assigned caregiver, then acknowledge/resolve/cancel it.
- Verify notifications are private to their owner and read/unread actions work.

## Known limitations

- Emergency SOS currently records an alert and creates in-app notifications. It does not call or SMS trusted contacts, contact emergency services, or provide live dispatch. Users must contact the trusted person or local emergency services directly during a real emergency.
- Medicine reminders are not automatically delivered by push/SMS, and missed doses are not generated by a background scheduler.
- A trusted contact cannot yet acknowledge an alert through a secure external link or a separate trusted-contact login flow.
- Deployment, production monitoring, external SMS/voice integrations, and full browser-based QA remain future work.
