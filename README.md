# ZAVO — SHOP BEYOND ORDINARY.

Full-stack luxury e-commerce platform built with **React, TypeScript, Tailwind CSS, Node.js/Express, Firebase (Auth, Firestore, Storage)**, and **Razorpay** (plus Cash on Delivery).

## Project Structure

- `frontend/` — React + Vite + TypeScript + Tailwind CSS storefront and protected Admin Console
- `backend/` — Node.js + Express + TypeScript API server with Firebase Admin SDK, Zod validation, rate limiting, and Razorpay verification
- `firebase/` — `firestore.rules`, `storage.rules`, `firestore.indexes.json`, `firebase.json`

## Quick Start

1. Configure `backend/.env` from `backend/.env.example` and `frontend/.env` from `frontend/.env.example`.
2. Deploy or connect Firebase (`firebase/firestore.rules`, `firebase/storage.rules`, `firebase/firestore.indexes.json`).
3. Install dependencies and run:
   ```bash
   cd backend && npm install && npm run dev
   cd frontend && npm install && npm run dev
   ```
4. Seed initial sample catalog (optional):
   ```bash
   cd backend && npm run seed:catalog
   ```
5. Promote first admin user (after registering their Firebase Auth account):
   ```bash
   cd backend && npm run setup:admin -- --email admin@zavo.in --secret YOUR_ADMIN_SETUP_SECRET
   ```
