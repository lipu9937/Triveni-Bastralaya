# Triveni Bastralaya – Clothing E-Commerce Platform

Full-stack store: **React + Vite** frontend, **Node/Express** API, **MongoDB**. Customer storefront and an `/admin` panel share one backend.

## What's included
- **Customer:** register/login (JWT + bcrypt), home, product search/filter/sort, product page with size/color variants and per-variant stock, cart, address checkout, **Cash on Delivery**, **Razorpay** online payment (server-side amount + signature verification), order history, order cancellation (stock restored once).
- **Admin (`/admin`):** real DB-backed dashboard (revenue, orders, low stock), add/hide/delete products, set stock, order status updates, customer activate/deactivate.
- **Security:** server-calculated prices/totals, atomic stock deduction (no overselling), role-based admin API, helmet, CORS allow-list, rate-limited auth.
- **Not included yet** (from the full spec): Cloudinary uploads (images use URLs), wishlist, coupons, banners, reviews, reports/CSV export, refunds API, webhooks, email, Google Maps, automated tests. The structure is ready to add these.

## Quick start (one terminal)
```bash
npm run setup     # once: installs root, backend and frontend dependencies
npm run dev       # backend (5000) + frontend (5173) together -> open http://localhost:5173
```
Single-server mode (frontend built and served by Express, everything on one port):
```bash
npm start         # builds the frontend, then open http://localhost:5000
```
Optional: `cp backend/.env.example backend/.env` to customise settings (works without it).

The sections below describe running backend and frontend separately.

## 1. Prerequisites
(MongoDB is optional: if none is running locally, the backend automatically starts a built-in database stored in `backend/.data`. The first start downloads MongoDB once, about 100 MB, so it needs internet.)

- [Node.js 18+](https://nodejs.org) (check with `node -v`)
- MongoDB: either **local** ([install](https://www.mongodb.com/docs/manual/installation/)) or a free **MongoDB Atlas** cluster ([atlas](https://www.mongodb.com/atlas)).

## 2. Backend setup
```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
```
Edit `backend/.env`:
- `MONGO_URI` – local: `mongodb://127.0.0.1:27017/fashionhub`, or your Atlas connection string.
- `JWT_SECRET` – any long random string.
- `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` – optional (see section 5). Without them, only COD is available.

Start the API:
```bash
npm run dev      # API on http://localhost:5000
```
On startup the server automatically creates the **admin account** (from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`, default below) and, if the database is empty, default categories and 8 demo products. No separate seed command is needed. To use your own admin login, edit `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` before the first start (an existing admin's password is never overwritten).

## 3. Frontend setup (new terminal)
```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
```
Vite proxies `/api` to `localhost:5000`, so no frontend `.env` is needed locally.

## 4. Demo logins
| Role | Email | Password |
|---|---|---|
| Admin | admin@fashionhub.com | Admin@123 |

Customers register themselves at `/register`. Open http://localhost:5173, register, add an item to cart and place a COD order. Log in as admin → **Admin** link → change that order's status; the customer sees it under **My Orders**.

## 5. Razorpay (test mode)
1. Create a [Razorpay](https://razorpay.com) account → Dashboard → switch to **Test Mode** → Settings → API Keys.
2. Put the Key ID and Key Secret in `backend/.env`, restart the backend.
3. At checkout choose *Pay online*; use Razorpay's test card/UPI details from their docs.
Secrets stay on the backend; the public Key ID is sent to the browser by the API.

## 6. Production
```bash
cd frontend && npm run build           # outputs frontend/dist
cd backend && NODE_ENV=production npm start
```
- Set `CLIENT_URL` in `backend/.env` to your frontend's URL (CORS).
- Host frontend on Vercel/Netlify with `VITE_API_URL=https://your-api.example.com/api`; host backend on Render/Railway.
- Use live Razorpay keys only after account approval. Never commit `.env`.

## 7. Troubleshooting
- *Slow first start with "Local MongoDB not found"* – normal; the built-in database is downloading once.
- *"ECONNREFUSED 127.0.0.1:27017"* / *"MongoDB connection failed"* – MongoDB isn't running (start the MongoDB service, or use a free MongoDB Atlas connection string), or `MONGO_URI` is wrong (Atlas: allow your IP in Network Access).
- *"Missing JWT_SECRET or MONGO_URI"* – you didn't create `backend/.env`.
- *Frontend shows API errors* – backend must be running on port 5000.
- *"Payment method unavailable"* – Razorpay keys are not set; use COD.

## Structure
```
backend/  server.js (API routes) · models.js · bootstrap.js · .env.example
frontend/ src/App.jsx (all pages) · src/styles.css · vite.config.js
```
