# Frontend

React app built with Vite.

## Run it

```bash
cp .env.example .env
npm install
npm run dev        # http://localhost:5173
```

| Variable            | Meaning                                      |
| ------------------- | -------------------------------------------- |
| `VITE_API_URL`      | Backend address ending in `/api`             |
| `VITE_GST_REQUIRED` | Keep `true` so signup asks for GST verification |

## Build and deploy

`npm run build` writes the site to `dist/`. On Vercel, set the root directory to `client` and add both variables. Redeploy after changing them.

The backend's `CLIENT_URL` must match this site's address, or the browser will block requests and invite links will be wrong. `vercel.json` makes page refreshes work on inner pages.