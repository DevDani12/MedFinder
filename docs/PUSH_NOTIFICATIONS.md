# MedFinder — Push Notification System

Production-ready push notifications (FCM) + in-app notification history for **customers**, **pharmacies** and **admins**.

> **Note:** This repository has no Flutter project — the mobile layer is a **Capacitor** hybrid app (`frontend/android`). The backend is Flutter/FCM-agnostic: any client (Flutter, Capacitor, Web) only needs to call `POST /api/notifications/register-token` with its FCM token.

---

## 1. Files created

| File | Purpose |
| --- | --- |
| `backend/src/services/fcm.js` | Firebase Admin lazy init; graceful no-op when credentials missing |
| `backend/src/services/pushService.js` | FCM send + history recording; never throws (order flow can't break) |
| `backend/src/controllers/notificationController.js` | Token + history APIs |
| `backend/src/routes/notificationRoutes.js` | `/api/notifications/*` routes |
| `backend/prisma/migration-notifications.sql` | `device_tokens` + `notifications` DDL (reference) |
| `frontend/src/pages/Notifications.jsx` | 🔔 Notifications screen (icons, unread badge, relative time, tap→route) |
| `frontend/src/components/NotificationBell.jsx` | Header bell with unread count badge (polls every 60 s) |
| `docs/PUSH_NOTIFICATIONS.md` | This document |

## 2. Files modified

- `backend/prisma/schema.prisma` — added `device_tokens` + `notifications` models and `users`/`pharmacies` relations
- `backend/src/app.js` — mounted `/api/notifications`
- `backend/src/services/notification.js` — existing notify functions now also persist history + send FCM
- `backend/src/controllers/reservationController.js` — low-stock check (`LOW_STOCK_THRESHOLD`, default 5) on create/complete
- `backend/src/controllers/authController.js` — admin login now returns `id`; customer registration notifies admins
- `backend/src/controllers/pharmacyController.js` — registration notifies admins
- `backend/package.json` — added `firebase-admin`
- `backend/.env.example` — `FIREBASE_*` placeholders, `LOW_STOCK_THRESHOLD`
- `frontend/src/App.jsx` — `/notifications` route (+`AnyUserRoute`)
- `frontend/src/pages/NewHome.jsx`, `Admin.jsx`, `PharmacyDashboard.jsx` — bell in header
- `frontend/src/i18n/{en,am,om,ti}.json` — `notifications` keys

## 3. Database migrations

Applied via `prisma db push` (schema is the source of truth; raw SQL in `migration-notifications.sql`).

```bash
cd backend
npx prisma db push    # syncs tables, regenerates client
```

Tables:
- `device_tokens` — `user_id`/`pharmacy_id` nullable FK (customers/admins live in `users`, pharmacies in `pharmacies`), `role`, unique `token`, `is_active`, `device_type`
- `notifications` — `user_id`/`pharmacy_id`, `role`, `title`, `body`, `type`, `data` (JSONB), `is_read`, `created_at`

## 4. Backend APIs (all authenticated with `Authorization: Bearer <token>`)

| Method | Path | Description |
| --- | --- | --- |
| POST | `/api/notifications/register-token` | Register FCM token `{ token, deviceType }` |
| DELETE | `/api/notifications/remove-token` | Deactivate own token `{ token }` |
| GET | `/api/notifications?limit=50&unread=true` | History (own role) + `unreadCount` |
| GET | `/api/notifications/unread` | `{ count }` |
| PATCH | `/api/notifications/:id/read` | Mark one read |
| PATCH | `/api/notifications/read-all` | Mark all read |

## 5. Notification events wired

| Event | Customer | Pharmacy | Admin |
| --- | --- | --- | --- |
| Order created | `ORDER_CREATED` | `NEW_ORDER` | `ORDER_REVIEW` |
| Order confirmed / preparing / ready / completed / cancelled / expired | `ORDER_*` | `ORDER_*` (confirm/complete/cancel) | — |
| Payment submitted / processing / approved / rejected / failed / cancelled | `PAYMENT_*` | `PAYMENT_*` | `PAYMENT_REVIEW` (pending/processing) |
| Low / out of stock | — | `LOW_STOCK` | — |
| Pharmacy registered | — | — | `PHARMACY_REGISTERED` |
| Customer registered | — | — | `CUSTOMER_REGISTERED` |

Invalid/expired FCM tokens are auto-deactivated (`is_active = false`). Cross-account token registration is rejected (403).

## 6. Firebase configuration steps

1. Firebase Console → Create project → **Add app** (Android: package `com.medfinder.app`; Web: app nickname).
2. Project settings → **Cloud Messaging** → Android: upload `google-services.json` to `frontend/android/app/`.
3. Project settings → **Service accounts** → Generate new private key (JSON).
4. Copy values into `backend/.env`:

```env
FIREBASE_PROJECT_ID="medfinder-xxxxx"
FIREBASE_CLIENT_EMAIL="firebase-adminsdk-xxxx@medfinder-xxxxx.iam.gserviceaccount.com"
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
LOW_STOCK_THRESHOLD=5
```

5. Client app (Flutter or Capacitor) — install `firebase_core`, `firebase_messaging`, `flutter_local_notifications` (Flutter) or `@capacitor/push-notifications` (Capacitor); request permission, obtain token, send to backend:

```js
// Web / Capacitor example
const token = await firebaseMessaging.getToken({ vapidKey: "YOUR_WEB_PUSH_VAPID_KEY" });
await api.post("/notifications/register-token", { token, deviceType: "android" });
// onTokenRefresh → re-register; on logout → DELETE /notifications/remove-token
```

6. Notification tap routing (client): read `data.type` / `data.orderId` / `data.reservationCode` and navigate — `ORDER_*`/`PAYMENT_*` → order details, `LOW_STOCK` → inventory, `PHARMACY_REGISTERED`/`PAYMENT_REVIEW` → admin panel, `MEDICINE_*` → medicine details.

## 7. Environment variables

`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (backend `.env`, never committed — placeholders in `.env.example`), `LOW_STOCK_THRESHOLD` (optional, default 5). Without credentials the server logs a warning and runs with in-app history + socket notifications only.

## 8. Commands

```bash
cd backend && npm install firebase-admin && npx prisma db push && npm run dev
cd frontend && npm run dev
```

## 9. Testing (verified)

End-to-end smoke test performed against the running stack:

1. Register + login customer → `register-token` (201)
2. Create reservation (`PAY_AT_PHARMACY`) → customer got `ORDER_CREATED`, pharmacy got `NEW_ORDER`, admin got `ORDER_REVIEW`
3. Pharmacy `confirm` → customer got `ORDER_CONFIRMED`
4. Reservation at stock-1 pharmacy → pharmacy got `LOW_STOCK`
5. `GET /notifications`, `/unread`, `PATCH /:id/read`, `PATCH /read-all` all OK
6. Security: unauthenticated → 401; admin reusing a customer's token → 403; malformed token → 400; FCM send failures never fail the order (fire-and-forget with try/catch)

## 10. Example payloads

```json
// POST /api/notifications/register-token
{ "token": "fcm_DEVICE_TOKEN", "deviceType": "android" }

// Notification record
{
  "type": "ORDER_CONFIRMED",
  "title": "💊 Order Approved",
  "body": "Your order MED-2026-XXXXXX has been approved by the pharmacy.",
  "data": { "type": "ORDER_CONFIRMED", "orderId": "33", "reservationCode": "MED-2026-XXXXXX" }
}
```