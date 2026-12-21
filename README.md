# GST Task Management System

A task management app for a company workspace. A company is registered using its GSTIN, the admin invites people, and tasks move down the reporting line: Admin → Manager → Team Lead → Employee.

## Links

- Frontend: https://hrm-three-rosy.vercel.app
- Backend: https://gst-bsaed-hrm-system.onrender.com
- Repository: https://github.com/Kartikey-Gupta826/GST_Bsaed_HRM_System

## Demo

-Test accounts (password for all: Password123)
-Admin: admin@demo.test
-Manager: manager@demo.test
-Team Lead: lead@demo.test
-Employee: employee@demo.test

## Features

- Company signup with a live GST portal lookup (you type the CAPTCHA yourself)
- Login, password change and password reset (see [known issues](./KNOWN_ISSUES.md))
- Employee invite links, roles, departments, reporting managers, deactivation
- Tasks with priority, due date, status, reassignment, search, filters and sorting
- One level of subtasks, with an approval step
- Comments, evidence links and an activity history
- In-app notifications and dashboards

## Stack

React 18 with Vite, Node.js with Express, MongoDB with Mongoose, JWT and bcrypt for login, Zod for validation, and Playwright for the GST lookup.

I used MongoDB because the records are simple documents (users, tasks, comments), the reporting chain can be stored as a list of ancestor IDs on each user, and each record carries a company ID that keeps companies separate.

## Run it locally

You need Node.js 18 or newer and MongoDB.

```bash
cd server
npm install
npm run gst:install-browser
cp .env.example .env      # then fill it in
npm run seed:demo         # optional demo accounts
npm run dev               # http://localhost:5000
```

In a second terminal:

```bash
cd client
npm install
cp .env.example .env
npm run dev               # http://localhost:5173
```

Never commit a real `.env` file.

## Deployment

**Backend (Render):** root directory `server`, language Docker. Set the variables from `server/.env.example`, with `SHOW_DEV_LINKS=false` and `CLIENT_URL` set to the frontend address.

**Frontend (Vercel):** root directory `client`. Set `VITE_API_URL` to the backend address ending in `/api`, and `VITE_GST_REQUIRED=true`.

On Render's free plan the backend sleeps when idle, so the first request can be slow.

## Demo video

[Watch on Loom](https://www.loom.com/share/937bb87b80d044fdba74707e909d6104)

## More

- [Architecture, data model and permissions](./ARCHITECTURE.md)
- [GST lookup](./server/GST_PLAYWRIGHT_README.md)
- [Test report](./TEST_REPORT.md)
- [Known issues](./KNOWN_ISSUES.md)
- [Demo accounts](./DEMO_ACCOUNTS.md)