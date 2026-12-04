[![TwiTube Backend CI](https://github.com/aiharshh/ovp-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/aiharshh/ovp-backend/actions/workflows/ci.yml)
# 🎬 TwiTube: Online Video Platform (OVP) & Microblogging Engine
[https://twiTube.com/healthcheck/](https://twitube-backend-0o2g.onrender.com/api/v1/healthcheck)

A production-grade, highly scalable backend engine for **TwiTube** — a hybrid platform merging high-throughput **Online Video Streaming (OVP)** with real-time **Social Microblogging (Twitter-style feeds)**. Built from first principles using **Node.js, Express.js, MongoDB, Redis, AWS S3, and Cloudinary**, engineered with dual-token JWT authentication, multi-stage aggregation pipelines, write-behind view buffering, database indexing, rate limiting, and Docker containerization.

> 📐 **Data Model Architecture:** [Eraser.io Database Diagram](https://app.eraser.io/workspace/Upkenpd5YgWwxvIfculx?origin=share)


---

## 🚀 Tech Stack & Tools

- **Runtime & Framework:** Node.js (ES6+ Modules), Express.js (v5)
- **Database & Caching:** MongoDB Atlas, Mongoose (v9), `mongoose-aggregate-paginate-v2`, Redis (`ioredis` / Upstash)
- **Cloud Storage & CDN:** AWS S3 (`@aws-sdk/client-s3`), Cloudinary SDK, Multer (Local disk buffer)
- **Authentication & Security:** JWT (Access & Refresh Tokens), bcrypt (10 rounds), Helmet (HTTP Header Hardening), `express-rate-limit` (Proxy-aware DDoS & Brute-force Guard)
- **DevOps & Tooling:** Docker (`Dockerfile` + `.dockerignore`), Render CI/CD, Postman Collection, Prettier, Nodemon

---

## 🏗️ Architectural & Engineering Highlights

- **Redis Cache-Aside & Non-Blocking Invalidation:** Caches paginated video feeds in RAM with a 60s TTL for sub-millisecond reads (`getCache`/`setCache`), and uses non-blocking `UNLINK` pattern invalidation (`videos:feed:*`) across all video mutations to prevent stale data.
- **Write-Behind View Buffering (`bulkWrite`):** Absorbs viral traffic spikes by buffering video views atomically in Redis (`INCR` + `SADD` in `Promise.all`), then flushing accumulated counts to MongoDB in a single `Video.bulkWrite()` batch every 60s using atomic `GETDEL` + `SREM` — with automatic fallback to MongoDB if Redis is offline.
- **Pluggable Cloud Storage Adapter:** Implements the Adapter Pattern (`storage.js`) to toggle seamlessly between **AWS S3** (64 KB chunked `fs.createReadStream` pipelines) and **Cloudinary** via `STORAGE_PROVIDER` in `.env`, with automated local disk cleanup (`fs.unlinkSync`).
- **JWT Dual-Token Rotation:** Short-lived access tokens (`15m–1d`) for stateless authorization coupled with securely stored, rotating refresh tokens (`10d`) in HTTP-only cookies.
- **Advanced Aggregation Pipelines:** Optimized relational joins using `$lookup`, `$facet`, `$unwind`, `$match`, and `$addFields` for creator studio analytics, subscriber counts, watch history, and paginated comment feeds.
- **Text & Compound Indexing:** Full-text inverted indexes on video titles and descriptions (`O(log N)` search), paired with compound unique indexes (`{ subscriber: 1, channel: 1 }`) to eliminate duplicate subscription race conditions.
- **Enterprise Error Handling:** Standardized `ApiError` and `ApiResponse` envelopes with custom Express global error-handling middleware preventing stack-trace leaks in production.

---

## 📂 Project Structure

```text
src/
├── controllers/          # Business logic handlers
│   ├── comment.controller.js
│   ├── dashboard.controller.js
│   ├── feed.controller.js
│   ├── healthcheck.controller.js
│   ├── like.controller.js
│   ├── playlist.controller.js
│   ├── subscription.controller.js
│   ├── tweet.controller.js
│   ├── user.controller.js
│   └── video.controller.js
├── db/                   # MongoDB connection logic
│   └── index.js
├── middlewares/          # Express request interceptors
│   ├── auth.middleware.js       # verifyJWT token extraction & verification
│   └── multer.middleware.js     # Multipart file processing
├── models/               # Mongoose schema definitions
│   ├── comment.models.js
│   ├── like.models.js
│   ├── playlist.models.js
│   ├── subscription.models.js
│   ├── tweet.models.js
│   ├── user.models.js
│   └── video.models.js
├── routes/               # Express REST route definitions
│   ├── comment.routes.js
│   ├── dashboard.routes.js
│   ├── feed.routes.js
│   ├── healthcheck.routes.js
│   ├── like.routes.js
│   ├── playlist.routes.js
│   ├── subscription.routes.js
│   ├── tweet.routes.js
│   ├── user.routes.js
│   └── video.routes.js
├── utils/                # Reusable engineering utilities
│   ├── ApiError.js              # Standardized HTTP error class
│   ├── ApiResponse.js           # Consistent JSON response envelope
│   ├── asyncHandler.js          # Promise wrapper eliminating try/catch boilerplate
│   ├── cloudinary.js            # Cloudinary upload and deletion helpers
│   ├── redis.js                 # Resilient Redis cache & view buffer client
│   ├── s3.js                    # AWS S3 streaming upload & delete adapter
│   ├── storage.js               # Unified storage facade (Cloudinary | S3)
│   └── viewFlushWorker.js       # 60s background batch flusher (Video.bulkWrite)
├── app.js                # Express app configuration & middleware pipeline
├── constants.js          # Global application constants
└── index.js              # Application entry point & server listener
```

---

## 📡 API Reference

- **🌐 Live Production URL:** `https://twitube-backend-0o2g.onrender.com/api/v1`
- **💻 Local Development URL:** `http://localhost:8000/api/v1`

### 1. Healthcheck
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/healthcheck` | Public | Returns server health and status |

### 2. Authentication & Users
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/users/register` | Public | Register new user with avatar & cover image |
| `POST` | `/users/login` | Public (Rate-limited) | Login user and issue Access & Refresh tokens |
| `POST` | `/users/logout` | Protected | Logout user and clear tokens |
| `POST` | `/users/refresh-token` | Public | Renew expired access token using refresh token |
| `POST` | `/users/change-password` | Protected | Update user password |
| `GET` | `/users/current-user` | Protected | Fetch authenticated user profile |
| `PATCH`| `/users/update-account` | Protected | Update full name and email |
| `PATCH`| `/users/avatar` | Protected | Upload new avatar image to Cloudinary |
| `PATCH`| `/users/cover-image` | Protected | Upload new cover image to Cloudinary |
| `GET` | `/users/c/:username` | Protected | Get channel profile with subscriber stats |
| `GET` | `/users/history` | Protected | Get user watch history with video aggregation |

### 3. Video Management
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/videos` | Public | Search, sort, and paginate videos (`?page=1&limit=10&query=...`) |
| `POST` | `/videos` | Protected | Upload video file and thumbnail via Multer to Storage Adapter |
| `POST` | `/videos/presigned-url` | Protected | Generate 5-minute AWS S3 Presigned PUT URL (MIME-allowlisted) |
| `POST` | `/videos/confirm-upload` | Protected | Save direct-to-S3 uploaded video metadata in MongoDB |
| `GET` | `/videos/:videoId` | Public / Optional Auth | Fetch video details, owner profile, increment views, & append watchHistory |
| `PATCH`| `/videos/:videoId` | Protected | Update title, description, or thumbnail (owner-verified) |
| `DELETE`| `/videos/:videoId` | Protected | Delete video and thumbnail from S3/Cloudinary and DB |
| `PATCH`| `/videos/toggle/publish/:videoId` | Protected | Toggle video public/private visibility |

### 4. Comments
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/comments/:videoId` | Public | Paginated comments for a video with user profiles & likes count |
| `POST` | `/comments/:videoId` | Protected | Add a new comment to a video |
| `PATCH`| `/comments/c/:commentId` | Protected | Edit comment content |
| `DELETE`| `/comments/c/:commentId` | Protected | Delete a comment |

### 5. Likes
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/likes/toggle/v/:videoId` | Protected | Toggle like on a video |
| `POST` | `/likes/toggle/c/:commentId` | Protected | Toggle like on a comment |
| `POST` | `/likes/toggle/t/:tweetId` | Protected | Toggle like on a tweet |
| `GET` | `/likes/videos` | Protected | Get all videos liked by authenticated user |

### 6. Subscriptions
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/subscriptions/c/:channelId` | Protected | Toggle subscribe / unsubscribe to a channel |
| `GET` | `/subscriptions/c/:channelId` | Protected | Get list of subscribers for a channel |
| `GET` | `/subscriptions/u/:subscriberId` | Protected | Get list of channels a user has subscribed to |

### 7. Playlists
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/playlists` | Protected | Create a new playlist |
| `GET` | `/playlists/:playlistId` | Public | Fetch playlist details with populated video documents |
| `GET` | `/playlists/user/:userId` | Public | Fetch all public playlists for a user |
| `PATCH`| `/playlists/:playlistId` | Protected | Update playlist title and description |
| `DELETE`| `/playlists/:playlistId` | Protected | Delete a playlist |
| `PATCH`| `/playlists/add/:videoId/:playlistId` | Protected | Add video to playlist (`$addToSet`) |
| `PATCH`| `/playlists/remove/:videoId/:playlistId`| Protected | Remove video from playlist (`$pull`) |

### 8. Community Tweets
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/tweets` | Protected | Publish a community tweet |
| `GET` | `/tweets/user/:userId` | Public | Fetch user tweets with author profile and like counts |
| `PATCH`| `/tweets/:tweetId` | Protected | Edit tweet content |
| `DELETE`| `/tweets/:tweetId` | Protected | Delete a tweet |

### 9. Creator Dashboard
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/dashboard/stats` | Protected | Creator analytics (Total Views, Subscribers, Videos, Likes) |
| `GET` | `/dashboard/videos` | Protected | Get all uploaded creator videos (published & unpublished drafts) |

### 10. Unified Feed
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/feed` | Protected | Unified chronological timeline (Videos + Tweets) from subscribed channels |
| `GET` | `/feed/explore` | Public | Global discovery timeline mixing Videos + Tweets across all creators |

---

## ⚙️ Environment Variables

Create a `.env` file in the root directory and add the following keys (refer to `.env.sample`):

```env
PORT=8000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net
CORS_ORIGIN=*
ACCESS_TOKEN_SECRET=your_super_secret_access_token_key_here
ACCESS_TOKEN_EXPIRY=1d
REFRESH_TOKEN_SECRET=your_super_secret_refresh_token_key_here
REFRESH_TOKEN_EXPIRY=10d

# Storage Provider Selection (cloudinary | s3)
STORAGE_PROVIDER=cloudinary

# Cloudinary Config
CLOUDINARY_CLOUD_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

# AWS S3 Config (Optional - when STORAGE_PROVIDER=s3)
AWS_REGION=ap-south-1
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
AWS_BUCKET_NAME=your_s3_bucket_name

# Redis Caching & View Buffering (Optional - falls back to MongoDB if omitted)
REDIS_URL=redis://localhost:6379
```

---

## 🛠️ Installation & Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/aiharshh/ovp-backend.git
   cd ovp-backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   ```bash
   cp .env.sample .env
   # Fill in your MongoDB connection string, Redis URL, and Cloudinary/AWS credentials
   ```

4. **Run locally (or with Docker):**
   ```bash
   # Option A: Standard Node dev server
   npm run dev

   # Option B: Production Docker Container
   docker build -t twitube-backend .
   docker run -p 8000:8000 --env-file .env twitube-backend
   ```

5. **Verify the server is running:**
   Visit `http://localhost:8000/api/v1/healthcheck` (or import `ovp-backend.postman_collection.json` into Postman).

---

## 🛡️ Security Best Practices Implemented

- **Password Hashing:** Passwords are never stored in plaintext; salted and hashed with `bcrypt` (10 rounds).
- **HTTP-Only Cookies:** Tokens stored in cookies are flagged `httpOnly: true` and `secure: true` to prevent Cross-Site Scripting (XSS) extraction.
- **Resource Ownership Verification:** Strict authorization gates guarantee that only document owners can update or delete videos, tweets, comments, and playlists.
- **DDoS & Spam Mitigation:** Rate limiting caps burst requests to 100 per 15 minutes, with dedicated limits on authentication routes.
- **Secure File Validation:** Uploads are strictly intercepted, validated, and scrubbed from the local filesystem immediately after Cloudinary CDN ingestion.

---

## 👤 Author

**Harsh Hublikar**  
- GitHub: [@aiharshh](https://github.com/aiharshh)
