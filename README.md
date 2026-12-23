<<<<<<< HEAD
# TaskFlow

TaskFlow is a task management app with a React frontend and an Express/MongoDB API. It includes task lists and boards, a calendar, productivity analytics, challenges, rewards, achievements, XP, and streak tracking.

## Tech stack

- React 18, Vite, React Router, Tailwind CSS
- Node.js, Express, Mongoose, MongoDB
- Netlify for the frontend and Render for the API

## Requirements

- Node.js 20.19 or newer
- npm
- MongoDB, locally or through a hosted provider

## Local development

Install dependencies from the project root:

```sh
npm install
npm --prefix backend install
```

Copy `.env.example` to `.env` in the project root (PowerShell: `Copy-Item .env.example .env`). Configure the MongoDB connection and a JWT secret of at least 32 characters. Registration creates accounts directly, validates email addresses, and checks disposable domains against the maintained [disposable-email-domains list](https://disposable.github.io/disposable-email-domains/domains.json). The backend needs outbound HTTPS access to that list.

Start the backend and frontend together:

```sh
npm run dev:all
```

The frontend runs at `http://localhost:5173` and the API at `http://localhost:5000`. Vite proxies local `/api` requests to the backend. You can also run the frontend and backend separately with `npm run dev` and `npm --prefix backend run dev`.

## Tests and production build

Run the backend API tests:

```sh
npm run test:backend
```

Build and preview the frontend:

```sh
npm run build
npm run preview
```

## Deployment

### Netlify frontend

The included `netlify.toml` sets the build command to `npm run build`, publishes `dist`, and rewrites client-side routes to `index.html`. This lets routes such as `/tasks` and `/challenges` load when opened directly or refreshed.

Set this environment variable in Netlify before deploying:

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://<your-render-service>.onrender.com/api` |

`VITE_API_URL` is used at build time. Redeploy after changing it.

### Render API

Create a Render Web Service using `backend` as its root directory:

- Build command: `npm install`
- Start command: `npm start`

Configure these environment variables in Render:

| Variable | Purpose |
| --- | --- |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Long, private signing secret (at least 32 characters) |
| `JWT_EXPIRES_IN` | Optional token lifetime; defaults to `7d` |
| `CLIENT_URL` | Your Netlify site origin, such as `https://your-site.netlify.app` |

Render provides the `PORT` environment variable. The API health check is available at `/api/health`.

Keep deployment secrets in the hosting providers' environment settings; do not commit `.env` files.
=======
# Task-management-
>>>>>>> f189fea740f427c4522981f8e42976bbb012c011
