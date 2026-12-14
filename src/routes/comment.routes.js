import { Router } from "express";
import {
    addComment,
    updateComment,
    deleteComment,
    getVideoComments,
    addTweetComment,
    getTweetComments
} from "../controllers/comment.controller.js"
import { verifyJWT, optionalVerifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.route("/:videoId")
    .get(optionalVerifyJWT, getVideoComments) // Public - anyone can read
router.route("/t/:tweetId")
    .get(optionalVerifyJWT, getTweetComments);

router.use(verifyJWT); // Must be logged in to comment!

router.route("/:videoId")
    .post(addComment) // must be logged in to post comments

router.route("/t/:tweetId")
    .post(addTweetComment);

router.route("/c/:commentId")
    .patch(updateComment)
    .delete(deleteComment)

export default router;