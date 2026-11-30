# Foundry — Campus Lost & Found Portal

Full-stack individual project for Sai University's Web Technology and Internet Programming course. Built with semantic HTML, responsive CSS, browser JavaScript, Node.js, Express, MongoDB, JWT authentication, and Postman.

## Features

- Responsive home page with recent lost/found reports and keyword search.
- Registration, login, logout, and protected API routes.
- Create, edit, and delete item listings with optional image uploads.
- Search by keyword, category, location, listing type, and date order.
- Students can submit claims; listing owners review and approve/reject them.
- Personal dashboard for listings and claims.
- Admin dashboard with counts and item-status management.
- Seed script adds 10 sample item records.

## Run locally

1. Install Node.js 20 or later and MongoDB Community Server, or create a MongoDB Atlas database.
2. Copy `.env.example` to `.env` and set `MONGODB_URI` and a private `JWT_SECRET`. Set a private admin email and password before starting.
3. Install packages with `npm install` (or `pnpm install`).
4. Start MongoDB if using a local database.
5. Run `npm run seed` to create the sample account and 10 sample listings.
6. Run `npm start`, then open `http://localhost:3000`.

The seed account is `sample.student@saiuniversity.edu.in` with password `StudentDemo123!`. It is for local demonstration only; change it before any public deployment. The admin account is created on first start when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set.

## API overview

All API routes are under `/api`. Protected requests use `Authorization: Bearer <token>`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Create student account |
| POST | `/auth/login` | Sign in |
| GET | `/auth/me` | Read current account |
| POST | `/auth/logout` | End client session |
| GET/POST | `/items` | Search listings / publish listing |
| PATCH/DELETE | `/items/:id` | Update or remove own listing |
| POST | `/items/:id/claims` | Submit an item claim |
| GET | `/claims/mine` | Read own claims |
| GET | `/dashboard` | Read own listings and claims |
| GET | `/admin/summary` | Admin statistics |
| GET | `/admin/claims` | Admin claim list |
| PATCH | `/admin/items/:id/status` | Admin item status update |

Import `postman/Campus-Lost-and-Found.postman_collection.json` into Postman. Set the collection variable `baseUrl` to `http://localhost:3000`. Run requests in order to populate tokens and IDs. The collection includes success and error assertions; capture screenshots of green test results for the submission evidence.

## Database and security notes

Passwords are hashed with bcrypt. API sessions use signed JWTs with expiry; protected routes check the current user and ownership before changes. Claims are unique per item and claimant. Query inputs are escaped before text search. Uploaded images are restricted to PNG/JPEG/WebP and 3 MB. Never commit `.env` or publish the sample credentials. For cloud deployment, use the host's persistent upload storage or a cloud image service if item photos must survive redeploys.

## Submission checklist

- [ ] Replace report placeholders with your name, student ID, course details, actual deployment details, and screenshots.
- [ ] Create your own GitHub repository and push the complete source.
- [ ] Deploy with a persistent MongoDB connection and set environment variables in the host dashboard.
- [ ] Run and capture the Postman collection results against the deployed app.
- [ ] Verify the live app, links, and Sai University report format before submitting in Google Classroom.
- [ ] Disclose AI assistance as your course instructions require, and be ready to explain and modify the code during the viva.

## Report topics from the supplied brief

Objectives, system design, implementation, database, screenshots, testing, deployment, results, conclusion, references, and AI-use disclosure where applicable. The supplied two-page brief names these topics but does not include a separate report template file.
