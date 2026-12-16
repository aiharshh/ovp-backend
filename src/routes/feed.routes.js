import { Router } from "express";
import { getFollowingFeed, getExploreFeed } from "../controllers/feed.controller.js";
import { optionalVerifyJWT, verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

// Public Explore Feed (Videos + Tweets across all creators)
router.route("/explore")
    .get(optionalVerifyJWT, getExploreFeed);
// Proteced Following Feed (Only creators the logged-in user subscribes to)
router.route("/")
    .get(verifyJWT, getFollowingFeed);

export default router;