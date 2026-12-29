import express from "express"
import cors from "cors"
import cookieParser from "cookie-parser"
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { ApiError } from "./utils/ApiError.js";

const app = express()

// This tells attackers your exact server framework! 
// The package helmet sets 15 + secure HTTP headers(hiding X - Powered - By
// 1. Security Headers & CORS
app.use(helmet());
// * fails in browsers when credentials: true (cookies) is on. Splitting by , lets .env hold multiple allowed origins cleanly.
const allowedOrigins = (process.env.CORS_ORIGIN || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin(origin, cb) {
        if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
        return cb(new ApiError(403, "Origin not allowed by CORS"));
    },
    credentials: true
}));

// 2. Request parsers
app.use(express.json({limit: "16kb"}))
app.use(express.urlencoded({extended: true, limit: "16kb"}))
// app.use(express.static("public"))
app.use(cookieParser())

app.set("trust proxy", 1);
import healthcheckRouter from "./routes/healthcheck.routes.js"

// Mount healthcheck BEFORE rate limiter so cloud uptime pings are never blocked with 429
app.use("/api/v1/healthcheck", healthcheckRouter)

// 3. General rate limiter for all API roues
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes 
    max: 300, // Limit each IP to 300 requests per window - only 300 attempts
    message: {
        statusCode: 429,
        success: false,
        message: "Too many requests, please try again after 15 minutes"
    },
    standardHeaders: true, // Return rate limit info in the 'RateLimit-*' headers
    legacyHeaders: false, // disable the 'X-RateLimit-*' headers
});
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    skipSuccessfulRequests: true,
    message: {
        statusCode: 429,
        success: false,
        message: "Too many failed login attempts, please try again in 15 minutes"
    }
});

const authActionLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: {
        statusCode: 429,
        success: false,
        message: "Too many authentication attempts, please try again in 15 minutes"
    },
    standardHeaders: true,
    legacyHeaders: false
});

app.use("/api/v1", apiLimiter);
app.use("/api/v1/users/login", loginLimiter);
app.use("/api/v1/users/register", authActionLimiter);
app.use("/api/v1/users/google", authActionLimiter);
app.use("/api/v1/users/forgot-password", authActionLimiter);
app.use("/api/v1/users/reset-password", authActionLimiter);

// 4. routes import 
import userRouter from "./routes/user.routes.js"
import videoRouter from "./routes/video.routes.js"
import subscriptionRouter from "./routes/subscription.routes.js"
import likeRouter from "./routes/like.routes.js"
import commentRouter from "./routes/comment.routes.js"
import tweetRouter from "./routes/tweet.routes.js"
import playlistRouter from "./routes/playlist.routes.js"
import dashboardRouter from "./routes/dashboard.routes.js"
import feedRouter from "./routes/feed.routes.js"

//5.  routes declaration
app.use("/api/v1/users", userRouter) 
// http://localhost:8000/api/v1/users/register -> register is in user.routes.js 
app.use("/api/v1/videos", videoRouter)
app.use("/api/v1/subscriptions", subscriptionRouter)
app.use("/api/v1/likes", likeRouter)
app.use("/api/v1/comments", commentRouter)
app.use("/api/v1/tweets", tweetRouter)
app.use("/api/v1/playlists", playlistRouter)
app.use("/api/v1/dashboard", dashboardRouter)
app.use("/api/v1/feed", feedRouter)

// 5.5 
app.use("/api", (req, res) => {
    res.status(404).json({
        statusCode: 404,
        success: false,
        message: `Route not found: ${req.originalUrl}`
    });
});


// 6. Global Error Handling Middleware - always at end
app.use((err, req, res, next) => {
    let statusCode = err.statusCode || 500;
    let message = err.message || "Internal Server Error";

    // Map MongoDB Duplicate Key error (E11000) to 409 Conflict
    if(err.code === 11000) {
        statusCode = 409;
        const field = Object.keys(err.keyPattern || {})[0] || "field";
        message = `Duplicate value for ${field}`;
    }
    // this helps us see where it actually failed.
    if (!(err instanceof ApiError) && err.code !== 11000 && process.env.NODE_ENV === "production") {
        message = "Internal Server Error";
    }

    return res
        .status(statusCode)
        .json({
            statusCode,
            data: null,
            message,
            success: false,
            errors: err.errors || []
        });
});

export { app }