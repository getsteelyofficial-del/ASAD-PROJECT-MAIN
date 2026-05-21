# Movie Review Platform

> A full-stack web application that lets users browse trending movies, write reviews, and rate films — built as a university project to demonstrate modern web development practices, containerised deployment, and cloud infrastructure.

**Live demo:** _add your Coolify URL here once deployed_
**Repository:** https://github.com/majwadalam/asad-project

---

## Table of contents

1. [Project overview](#1-project-overview)
2. [Features](#2-features)
3. [Tech stack and rationale](#3-tech-stack-and-rationale)
4. [System architecture](#4-system-architecture)
5. [Data model](#5-data-model)
6. [Authentication flow](#6-authentication-flow)
7. [Request lifecycle](#7-request-lifecycle)
8. [Project structure](#8-project-structure)
9. [API reference](#9-api-reference)
10. [Environment variables](#10-environment-variables)
11. [Local development](#11-local-development)
12. [Containerisation with Docker](#12-containerisation-with-docker)
13. [Deployment on Coolify](#13-deployment-on-coolify)
14. [Security considerations](#14-security-considerations)
15. [Known limitations and future work](#15-known-limitations-and-future-work)
16. [Demo script for presentation](#16-demo-script-for-presentation)

---

## 1. Project overview

This project is a movie review platform that combines a public movie catalogue (powered by The Movie Database — TMDB) with a private review system backed by a custom Node.js API and MongoDB database. Visitors can browse trending films without an account; registered users can sign in and post their own reviews and star ratings.

The application is engineered to be **production-ready** rather than a toy demo:

- The two halves (React frontend, Express backend) are containerised separately and orchestrated with docker-compose.
- An nginx reverse proxy sits in front of the API so that the entire application is served from a single domain — eliminating CORS complexity and exposing only one public endpoint.
- The database is hosted externally on MongoDB Atlas, so the application can be torn down and redeployed without losing data.
- Deployment is automated via Coolify (self-hosted PaaS) which rebuilds the stack on every push to `main`.

The goal was to learn how a real-world stack fits together: a Single Page Application talking to a REST API, persisted state in a managed database, JWT-based authentication, and the whole thing packaged into containers that can run anywhere.

---

## 2. Features

### Public (no account required)
- Browse a homepage of trending movies (updated weekly by TMDB).
- Search movies by title.
- View movie details: poster, tagline, overview, release date, global rating.
- Read user-submitted reviews for any movie.

### Authenticated (account required)
- Register a new account (username, email, password).
- Log in and receive a JSON Web Token, stored in `localStorage`.
- Post a review: a 1–5 star rating and free-text comment, attributed to your username.

### Cross-cutting
- Responsive UI built with Bootstrap 5.
- Server-side password hashing with bcrypt.
- JWT tokens with a 7-day expiry.
- Single public URL — API requests are transparently forwarded by nginx.

---

## 3. Tech stack and rationale

| Layer       | Choice                       | Why                                                                                          |
|-------------|------------------------------|----------------------------------------------------------------------------------------------|
| Frontend    | React 19 (Create React App)  | Industry-standard SPA framework; CRA gives a zero-config build pipeline.                     |
| Routing     | React Router 6               | Declarative client-side routing for the SPA.                                                 |
| Styling     | Bootstrap 5                  | Pre-built responsive components; lets us focus on functionality.                             |
| HTTP client | Axios                        | Cleaner ergonomics than `fetch` for JSON APIs and headers.                                   |
| Backend     | Express 5 (Node 20)          | Minimal, well-understood HTTP framework; vast ecosystem.                                     |
| Database    | MongoDB (Atlas)              | Schema-flexible document store, well-suited to the User/Review shape; Atlas gives free hosting. |
| ODM         | Mongoose 9                   | Adds schema validation and middleware on top of MongoDB.                                     |
| Auth        | JSON Web Tokens (`jsonwebtoken`) + bcryptjs | Stateless auth (no server-side sessions), industry standard.                                 |
| Movie data  | TMDB API                     | Free, comprehensive movie database with a generous rate limit.                               |
| Reverse proxy | nginx (alpine)             | High-performance static server and proxy; standard for SPA deployments.                      |
| Containers  | Docker                       | Reproducible builds and consistent runtime across dev and prod.                              |
| Orchestration | docker-compose             | Declarative multi-container setup with internal networking.                                  |
| Deployment  | Coolify                      | Self-hosted, open-source PaaS — auto-deploys from git, manages secrets and domains.          |
| Source control | Git + GitHub              | Industry-standard version control and CI starting point.                                     |

---

## 4. System architecture

The deployed application is a two-tier stack inside Docker, plus an external managed database.

```
                              ┌──────────────────────┐
                              │   User's browser     │
                              └──────────┬───────────┘
                                         │  HTTPS (port 443)
                                         ▼
                              ┌──────────────────────┐
                              │  Coolify reverse     │
                              │  proxy (Traefik)     │
                              │  Issues TLS, routes  │
                              │  the domain to the   │
                              │  frontend container  │
                              └──────────┬───────────┘
                                         │  HTTP (port 80)
                                         ▼
        ┌────────────────────────────────────────────────────────────┐
        │  Docker network "asad-project"                             │
        │                                                            │
        │   ┌────────────────────────┐   ┌────────────────────────┐  │
        │   │  frontend container    │   │  backend container     │  │
        │   │  (nginx + static SPA)  │   │  (Node 20 + Express)   │  │
        │   │  Port 80 (published)   │   │  Port 5000 (internal)  │  │
        │   │                        │   │                        │  │
        │   │  / → serves index.html │   │  /api/auth/register    │  │
        │   │  /static → cached SPA  │   │  /api/auth/login       │  │
        │   │  /api → proxies to ───►│──►│  /api/reviews          │  │
        │   │       backend:5000     │   │  /api/reviews/:tmdbId  │  │
        │   └────────────────────────┘   └───────────┬────────────┘  │
        │                                            │               │
        └────────────────────────────────────────────┼───────────────┘
                                                     │
                                                     │  mongodb+srv://
                                                     ▼
                              ┌──────────────────────────────────┐
                              │   MongoDB Atlas (managed)         │
                              │   Database: moviereview           │
                              │   Collections: users, reviews     │
                              └──────────────────────────────────┘
```

### Why a reverse proxy in front of the API?

The naive approach would deploy backend and frontend on two domains (e.g. `api.app.com` and `app.com`). This works but introduces:

- **CORS configuration** — the browser would refuse cross-origin requests unless the backend allows them explicitly.
- **Two TLS certificates**, two DNS records, two URLs to remember.
- **A different env var for every environment** — production frontend needs to know the production API URL at build time (CRA bakes env vars at build).

By putting nginx in front and proxying `/api/*` to the backend over the docker network, both halves appear to live on the same origin. The frontend can call `/api/auth/login` (relative URL) regardless of which domain it ends up on. No CORS, no environment-specific build args, no second TLS cert.

---

## 5. Data model

Two MongoDB collections:

```
┌─────────────────────────────┐         ┌─────────────────────────────┐
│  users                      │         │  reviews                    │
├─────────────────────────────┤         ├─────────────────────────────┤
│  _id          ObjectId (PK) │         │  _id          ObjectId (PK) │
│  username     String UNIQUE │         │  tmdbId       String        │
│  email        String UNIQUE │  ┌──────│  userId       ObjectId (FK) │
│  password     String (bcrypt hash) │◄─┘      │  username     String        │
└─────────────────────────────┘         │  movieTitle   String        │
                                        │  rating       Number (1–5)  │
                                        │  reviewText   String        │
                                        │  createdAt    Date          │
                                        │  updatedAt    Date          │
                                        └─────────────────────────────┘
```

### User
| Field      | Type     | Notes                                          |
|------------|----------|------------------------------------------------|
| `username` | String   | Required, unique                               |
| `email`    | String   | Required, unique                               |
| `password` | String   | bcrypt hash with salt rounds = 10 (not plain)  |

### Review
| Field        | Type      | Notes                                                  |
|--------------|-----------|--------------------------------------------------------|
| `tmdbId`     | String    | TMDB's movie ID — lets us look up reviews by film       |
| `userId`     | ObjectId  | Author — denormalised reference to `users._id`         |
| `username`   | String    | Author's username — denormalised so we don't need a join when rendering |
| `movieTitle` | String    | Snapshot of the title at review time                   |
| `rating`     | Number    | 1–5 stars                                              |
| `reviewText` | String    | Free-text body                                         |
| `createdAt`  | Date      | Auto-managed by Mongoose `timestamps`                  |
| `updatedAt`  | Date      | Auto-managed by Mongoose `timestamps`                  |

**Design note:** `username` is denormalised onto the review intentionally. MongoDB is schemaless and we want a single round-trip when listing reviews; copying the username avoids a join against the `users` collection on every render. The trade-off is that a username change wouldn't propagate to existing reviews — acceptable for this project's scope.

---

## 6. Authentication flow

The app uses **stateless JWT authentication**: the server doesn't track sessions; instead it issues a signed token that the client presents on every authenticated request.

### Registration

```
┌────────┐                       ┌─────────┐                ┌─────────┐
│Browser │                       │ Backend │                │ MongoDB │
└───┬────┘                       └────┬────┘                └────┬────┘
    │                                 │                          │
    │  POST /api/auth/register        │                          │
    │  { username, email, password }  │                          │
    │ ───────────────────────────────►│                          │
    │                                 │  findOne({ email })      │
    │                                 │ ────────────────────────►│
    │                                 │ ◄────── null ───────────│
    │                                 │                          │
    │                                 │  bcrypt.hash(password)   │
    │                                 │  user.save()             │
    │                                 │ ────────────────────────►│
    │                                 │ ◄────── ok ─────────────│
    │                                 │                          │
    │                                 │  jwt.sign(payload, SECRET)
    │                                 │                          │
    │ ◄── 200 { token, username } ────│                          │
    │                                 │                          │
    │  localStorage.setItem('token')  │                          │
```

### Login
Identical to register, except the password is verified with `bcrypt.compare(plaintext, storedHash)` instead of being hashed and stored.

### Making an authenticated request

```
┌────────┐                                ┌─────────┐
│Browser │                                │ Backend │
└───┬────┘                                └────┬────┘
    │                                          │
    │  POST /api/reviews                       │
    │  Authorization: Bearer eyJhbGc...        │
    │  { tmdbId, rating, reviewText, ... }     │
    │ ────────────────────────────────────────►│
    │                                          │  auth middleware:
    │                                          │  jwt.verify(token, SECRET)
    │                                          │  → req.user = { id, username }
    │                                          │
    │                                          │  Review.save(...)
    │                                          │
    │ ◄────── 200 { ...review } ───────────────│
```

If `jwt.verify` throws (expired, tampered, missing), the middleware returns `401 Unauthorized` and the route handler never runs.

### Why JWT and not sessions?

- **Stateless backend** — any backend instance can validate a token without consulting a session store. Crucial when scaling horizontally.
- **No database lookup per request** — verification is a single HMAC check.
- **The cost**: tokens can't be revoked before expiry without extra machinery. For a 7-day token on a coursework project, this is fine.

---

## 7. Request lifecycle

Walking through a single user action: **posting a review.**

1. User submits the review form in `MovieDetails.js`.
2. Axios sends `POST /api/reviews` to the same origin (e.g. `https://abc.coolify.app/api/reviews`) with the JWT in the `Authorization` header.
3. The request hits **Coolify's Traefik proxy**, which terminates TLS and forwards to the **frontend container** on port 80.
4. **nginx** sees the path starts with `/api/`. The proxy rule rewrites it to `http://backend:5000/api/reviews` and forwards via the internal docker network.
5. **Express** receives the request. `express.json()` parses the body. `cors()` adds permissive CORS headers (harmless because the request is same-origin in production).
6. The router matches `POST /api/reviews` and runs the **auth middleware** in `middleware/auth.js`. It extracts the bearer token, verifies its signature against `JWT_SECRET`, and attaches the decoded payload to `req.user`.
7. The route handler in `routes/reviews.js` constructs a `Review` document with `req.user.id` and `req.user.username`, then calls `review.save()`.
8. **Mongoose** translates this into a MongoDB insert over the `mongodb+srv://` connection to **Atlas**, and Atlas persists the document.
9. The saved document is returned up the chain → Express → nginx → Traefik → browser.
10. The frontend re-fetches the review list and re-renders the page with the new review.

This whole journey takes typically 100–300ms; the slowest hop is the round-trip to MongoDB Atlas.

---

## 8. Project structure

```
asad-project/
├── README.md                       # this file
├── docker-compose.yml              # orchestrates the stack
├── .env.example                    # template for required env vars
├── .gitignore                      # excludes node_modules, .env, build outputs
│
├── movie-backend/                  # ── Express REST API ──
│   ├── Dockerfile                  # Node 20 alpine image
│   ├── .dockerignore               # keep node_modules and .env out of the image
│   ├── package.json                # express, mongoose, bcryptjs, jsonwebtoken, cors, dotenv
│   ├── server.js                   # entry point: connects to Mongo, mounts routes, listens
│   │
│   ├── models/                     # Mongoose schemas
│   │   ├── User.js                 # username, email, password (hash)
│   │   └── Review.js               # tmdbId, userId, rating, reviewText, timestamps
│   │
│   ├── routes/                     # Express routers
│   │   ├── auth.js                 # POST /register, POST /login
│   │   └── reviews.js              # GET /:tmdbId, POST /
│   │
│   └── middleware/
│       └── auth.js                 # JWT verification middleware
│
└── movie-frontend/                 # ── React SPA ──
    ├── Dockerfile                  # multi-stage: build with Node, serve with nginx
    ├── nginx.conf                  # SPA fallback + /api → backend proxy
    ├── .dockerignore
    ├── package.json                # react, react-router-dom, axios, bootstrap
    ├── public/                     # static assets, manifest, index.html template
    └── src/
        ├── index.js                # React entry point
        ├── App.js                  # top-level router (Home, Login, MovieDetails)
        ├── tmdb.js                 # TMDB API helpers (trending, search, details)
        ├── components/
        │   └── Navbar.js
        └── pages/
            ├── Home.js             # trending list + search
            ├── Login.js            # login form, POSTs to /api/auth/login
            └── MovieDetails.js     # movie info + reviews list + review form
```

---

## 9. API reference

All routes are prefixed with `/api`.

### Authentication

#### `POST /api/auth/register`
Register a new user.

**Request**
```json
{
  "username": "alice",
  "email": "alice@example.com",
  "password": "hunter2"
}
```
**Response 200**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI...",
  "username": "alice"
}
```
**Errors**
- `400 { msg: "User already exists" }` — email already in the database.
- `500 "Server error"` — unexpected failure.

#### `POST /api/auth/login`
Authenticate an existing user.

**Request**
```json
{ "email": "alice@example.com", "password": "hunter2" }
```
**Response 200**
```json
{ "token": "eyJhbGc...", "username": "alice" }
```
**Errors**
- `400 { msg: "Invalid Credentials" }` — wrong email or password.

### Reviews

#### `GET /api/reviews/:tmdbId`
List reviews for a given TMDB movie ID, newest first. **Public.**

**Response 200**
```json
[
  {
    "_id": "...",
    "tmdbId": "12345",
    "username": "alice",
    "movieTitle": "Inception",
    "rating": 5,
    "reviewText": "Mind-bending.",
    "createdAt": "2026-05-21T...",
    "updatedAt": "2026-05-21T..."
  }
]
```

#### `POST /api/reviews`
Create a review. **Requires** `Authorization: Bearer <token>`.

**Request**
```json
{
  "tmdbId": "12345",
  "movieTitle": "Inception",
  "rating": 5,
  "reviewText": "Mind-bending."
}
```
**Response 200** — the saved review document.
**Errors**
- `401` — missing or invalid token.
- `500 "Server Error"` — database failure.

---

## 10. Environment variables

The stack has exactly two secrets, both consumed by the backend:

| Variable     | Required | Example                                                                            | Purpose                                |
|--------------|----------|------------------------------------------------------------------------------------|----------------------------------------|
| `MONGO_URI`  | yes      | `mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/moviereview?appName=Cluster0`  | MongoDB Atlas connection string        |
| `JWT_SECRET` | yes      | a 64-char random hex string                                                        | HMAC key for signing JWTs              |
| `PORT`       | no       | `5000`                                                                             | Backend listening port (default 5000)  |
| `NODE_ENV`   | no       | `production`                                                                       | Enables Express production optimisations |

Template in [.env.example](.env.example). For local dev, copy it to `.env` and fill in real values. For Coolify, paste them into the application's Environment Variables UI — they're injected at container start time.

**The frontend has no runtime env vars.** `REACT_APP_API_URL` is set to empty string at build time, which compiles to relative API URLs in the bundle. nginx forwards `/api/*` to the backend, so the same image runs on any domain without rebuilding.

---

## 11. Local development

### Prerequisites
- Node.js 20+ and npm
- (optional but recommended) Docker Desktop
- A MongoDB Atlas connection string, or a local MongoDB instance

### Option A — docker-compose (matches production)

```bash
cp .env.example .env
# edit .env with real MONGO_URI and JWT_SECRET

docker compose up --build
# wait for "Server running on port 5000"
# open http://localhost
```

### Option B — run each service directly (faster iteration)

**Backend**
```bash
cd movie-backend
npm install
# create movie-backend/.env containing:
#   PORT=5000
#   MONGO_URI=mongodb+srv://...
#   JWT_SECRET=...
node server.js
```

**Frontend** (in a second terminal)
```bash
cd movie-frontend
npm install
npm start
# CRA opens http://localhost:3000 with hot reload
# When REACT_APP_API_URL is unset, the code falls back to http://localhost:5000
```

Note: option B does **not** use the nginx proxy. The frontend talks to the backend directly across origins, which requires `cors()` on the backend — already enabled in `server.js`.

---

## 12. Containerisation with Docker

### Backend image — [`movie-backend/Dockerfile`](movie-backend/Dockerfile)

A single-stage build on `node:20-alpine`:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev     # production-only install for a smaller image
COPY . .
ENV NODE_ENV=production
ENV PORT=5000
EXPOSE 5000
CMD ["node", "server.js"]
```

The `package*.json` is copied first so the `npm ci` layer can be cached across rebuilds where only application code changes — a standard Docker optimisation.

### Frontend image — [`movie-frontend/Dockerfile`](movie-frontend/Dockerfile)

A **multi-stage build**: heavy Node toolchain in stage 1, slim nginx in stage 2.

```dockerfile
# ── Stage 1: build the SPA ──
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
ARG REACT_APP_API_URL=""              # build arg, defaults to relative URLs
ENV REACT_APP_API_URL=$REACT_APP_API_URL
RUN npm run build                     # produces /app/build (~1MB static files)

# ── Stage 2: serve with nginx ──
FROM nginx:1.27-alpine
COPY --from=build /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

The final image is **~25 MB** (alpine nginx + static files) instead of the ~1.2 GB it would be if it shipped Node and `node_modules`.

### nginx config — [`movie-frontend/nginx.conf`](movie-frontend/nginx.conf)

```nginx
server {
  listen 80;
  root /usr/share/nginx/html;
  index index.html;

  gzip on;
  gzip_types text/plain text/css application/json application/javascript ...;

  location /api/ {
    proxy_pass http://backend:5000;       # the docker-compose service name
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    ...
  }

  location /static/ {
    expires 1y;
    add_header Cache-Control "public, immutable";   # hashed filenames → safe to cache forever
  }

  location / {
    try_files $uri $uri/ /index.html;     # SPA fallback for client-side routes
  }
}
```

Three things going on:
- `/api/` is reverse-proxied to the backend container. The hostname `backend` resolves via docker-compose's built-in DNS to the backend service.
- `/static/` (hashed asset filenames from CRA) is cached aggressively. Safe because the hashes change when content changes.
- Everything else falls through to `index.html`, so client-side routes like `/movie/12345` keep working after a page refresh.

### docker-compose — [`docker-compose.yml`](docker-compose.yml)

```yaml
services:
  backend:
    build: ./movie-backend
    environment:
      - MONGO_URI=${MONGO_URI}
      - JWT_SECRET=${JWT_SECRET}
      - PORT=5000
      - NODE_ENV=production
    expose:
      - "5000"                # internal only — not published to host
    restart: unless-stopped

  frontend:
    build:
      context: ./movie-frontend
      args:
        REACT_APP_API_URL: ""   # relative URLs
    ports:
      - "80:80"                 # the only public port
    depends_on:
      - backend
    restart: unless-stopped
```

Key points:
- `expose` (backend) makes the port reachable on the internal docker network only.
- `ports` (frontend) publishes port 80 to the host — this is what Coolify routes the public domain to.
- `${MONGO_URI}` is substituted from Coolify's environment at deploy time.
- `restart: unless-stopped` keeps containers running through reboots.

---

## 13. Deployment on Coolify

[Coolify](https://coolify.io) is a self-hosted, open-source alternative to Heroku/Vercel/Netlify. Walking through the deploy:

### Step 1 — MongoDB Atlas
1. Create a free **M0 cluster** at https://www.mongodb.com/atlas.
2. Add a database user (record the password).
3. **Network access** → add the Coolify server's public IP, or `0.0.0.0/0` for an open allowlist during development.
4. **Connect** → **Drivers** → copy the `mongodb+srv://...` connection string. Insert your password and append `/moviereview` so Mongoose uses that database name.

### Step 2 — Coolify application
1. **New Resource** → **Docker Compose**.
2. **Source**: this GitHub repository, branch `main`.
3. **Docker Compose file**: `docker-compose.yml` (default).
4. Coolify reads the compose file and shows two services (`backend`, `frontend`).

### Step 3 — Environment variables
In the application's **Environment Variables** tab, add:
```
MONGO_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/moviereview?appName=Cluster0
JWT_SECRET=<a long random string, e.g. output of `openssl rand -hex 32`>
```

### Step 4 — Domains
- **Domains for frontend**: click **Generate Domain** (Coolify gives a wildcard subdomain) or attach a custom domain.
- **Domains for backend**: leave **empty** — the backend stays internal and is only reached via the nginx proxy in the frontend container.

### Step 5 — Deploy
Click **Deploy**. Coolify:
1. Pulls the latest commit on `main`.
2. Builds both Docker images using their Dockerfiles.
3. Starts the stack on the internal network.
4. Configures Traefik (Coolify's reverse proxy) to route the public domain to the frontend container.
5. Issues a Let's Encrypt TLS certificate automatically.

Subsequent pushes to `main` trigger an automatic rebuild and zero-downtime redeploy.

### Smoke test (post-deploy)
1. Open the domain. The home page should display trending movies (proves TMDB works from the browser).
2. Click **Sign In** → **Register** → submit. You should be redirected to the home page (proves backend + Atlas + JWT all work).
3. Click a movie → write a review → submit → refresh. The review should still be there (proves persistence).

---

## 14. Security considerations

What the project does right:
- **Passwords are bcrypt-hashed** with salt rounds = 10 before being stored. The plain password never touches the database.
- **JWTs are HMAC-signed** with a secret only the backend knows. Tampering invalidates the signature.
- **Secrets live in Coolify's env, not in source**. `.env` is gitignored.
- **The backend is not directly internet-exposed** — only via the nginx proxy. Reduces attack surface.
- **HTTPS** is enforced by Coolify's Traefik proxy with Let's Encrypt certificates.

What's deliberately simplified for the project scope:
- **No password complexity requirements** or email verification. Trivial to add but out of scope.
- **No JWT revocation**. A leaked token is valid until it expires (7 days). Production systems often pair JWTs with a denylist or short access tokens + refresh tokens.
- **`cors()` is wide open**. Fine because the production setup is same-origin; would need tightening if the API ever served external clients.
- **Atlas IP allowlist is permissive**. For a real deployment, narrow it to the Coolify server's IP.
- **No rate limiting**. The login endpoint should ideally be rate-limited to slow brute-force attempts.

---

## 15. Known limitations and future work

| Area              | Limitation                                                                   | Possible improvement                                          |
|-------------------|------------------------------------------------------------------------------|---------------------------------------------------------------|
| Auth UX           | No logout endpoint or token refresh; tokens live in localStorage             | Add httpOnly refresh-token cookies and a short-lived access token |
| Review editing    | Reviews are write-once — no edit or delete                                   | Add `PUT /api/reviews/:id` and `DELETE /api/reviews/:id` with ownership checks |
| Pagination        | `GET /api/reviews/:tmdbId` returns all reviews unbounded                     | Add `?page=` and `?limit=` query params                       |
| Search            | TMDB search is unthrottled; could be hammered                                | Debounce client-side, cache results                           |
| Tests             | No automated tests                                                           | Add Jest unit tests for the auth middleware and route handlers |
| Observability     | No structured logging or metrics                                             | Add Pino + a `/metrics` endpoint for Prometheus               |
| CI                | Coolify rebuilds on push but there's no preflight CI                         | Add a GitHub Action that runs lint + tests before pushing     |
| Mobile UI         | Works but not tuned                                                          | Polish responsive breakpoints, touch targets                  |

---

## 16. Demo script for presentation

A suggested 3–4 minute walkthrough:

1. **Open the live URL.** Highlight that the trending movies list is loaded from TMDB by the React frontend.
2. **Open browser DevTools → Network.** Show that `/api/...` calls go to the **same domain** as the page itself — this is the nginx-proxy trick.
3. **Click a movie.** Show the reviews list is fetched from your own backend (`/api/reviews/...`), not TMDB.
4. **Try to post a review without logging in.** The "please log in" message proves the frontend gates writes.
5. **Register a new account.** In DevTools, point at the response — show the JWT being returned and being stored in localStorage.
6. **Post a review.** Refresh the page — the review persists, because it's in MongoDB Atlas.
7. **Open the Coolify dashboard.** Show the running services, the environment variables (blurred), the build logs.
8. **Push a trivial commit** (e.g. update a string in the navbar). Watch Coolify rebuild and redeploy automatically — this demonstrates the CI loop.
9. **Open the GitHub repo.** Walk through `docker-compose.yml`, `Dockerfile`s, and the `nginx.conf` proxy rule.

---

## Acknowledgements

- Movie data: [The Movie Database (TMDB)](https://www.themoviedb.org/) — free public API.
- Hosting platform: [Coolify](https://coolify.io) — open-source self-hosted PaaS.
- Database: [MongoDB Atlas](https://www.mongodb.com/atlas) — managed MongoDB.

_This product uses the TMDB API but is not endorsed or certified by TMDB._
