# Demo accounts

Run this in the `server` folder, with `MONGO_URI` pointing to the database you want to fill:

```bash
npm run seed:demo
```

| Role      | Email            | Reports to |
| --------- | ---------------- | ---------- |
| Admin     | admin@demo.test  |            |
| Manager   | manager@demo.test | Admin      |
| Team Lead | lead@demo.test   | Manager    |
| Employee  | employee@demo.test | Team Lead  |

The password for all four is `Password123`.

Running the script again resets these accounts and their passwords. The demo company uses a sample GSTIN and is not marked as verified. To see a real verification, sign up a new company with your own GSTIN.

These addresses cannot receive email. Do not put real data in these accounts.
