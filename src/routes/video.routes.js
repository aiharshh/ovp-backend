import { Router } from "express"

import { 
    publishAVideo,
    getVideoById,
    updateVideo,
    getAllVideos,
    deleteAVideo,
    toggleVideoVisibility,
    getPresignedUploadUrl,
    confirmDirectVideoUpload,
    semanticSearchVideos
} from "../controllers/video.controller.js";

import { upload } from "../middlewares/multer.middleware.js";
import { optionalVerifyJWT, verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.route("/")
    .get(getAllVideos)
    .post(
    verifyJWT,
    upload.fields([
        { name: "videoFile", maxCount: 1},
        { name: "thumbnail", maxCount: 1}
    ]),
    publishAVideo
);
router.route("/semantic-search").get(semanticSearchVideos);
router
    .route("/:videoId")
    .get(optionalVerifyJWT, getVideoById)
    .patch(verifyJWT, upload.single("thumbnail"), updateVideo)
    .delete(verifyJWT, deleteAVideo);

router.route("/toggle/publish/:videoId").patch(verifyJWT, toggleVideoVisibility);
router.route("/presigned-url").post(verifyJWT, getPresignedUploadUrl);
router.route("/confirm-upload").post(verifyJWT, confirmDirectVideoUpload);

export default router;