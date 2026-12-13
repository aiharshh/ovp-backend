[![TwiTube Backend CI](https://github.com/aiharshh/ovp-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/aiharshh/ovp-backend/actions/workflows/ci.yml)
# 🎬 TwiTube: Distributed Video Streaming, Semantic Search & Social Platform

- **🌐 Live Web App (Vercel):** [https://ovp-backend.vercel.app](https://ovp-backend.vercel.app)
- **⚡ Live Backend API (Render):** [https://twitube-backend-0o2g.onrender.com/api/v1/healthcheck](https://twitube-backend-0o2g.onrender.com/api/v1/healthcheck)
- **📐 Data Model Architecture:** [Eraser.io Database Diagram](https://app.eraser.io/workspace/Upkenpd5YgWwxvIfculx?origin=share)

A production-grade, full-stack **Online Video Platform (OVP)** and **Social Microblogging** system built around a high-throughput **Node.js, Express v5, MongoDB Atlas, Redis, and AWS S3** backend—featuring **AI Semantic Vector Search**, **0-byte RAM Direct-to-S3 Presigned Uploads**, **Write-Behind View Buffering**, **Cursor-Paginated Feeds**, **Multi-Device Hashed Auth**, **Docker**, and **GitHub Actions CI**.

> **Honest Engineering Note:** The entire backend architecture, database modeling, Redis/S3 scaling layers, semantic search pipeline, security hardening, and CI/CD were engineered by **Harsh Hublikar**. The **`frontend_redesigned/`** web client (React, Vite, Tailwind CSS, Vercel Web Analytics) was built with **Claude** to deliver and verify the live full-stack experience end-to-end.

---

## 🚀 Tech Stack & Tools

- **Backend Runtime & Framework:** Node.js (ES6+ Modules), Express.js (v5)
- **Database & Vector Search:** MongoDB Atlas (`$vectorSearch` + Aggregation Pipelines), Mongoose (v9), `mongoose-aggregate-paginate-v2`
- **AI Semantic Search:** Gemini API (`text-embedding-004`, 768-dim embeddings) with automatic regex keyword fallback
- **Distributed Caching & Queuing:** Upstash Redis (`ioredis`) — Cache-Aside, `SET NX EX` view deduplication, & Write-Behind buffer
- **Cloud Media Storage:** AWS S3 (`@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`), Cloudinary SDK, Multer
- **Auth & Security:** Dual JWT Rotation (SHA-256 hashed multi-device `refreshTokens`), `bcrypt` (10 rounds), `helmet`, `express-rate-limit`
- **Testing, DevOps & Client:** Vitest + Supertest (`13` tests), ESLint, GitHub Actions CI, non-root Docker (`node:22-alpine`), Vercel (`frontend_redesigned/` + Vercel Web Analytics)

---

## 🏗️ System Design & Engineering Highlights

- **Zero-Buffer Direct-to-S3 Uploads & Pluggable Storage Adapter:**
  Generates `300s`-expiring **AWS S3 Presigned PUT URLs** (`POST /videos/presigned-url`) with a strict **7-MIME allowlist** (`MP4, MOV, WebM, MKV, JPEG, PNG, WebP`), whitelisted folders, and per-user `<userId>` key scoping—achieving **0-byte server RAM overhead** for media uploads. `confirmDirectVideoUpload` enforces origin + `<userId>` ownership via `isTrustedMediaUrl`. Server-side fallback (`storage.js`) toggles between S3 (`64 KB` chunked `fs.createReadStream`) and Cloudinary with `finally` temp-file cleanup.
- **AI Semantic Vector Search + Graceful Fallback (`GET /videos/semantic-search`):**
  Generates 768-dimension **Gemini `text-embedding-004`** vectors on video publish/update (`select: false` in Mongoose so normal payloads stay lean) and queries **MongoDB Atlas `$vectorSearch`** (`video_vector_index`, cosine similarity, `isPublished: true` filter). Results are cached in Redis (`60s` TTL), and if Gemini or `$vectorSearch` is unavailable, it automatically falls back to ReDoS-safe `$regex` search.
- **Resilient Redis Caching & Write-Behind View Buffering:**
  - **Read Path:** Cache-Aside (`60s` TTL) with non-blocking `scanStream` (`count: 100`) + async `UNLINK` invalidation on mutations.
  - **Write Path:** Uses **5-minute per-viewer deduplication** (`SET NX EX 300`) and skips owner self-views. Buffers views via parallel `INCR` + `SADD` (`Promise.all`), flushed every `60s` by `viewFlushWorker.js` (`SREM` before atomic `GETDEL` + `Video.bulkWrite()`), restoring counts back to Redis if a DB flush fails—with automatic MongoDB fallback if Redis is offline.
- **Scale-Safe Aggregations & Cursor Feeds:**
  - Uses `$lookup` `$count` sub-pipelines in `getUserChannelProfile` (avoiding MongoDB's 16 MB BSON limit on popular channels).
  - Moves `$sort` before `$lookup` in `getAllVideos` for index-backed sorting.
  - Supports **cursor pagination (`?cursor=<ISO>`)** in `feed.controller.js` (`O(limit)` reads across `Video` + `Tweet` in parallel with `.lean()`).
  - Maintains recency-ordered `watchHistory` (`$pull` + `$push` with `$position: 0, $slice: 100`) preserved on read via `$indexOfArray`.
  - Runs parallel cascade cleanups on video/comment deletion (`Comment`, `Like`, `Playlist.$pull`, `User.watchHistory.$pull`).
- **Production Operations & Containerization:**
  Graceful `SIGTERM` & `unhandledRejection` shutdown (`server.close()`), `server.on("error")` handling, JSON `/api` 404 fallback, non-root `USER node` in `Dockerfile`, and GitHub Actions CI (`node --check`, `eslint`, `vitest run tests/api.test.js`).

---

## 📂 Project Structure

```text
├── src/
│   ├── controllers/          # 10 RESTful business-logic modules
│   ├── db/                   # MongoDB Atlas connection logic
│   ├── middlewares/          # verifyJWT, optionalVerifyJWT, Multer upload limits
│   ├── models/               # 7 Mongoose schemas + partial unique & compound indexes
│   ├── routes/               # Express v5 route definitions
│   ├── utils/
│   │   ├── ApiError.js / ApiResponse.js / asyncHandler.js
│   │   ├── embeddings.js     # Gemini text-embedding-004 vector generator
│   │   ├── redis.js          # Cache-Aside, 5m view dedup & INCR/SADD buffer
│   │   ├── viewFlushWorker.js# 60s atomic batch flusher with failure restore
│   │   ├── s3.js / cloudinary.js / storage.js
│   ├── app.js                # Security middleware, rate limiters, routes & error handler
│   └── index.js              # Entry point, DB boot, worker start & graceful shutdown
├── tests/
│   └── api.test.js           # 13 Vitest + Supertest smoke & security tests
├── frontend_redesigned/      # React + Vite + Tailwind CSS client (Vercel + Analytics)
├── Dockerfile                # Non-root node:22-alpine container image
└── ovp-backend.postman_collection.json
```

---

## 📡 API Reference (47 Endpoints Across 10 Modules)

- **🌐 Live Production API:** `https://twitube-backend-0o2g.onrender.com/api/v1`
- **💻 Local Development API:** `http://localhost:8000/api/v1`

### 1. Healthcheck
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/healthcheck` | Public | Returns server health and status (mounted before rate limiter) |

### 2. Authentication & Users
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/users/register` | Public | Register user (email/password validation, `finally` temp-file cleanup) |
| `POST` | `/users/login` | Public (Rate-limited) | Login user, issue Access JWT + hashed multi-device Refresh JWT |
| `POST` | `/users/logout` | Protected | Revoke **only** the current device's hashed refresh token & clear cookies |
| `POST` | `/users/refresh-token` | Public | Rotate device refresh token and issue fresh Access & Refresh tokens |
| `POST` | `/users/change-password` | Protected | Update user password (min 6 chars) |
| `GET` | `/users/current-user` | Protected | Fetch authenticated user profile |
| `PATCH`| `/users/update-account` | Protected | Update full name and validated email |
| `PATCH`| `/users/avatar` | Protected | Upload new avatar image & delete old asset |
| `PATCH`| `/users/cover-image` | Protected | Upload new cover image & delete old asset |
| `GET` | `/users/c/:username` | Optional Auth | Channel profile with `$count` subscriber stats & `isSubscribed` |
| `GET` | `/users/history` | Protected | Recency-ordered watch history (`$indexOfArray`) hiding others' private videos |

### 3. Video Management & Semantic Search
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/videos` | Public | ReDoS-safe search, whitelisted sort, & clamped pagination (`?page=1&limit=10`) |
| `GET` | `/videos/semantic-search` | Public | AI semantic vector search (`$vectorSearch`) with automatic regex fallback |
| `POST` | `/videos` | Protected | Upload video + thumbnail via Multer & generate Gemini embedding |
| `POST` | `/videos/presigned-url` | Protected | Generate 5-minute S3 Presigned PUT URL scoped to `<folder>/<userId>/` |
| `POST` | `/videos/confirm-upload` | Protected | Verify trusted S3 URL ownership, generate embedding, & save Video |
| `GET` | `/videos/:videoId` | Optional Auth | Video details, owner `subscribersCount`/`isSubscribed`, deduped view, & watchHistory |
| `PATCH`| `/videos/:videoId` | Protected | Update title, description, or optional thumbnail (regenerates embedding) |
| `DELETE`| `/videos/:videoId` | Protected | Delete media from S3/Cloudinary + parallel cascade cleanup in MongoDB |
| `PATCH`| `/videos/toggle/publish/:videoId` | Protected | Toggle visibility & return `{ isPublished }` |

### 4. Comments
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/comments/:videoId` | Optional Auth | Paginated comments with `likesCount` & `isLiked` (blocks private videos) |
| `POST` | `/comments/:videoId` | Protected | Add a comment (enforces video exists & is published or owned by caller) |
| `PATCH`| `/comments/c/:commentId` | Protected | Edit comment content (owner only) |
| `DELETE`| `/comments/c/:commentId` | Protected | Delete comment (commenter **or** video owner) + cascade delete comment likes |

### 5. Likes
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/likes/toggle/v/:videoId` | Protected | Toggle video like (blocks private videos) & return `{ liked }` |
| `POST` | `/likes/toggle/c/:commentId` | Protected | Toggle comment like & return `{ liked }` |
| `POST` | `/likes/toggle/t/:tweetId` | Protected | Toggle tweet like & return `{ liked }` |
| `GET` | `/likes/videos` | Protected | Fetch liked public videos (or caller's own drafts) |

### 6. Subscriptions
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/subscriptions/c/:channelId` | Protected | Toggle subscribe/unsubscribe (blocks self-subscribe) & return `{ subscribed }` |
| `GET` | `/subscriptions/c/:channelId` | Protected | Get list of subscribers for a channel |
| `GET` | `/subscriptions/u/:subscriberId` | Protected | Get list of channels a user has subscribed to |

### 7. Playlists
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/playlists` | Protected | Create a new playlist |
| `GET` | `/playlists/:playlistId` | Optional Auth | Fetch playlist details (filters out others' private videos) |
| `GET` | `/playlists/user/:userId` | Optional Auth | Fetch user playlists (filters out others' private videos) |
| `PATCH`| `/playlists/:playlistId` | Protected | Update playlist title and description |
| `DELETE`| `/playlists/:playlistId` | Protected | Delete a playlist |
| `PATCH`| `/playlists/add/:videoId/:playlistId` | Protected | Verify video exists & add atomically (`$addToSet`) |
| `PATCH`| `/playlists/remove/:videoId/:playlistId`| Protected | Remove video from playlist (`$pull`) |

### 8. Community Tweets
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/tweets` | Protected | Publish a community tweet |
| `GET` | `/tweets/user/:userId` | Public | Fetch user tweets with author profile and `likesCount` |
| `PATCH`| `/tweets/:tweetId` | Protected | Edit tweet content |
| `DELETE`| `/tweets/:tweetId` | Protected | Delete tweet & cascade clean comments/likes |

### 9. Creator Dashboard
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/dashboard/stats` | Protected | Creator analytics (Total Views, Subscribers, Videos, Likes) |
| `GET` | `/dashboard/videos` | Protected | Get all uploaded creator videos (published & unpublished drafts) |

### 10. Unified Feed
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/feed` | Protected | Chronological feed (Videos + Tweets) from subscribed channels (`?cursor=`) |
| `GET` | `/feed/explore` | Public | Global discovery feed mixing Videos + Tweets (`?cursor=`) |

---

## ⚙️ Environment Variables

Create a `.env` file in the root directory (refer to `.env.sample`):

```env
PORT=8000
NODE_ENV=production
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net
CORS_ORIGIN=https://ovp-backend.vercel.app,http://localhost:5173
ACCESS_TOKEN_SECRET=your_super_secret_access_token_key_here
ACCESS_TOKEN_EXPIRY=1d
REFRESH_TOKEN_SECRET=your_super_secret_refresh_token_key_here
REFRESH_TOKEN_EXPIRY=10d

# Storage Provider Selection (cloudinary | s3)
STORAGE_PROVIDER=s3

# Cloudinary Config
CLOUDINARY_CLOUD_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

# AWS S3 Config
AWS_REGION=ap-south-1
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
AWS_BUCKET_NAME=your_s3_bucket_name

# Redis Caching & View Buffering (Optional - falls back to MongoDB if omitted)
REDIS_URL=redis://localhost:6379

# Semantic Video Search (Optional - falls back to regex search if omitted)
GEMINI_API_KEY=your_gemini_api_key
```

---

## 🛠️ Installation & Running Tests

1. **Clone & install backend dependencies:**
   ```bash
   git clone https://github.com/aiharshh/ovp-backend.git
   cd ovp-backend
   npm install
   ```
2. **Run backend server & tests:**
   ```bash
   npm run dev        # Development server
   npm test           # 13 Vitest + Supertest smoke & security tests
   npm run lint       # ESLint check
   ```
3. **Run frontend (`frontend_redesigned/`) locally:**
   ```bash
   cd frontend_redesigned
   npm install
   npm run dev
   ```

---

## 🛡️ Security & Hardening Summary

- **Auth & Multi-Device Sessions:** `bcrypt` (10 rounds), `Authorization: Bearer` header precedence, `HttpOnly` + `Secure` + `SameSite=None` cookies, and **SHA-256 hashed** `refreshTokens` (max 5 active devices).
- **Injection & Abuse Guards:** Explicit `typeof === "string"` checks (blocking `$ne` NoSQL operator injection), ReDoS-safe `escapeRegex`, `16 KB` JSON payload caps, `helmet` headers, explicit `CORS_ORIGIN` callback (no fail-open `*`), and proxy-aware rate limiting (`300 req/15m` API, `5 failed req/15m` login with `skipSuccessfulRequests: true`).
- **Data Integrity & Privacy:** Compound unique `partialFilterExpression` indexes on `Like`, unique `{ subscriber, channel }` index on `Subscription`, strict private-video access controls, S3 key scoping (`<folder>/<userId>/`), and `E11000` $\rightarrow$ `409 Conflict` error mapping.

---

## 👤 Author

**Harsh Hublikar**  
- GitHub: [@aiharshh](https://github.com/aiharshh)
- Live App: [ovp-backend.vercel.app](https://ovp-backend.vercel.app)
