# Electronics Repair Shop

Customers, devices and repairs. A full-stack web app built by **Aariz Rafi**.

## Features
- Sign up / log in with hashed passwords (scrypt) and token sessions
- 3 linked data modules with create, read, update, delete and search
- Server-side validation (required fields, numbers, dates, emails, dropdown values, links between records)
- Dashboard with counts, totals and charts
- SQLite database with foreign keys, created automatically with demo data
- Responsive UI

## Tech stack
- **Backend:** Node.js (built-in `http`, `node:sqlite`, `crypto`) — no npm packages
- **Database:** SQLite
- **Frontend:** HTML, CSS, vanilla JavaScript

## Run it
Needs Node.js 22.5 or newer.

```bash
npm start
```

Open http://localhost:3000 and log in with the demo account `demo@example.com` / `demo1234`, or create your own.

## Data model
- **Customers**: `name` (required), `phone` (required)
- **Devices**: `customer` (required) → Customer, `brand` (required), `model`, `type` [Phone/Laptop/TV/Tablet]
- **Repairs**: `device` (required) → Device, `issue` (required), `cost`, `status` [Received/Repairing/Ready/Collected]

## API
All routes except auth need the header `Authorization: Bearer <token>`.

| Method | Route | What it does |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Log in, returns token |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Current user |
| GET | `/api/stats` | Dashboard numbers |
| GET | `/api/customers?q=` | List / search customers |
| GET | `/api/customers/:id` | Get one |
| POST | `/api/customers` | Create |
| PUT | `/api/customers/:id` | Update |
| DELETE | `/api/customers/:id` | Delete |
| GET | `/api/devices?q=` | List / search devices |
| GET | `/api/devices/:id` | Get one |
| POST | `/api/devices` | Create |
| PUT | `/api/devices/:id` | Update |
| DELETE | `/api/devices/:id` | Delete |
| GET | `/api/repairs?q=` | List / search repairs |
| GET | `/api/repairs/:id` | Get one |
| POST | `/api/repairs` | Create |
| PUT | `/api/repairs/:id` | Update |
| DELETE | `/api/repairs/:id` | Delete |

## Author
**Aariz Rafi** — © 2026 Aariz Rafi. All rights reserved. See `LICENSE`.
