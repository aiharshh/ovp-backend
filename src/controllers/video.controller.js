import mongoose, { isValidObjectId } from "mongoose";
import { Video } from "../models/video.models.js"
import { User } from "../models/user.models.js"
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js"
import { deleteFile, uploadFile } from "../utils/storage.js";
import { setCache, getCache, invalidateCachePattern, bufferVideoView } from "../utils/redis.js";
import { generatePresignedUploadUrl, 
    checkS3ObjectExists, 
    initiateMultipartUpload, 
    getMultipartPartUrl, 
    completeMultipartUpload, 
    abortMultipartUpload 
} from "../utils/s3.js";
import { Comment } from "../models/comment.models.js"
import { Like } from "../models/like.models.js"
import { Playlist } from "../models/playlist.models.js";
import { generateEmbedding } from "../utils/embeddings.js";
import fs from "fs";

const ALLOWED_SORT_FIELDS = new Set(["createdAt", "views", "duration", "title"]);
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Sending ? page = abc gives parseInt("abc") -> NaN(crashes pagination), and ? limit = 99999 lets anyone dump the whole DB.
// Putting raw query straight into $regex allows ReDoS(catastrophic regex backtracking).
// Putting raw sortBy straight into $sort: { [sortBy]: ... } allows sorting by arbitrary internal fields.

const ALLOWED_UPLOAD_FOLDERS = new Set(["twitube", "videos", "thumbnails", "avatars"]);

const isTrustedMediaUrl = (rawUrl, userId) => {
    if (typeof rawUrl !== "string") return false;
    try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol !== "https:") return false; // fake or insecure links

        const allowedHosts = []; // only to our s3 buckets or cloudfront
        if (process.env.AWS_CLOUDFRONT_DOMAIN) {
            allowedHosts.push(process.env.AWS_CLOUDFRONT_DOMAIN.toLowerCase());
        } // rejects links pointing to random websites like "crazy.com"
        if (process.env.AWS_BUCKET_NAME && process.env.AWS_REGION) {
            allowedHosts.push(
                `${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com`.toLowerCase()
            );
        }
        // is it inside user's hallway? Yes. If No then bob could edit alice's video
        if (allowedHosts.length > 0 && !allowedHosts.includes(parsed.hostname.toLowerCase())) {
            return false;
        }
        return !userId || parsed.pathname.includes(`/${userId}/`);
    } catch {
        return false;
    }
};

const getAllVideos = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, query, sortBy, sortType, userId, isShort } = req.query;
    //TODO: get all videos based on query, sort, pagination

    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const parsedLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));

    const normalizedQuery = typeof query === "string" ? query.trim().slice(0, 100) : "";
    const safeSortBy = ALLOWED_SORT_FIELDS.has(sortBy) ? sortBy : "createdAt";
    const safeSortType = sortType === "asc" ? "asc" : "desc";
    const shortFilter = isShort === "true" ? true : isShort === "false" ? false : null;

    // if the junior engineer does 
    // const video = await Video.find(); -> Node.js will attempt to pull all 1,000,000 documents 
    // into server RAM at once. The server CPU spikes to 100%, RAM runs out, and the backend crashes for every user.
    // That is why Pagination is non - negotiable

    // Here we will put redis in, 
    // Redis will be here so we will check the cache first from req.query,
    // Now we will make a dynamic key from all things like page, limit, etc

    const cacheKey = `videos:feed:${parsedPage}:${parsedLimit}:${normalizedQuery || ""}:${safeSortBy || "createdAt"}:${safeSortType || "desc"}:${userId || "all"}:${shortFilter === null ? "all" : shortFilter}`;
    // cacheKey is a string so no need to check if(cacheKey)
    const cachedVideos = await getCache(cacheKey);
    if(cachedVideos){
        return res
            .status(200)
            .json(
                (new ApiResponse
                    (
                        200,
                        cachedVideos,
                        "Videos fetched from Cache"
                    )
                )
            )
    }

    const pipeline = [];
    // If user searched for something, push a search stage!
    // If user filtered by creator, push a creator stage!
    // Push the owner details stage!
    // Push the sort stage!

    if (shortFilter === true) {
        pipeline.push({ $match: { isShort: true } });
    } else if (shortFilter === false) {
        pipeline.push({ $match: { isShort: { $ne: true } } });
    }

    if(userId){
        if (!isValidObjectId(userId)) {
            throw new ApiError(400, "User not found");
        }
        pipeline.push(
            {
                $match: {
                    owner: new mongoose.Types.ObjectId(userId)
                }
            }
        )
    }

    if (normalizedQuery){
        pipeline.push({
            $match : {
                $or: [
                    {
                        title: {
                            $regex: escapeRegex(normalizedQuery),
                            $options: "i"
                        }
                    },
                    {
                        description: {
                            $regex: escapeRegex(normalizedQuery),
                            $options: "i"
                        }
                    }
                ]
            }
        })
    }

    pipeline.push({
        $match: {
            isPublished: true
        }
    });
    // sort it after matching it - looking at our indexes in model files
    pipeline.push({
        $sort: {
            [safeSortBy]: safeSortType === "asc" ? 1 : -1
        }
    });
    pipeline.push({
        $lookup: {
            from: "users",
            localField: "owner",
            foreignField: "_id",
            as: "owner",
            pipeline: [
                {
                    $project: {
                        fullName: 1,
                        username: 1, 
                        avatar: 1
                    }
                }
            ]
        },
        // Remember: $lookup gives an array [ { ... } ]. 
        // $first turns it into a clean single { ... } object!
    });

    pipeline.push({
        $addFields: {
            owner: {
                $first: "$owner"
            }
        }
    })

    const options = {
        page: parsedPage,
        // this converts the "1" from string to number 1 from req.query
        limit: parsedLimit
        // converts string to number
    }

    const videos = await Video.aggregatePaginate(
        Video.aggregate(pipeline),
        // handover to suitcase
        options // tells it which page and how many cards per page
    )

    await setCache(cacheKey, videos, 60);
    
    return res
    .status(200)
    .json(
        new ApiResponse(200, videos, "Videos fetched successfully")
    )
        // {
        //   "docs": [ video1, video2, video3... ],   // The actual videos for this page
        //   "totalDocs": 1000,                       // Total videos in the database
        //   "totalPages": 100,                       // How many pages exist
        //   "page": 1,                               // Current page
        //   "hasNextPage": true,                     // Is there a next page?
        //   "hasPrevPage": false                     // Is there a previous page?
        // }
})

const publishAVideo = asyncHandler( async(req, res)=> {
    // 1. Get title and description
    // 2. The title and description should not be empty
    // 3. Get the video and the thumbnail from req.files from Multer.
    // 4. Validate the fiel exists Locally
    // 5. Upload the video and thumbnail to Cloudinary
    // 6. Get duration from Cloudinary video response
    // 7. Create video document in MongoDB (with owner = req.user._id)
    // 8. Return response
    const { title, description, isShort } = req.body ?? {};

    const videoFileLocalPath = req.files?.videoFile?.[0]?.path;
    const thumbnailFileLocalPath = req.files?.thumbnail?.[0]?.path;

    try{
        if( typeof title !== "string" || !title.trim() || 
            typeof description !== "string" || !description.trim()){
                throw new ApiError(400, "Title and Description are required");
        }

        if (!videoFileLocalPath) {
            throw new ApiError(400, "Video file is required");
        }
        if (!thumbnailFileLocalPath) {
            throw new ApiError(400, "Thumbnail is required");
        }

        const videoFile = await uploadFile(videoFileLocalPath);
        const thumbnail = await uploadFile(thumbnailFileLocalPath);

        if (!videoFile?.url) {
            throw new ApiError(400, "Video upload failed");
        }
        if (!thumbnail?.url) {
            throw new ApiError(400, "Thumbnail upload fail");
        }
        // semantic search!
        const embedding = await generateEmbedding(`${title.trim()}\n${description.trim()}`);

        const video = await Video.create({
            title: title.trim(),
            description: description.trim(),
            duration: videoFile.duration || 0,
            videoFile: videoFile.url,
            thumbnail: thumbnail.url,
            owner: req.user._id,
            isPublished: true,
            isShort: isShort === true || isShort === "true",
            ...(embedding ? { embedding } : {})
        });

        await invalidateCachePattern("videos:feed:*"); // from redis

        return res
            .status(201)
            .json(
                new ApiResponse(201, video, "Video published successfully")
            );
    }
    finally{
        // to avoid temp file leak on disc
        for(const filePath of [videoFileLocalPath, thumbnailFileLocalPath]){
            if(filePath && fs.existsSync(filePath)){
                fs.unlinkSync(filePath);
            }
        }
    }

})

const getVideoById = asyncHandler( async(req, res)=> {
    // 1. Grab videoId from req.params
    // 2. if videoObjectId is not present then 400
    // 3. now to fetch details of the video we will use aggregation pipelines
    //    $lookup for likes - count documents, $lookup owner for lookup
    // 4. turn it into array and use $addFields, 
    // 5. isLiked by user?

    const { videoId } = req.params
    if(!isValidObjectId(videoId)){
        throw new ApiError(400, "Invalid video id")
    }

    const video = await Video.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(videoId)
            }
        },
        {
            $lookup: {
                from: "likes",
                localField: "_id",
                foreignField: "video",
                as: "likes"
            }
        },
        {
            $lookup: {
                from: "users",
                localField: "owner",
                foreignField: "_id",
                as: "owner",
                // pipeline so user doesn't need to make second API call from frontend
                pipeline: [
                    {
                        $lookup: {
                            from: "subscriptions",
                            localField: "_id",
                            foreignField: "channel",
                            as: "subscribers"
                        }
                    },
                    {
                        $addFields: {
                            subscribersCount: { $size: "$subscribers" },
                            isSubscribed: req.user?._id
                                ? { $in: [req.user._id, "$subscribers.subscriber"] }
                                : false
                        }
                    },
                    {
                        $project: {
                            fullName: 1,
                            username: 1,
                            avatar: 1,
                            subscribersCount: 1,
                            isSubscribed: 1
                        }
                    }
                ]
            }
        },
        {
            $addFields: {
                likesCount: {
                    $size: "$likes"
                },
                owner: {
                    $first: "$owner",
                },
                isLiked: {
                    $cond: {
                        if: {
                            $in: [req.user?._id, "$likes.likedBy"]
                        },
                        then: true,
                        else: false
                    }
                }
            }
        },
        {
            $project: {
                likes: 0 // keep every other field just exclude likes
            }
        }
    ]);

    if(!video?.length){
        throw new ApiError(404, "Video doesn't exists");
    }
    // a blunder patched when I found guest can see a private video
    const fetchedVideo = video[0];
    if(!fetchedVideo.isPublished && fetchedVideo.owner?._id?.toString() !== req.user?._id?.toString()){
        throw new ApiError(403, "This video is private!");
    }
    // if owner views his own video then it won't add views and if others watch then views+1
    const isOwner = fetchedVideo.owner?._id?.toString() === req.user?._id?.toString();
    if(!isOwner){
        const viewerKey = req.user?._id?.toString() || req.ip;
        const viewResult = await bufferVideoView(videoId, viewerKey);
        if(viewResult === false){
            await Video.findByIdAndUpdate(videoId, {
                $inc: { views: 1 }
            });
        }
    }

    if(req.user?._id){
        const videoObjectId = new mongoose.Types.ObjectId(videoId);
        // remove if already present so rewatching moves it to the top
        await User.findByIdAndUpdate(req.user._id, {
            $pull: {
                watchHistory: videoObjectId
            }
        });
        // Insert at index 0(newest first) and cap history at 100 videos
        await User.findByIdAndUpdate(req.user._id, {
            $push: {
                watchHistory: {
                    $each: [videoObjectId],
                    $position: 0,
                    $slice: 100
                }
            }
        });
    }

    return res
    .status(200)
    .json(
        new ApiResponse(200, video[0], "Video fetched successfully")
    )

})

const updateVideo = asyncHandler( async(req, res)=> {
    const { videoId } = req.params;
    const thumbnailFileLocalPath = req.file?.path;
    try {
        if(!isValidObjectId(videoId)){
            throw new ApiError(400, "Invalid video Id");
        }
        const video = await Video.findById(videoId);
        if(!video){
            throw new ApiError(404, "Video not found");
        }
        if (video.owner.toString() !== req.user?._id.toString()) {
            throw new ApiError(403, "You are not authorized to update video");
        }
        //TODO: update video details like title, description, thumbnail
        const { title, description } = req.body ?? {};
        // 1. Extract videoId and title and desc from req.params and req.body
        // 2. Validate videoId and title and description are present
        // 3. upload to cloudinary our new thumbnail 
        // 4. Clean old thumbnail
        // 5. run the update Video.findByIdAndUpdate(videoId, {..})
        // 6. return response status
    
        if (typeof title !== "string" || !title.trim()) {
            throw new ApiError(400, "Title is required");
        }
        if (typeof description !== "string" || !description.trim()) {
            throw new ApiError(400, "Description is required");
        }
    
        const updateFields = {
            title: title.trim(),
            description: description.trim()
        };
        
        if (thumbnailFileLocalPath) {
            const thumbnail = await uploadFile(thumbnailFileLocalPath);
            if (!thumbnail?.url) {
                throw new ApiError(400, "Thumbnail upload fail");
            }
            updateFields.thumbnail = thumbnail.url;
        }
    
        const updatedVideoDoc = await Video.findByIdAndUpdate( videoId, {
            $set: updateFields
        },
        { new: true }
        );
    
        if (thumbnailFileLocalPath && video.thumbnail) {
            await deleteFile(video.thumbnail, "image");
        }
    
        await invalidateCachePattern("videos:feed:*"); // from REDIS
    
        return res
            .status(200)
            .json(
                new ApiResponse(200, updatedVideoDoc, "Video details updated successfully")
            );
    } 
    finally {
        if (thumbnailFileLocalPath && fs.existsSync(thumbnailFileLocalPath)) {
            fs.unlinkSync(thumbnailFileLocalPath);
        }
    }
})

const deleteAVideo = asyncHandler( async(req, res)=> {
    // 1. To delete we have to first fetch the video from the database
    // 2. Get the video by findById
    // 3. fetch the details of the videos and it's url in from monogoDb
    // 4. Delete the video from cloudinary and set the url of videoFile to null
    // 5. Delete the title and desceiption and all other details and write it to null
    // 6. 

    const { videoId } = req.params;
    if (!isValidObjectId(videoId)){
        throw new ApiError(400, "Invalid video Id");
    }

    const video = await Video.findById(videoId);
    if(!video){
        throw new ApiError(404, "Video not found");
    }

    if(video.owner.toString() !== req.user?._id.toString()){
        throw new ApiError(403, "You do not have permission to delete the video");
    }

    await deleteFile(video.videoFile, "video");
    await deleteFile(video.thumbnail, "image");

    await Video.findByIdAndDelete(videoId);
    await Promise.all([
        Comment.deleteMany({ video: videoId }),
        Like.deleteMany({ video: videoId }),
        // fix: remove deleted video references from playlists and user watch history during video deletion
        Playlist.updateMany({ videos: videoId }, { $pull: { videos: videoId } }),
        User.updateMany({ watchHistory: videoId }, { $pull: { watchHistory: videoId } })
    ]);

    await invalidateCachePattern("videos:feed:*"); // from redis

    return res
    .status(200)
    .json(
        new ApiResponse(200,
            {}, 
            "Video deleted successfully"
        )
    );

})

const toggleVideoVisibility = asyncHandler( async(req, res) => {
    const { videoId } = req.params;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video Id");
    }

    const video = await Video.findById(videoId);
    if(!video) {
        throw new ApiError(404, "Video not found")
    }

    if(video.owner.toString() !== req.user._id.toString()){
        throw new ApiError(403, "You do not have permission to toggle the visibility");
    }

    // if(video.isPublished){
    //     video.isPublished = false;
    // }
    // else{
    //     video.isPublished = true;
    // }
    video.isPublished = !video.isPublished

    await video.save(
        { validateBeforeSave : false }
    );
    await invalidateCachePattern("videos:feed:*"); // from redis

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            { isPublished: video.isPublished },
            "Video Visibility Toggled"
        )
    )
})

const getPresignedUploadUrl = asyncHandler( async(req, res) => {
    const { fileName, fileType, folder } = req.body ?? {};
    if (typeof fileName !== "string" || !fileName.trim() || typeof fileType !== "string" || !fileType){
        throw new ApiError(400, "FileName or FileType is invalid");
    }
    const ALLOWED_MIME_TYPES = [
        // Allowed Video Formats
        "video/mp4",        // .mp4, .m4v, .m4p
        "video/quicktime",  // .mov
        "video/webm",       // .webm
        "video/x-matroska", // .mkv
        // Allowed Thumbnail Image Formats
        "image/jpeg",       // .jpg, .jpeg
        "image/png",        // .png
        "image/webp"        // .webp
    ];

    if (!ALLOWED_MIME_TYPES.includes(fileType)) {
        throw new ApiError(
            400,
            "Unsupported file format. Allowed: MP4, MOV, WebM, MKV, JPEG, PNG, WebP."
        );
    }

    const safeFolder = ALLOWED_UPLOAD_FOLDERS.has(folder) ? folder : "twitube";
    const scopedFolder = `${safeFolder}/${req.user._id}`;
    const data = await generatePresignedUploadUrl(fileName, fileType, scopedFolder);

    if(!data){
        throw new ApiError(500, "Internal Server Error");
    }
    return res
    .status(200)
    .json(
        new ApiResponse(200, data, "Presigned URL Generated")
    )
})

const confirmDirectVideoUpload = asyncHandler( async(req, res) => {
    const { title, description, videoUrl, thumbnailUrl, duration, isPublished, isShort } = req.body ?? {};
    if( typeof title !== "string" || !title.trim() ||
        typeof description !== "string" || !description.trim()){
            throw new ApiError(400, "Title or Description can't be blank")
    }
    if(!title || !description || !videoUrl || !thumbnailUrl){
        throw new ApiError(400, "Title, Desc, videoUrl or thumbnailUrl Missing")
    }
    if (
        !isTrustedMediaUrl(videoUrl, req.user?._id?.toString()) ||
        !isTrustedMediaUrl(thumbnailUrl, req.user?._id?.toString())
    ) {
        throw new ApiError(400, "Invalid or untrusted media URL");
    }

    // if(!checkS3ObjectExists(videoUrl) || !checkS3ObjectExists(thumbnailUrl)){
    //     throw new ApiError(400, "Uploaded media not found in storage!")
    // }

    const [ videoExists, thumbnailExists] = await Promise.all([
        checkS3ObjectExists(videoUrl),
        checkS3ObjectExists(thumbnailUrl)
    ]);
    if(!videoExists || !thumbnailExists){
        throw new ApiError(400, "Uploaded media not found in storage!")
    }

    const parsedDuration = Number(duration);
    const safeDuration = Number.isFinite(parsedDuration) && parsedDuration >= 0 ? parsedDuration : 0;

    const embedding = await generateEmbedding(`${title.trim()}\n${description.trim()}`);

    const video = await Video.create({
        title: title.trim(),
        description: description.trim(),
        videoFile: videoUrl,
        thumbnail: thumbnailUrl,
        duration: safeDuration || 0,
        owner: req.user?._id,
        isPublished: typeof isPublished === "boolean" ? isPublished : true,
        isShort: typeof isShort === "boolean" ? isShort : false,
        ...(embedding ? { embedding } : {})
    })

    await invalidateCachePattern("videos:feed:*");

    return res
    .status(201)
    .json(
        new ApiResponse(
            201,
            video,
            "Video Published successfully via direct upload"
        )
    )
})

const semanticSearchVideos = asyncHandler( async(req, res) => {
    const normalizedQuery = typeof req.query.query === "string" ? req.query.query.trim().slice(0, 100) : "";
    if (!normalizedQuery) {
        throw new ApiError(400, "Search query is required");
    }
    const parsedLimit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 10));

    const cacheKey = `videos:semantic:${normalizedQuery.toLowerCase()}:${parsedLimit}`;
    const cached = await getCache(cacheKey);
    if (cached) {
        return res.status(200).json(new ApiResponse(200, cached, "Semantic search fetched from cache"));
    }
    let results = [];
    let mode = "keyword-fallback";

    const queryVector = await generateEmbedding(normalizedQuery);
    if (queryVector) {
        try {
            results = await Video.aggregate([
                {
                    $vectorSearch: {
                        index: "video_vector_index",
                        path: "embedding",
                        queryVector,
                        numCandidates: 100,
                        limit: parsedLimit,
                        filter: { isPublished: true }
                    }
                },
                { $addFields: { score: { $meta: "vectorSearchScore" } } },
                {
                    $lookup: {
                        from: "users",
                        localField: "owner",
                        foreignField: "_id",
                        as: "owner",
                        pipeline: [{ $project: { fullName: 1, username: 1, avatar: 1 } }]
                    }
                },
                { $addFields: { owner: { $first: "$owner" } } },
                { $project: { embedding: 0 } }
            ]);
            if (results.length > 0) {
                mode = "semantic";
            }
        } catch (err) {
            console.error("Atlas $vectorSearch failed, falling back to regex:", err.message);
        }
    }

    // Automatic regex fallback if Gemini or $vectorSearch returned nothing
    if (results.length === 0) {
        const safeRegex = escapeRegex(normalizedQuery);
        results = await Video.find({
            isPublished: true,
            $or: [
                { title: { $regex: safeRegex, $options: "i" } },
                { description: { $regex: safeRegex, $options: "i" } }
            ]
        })
            .populate("owner", "fullName username avatar")
            .sort({ createdAt: -1 })
            .limit(parsedLimit)
            .lean();
    }

    const payload = { videos: results, mode };
    await setCache(cacheKey, payload, 60);

    return res.status(200).json(new ApiResponse(200, payload, "Videos searched successfully"));
});

const startMultipartUpload = asyncHandler( async(req, res) => {
    const { fileName, fileType, folder} = req.body ?? {};
    if (typeof fileName !== "string" || !fileName.trim() || typeof fileType !== "string" || !fileType) {
        throw new ApiError(400, "FileName or FileType is invalid");
    }
    const ALLOWED_MIME_TYPES = [
        "video/mp4", "video/quicktime", "video/webm", "video/x-matroska",
        "image/jpeg", "image/png", "image/webp"
    ];
    if (!ALLOWED_MIME_TYPES.includes(fileType)) {
        throw new ApiError(400, "Unsupported file format.");
    }
    const safeFolder = ALLOWED_UPLOAD_FOLDERS.has(folder) ? folder : "videos";
    const scopedFolder = `${safeFolder}/${req.user._id}`;

    const data = await initiateMultipartUpload(fileName, fileType, scopedFolder);
    if(!data){
        throw new ApiError(500, "Failed to Initiate multipart upload")
    }
    return res
        .status(200)
        .json(
            new ApiResponse(200, data, "Multipart upload initiated"
            )
        )
})

const getMultipartChunkUrl = asyncHandler(async (req, res) => {
    const { fileKey, uploadId, partNumber } = req.body ?? {};
    const partNum = Number(partNumber);
    if (
        typeof fileKey !== "string" ||
        !fileKey.includes(`/${req.user._id}/`) ||
        typeof uploadId !== "string" ||
        !uploadId ||
        !Number.isInteger(partNum) ||
        partNum < 1 ||
        partNum > 10000
    ) {
        throw new ApiError(400, "Invalid multipart chunk request");
    }
    const uploadUrl = await getMultipartPartUrl(fileKey, uploadId, partNum);
    if (!uploadUrl) {
        throw new ApiError(500, "Failed to sign part URL");
    }
    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                { uploadUrl },
                "Part URL generated")
            );
})

const finishMultipartUpload = asyncHandler(async (req, res) => {
    const { fileKey, uploadId, parts } = req.body ?? {};
    if (
        typeof fileKey !== "string" ||
        !fileKey.includes(`/${req.user._id}/`) ||
        typeof uploadId !== "string" ||
        !uploadId ||
        !Array.isArray(parts) ||
        parts.length === 0
    ) {
        throw new ApiError(400, "Invalid multipart completion payload");
    }
    const result = await completeMultipartUpload(fileKey, uploadId, parts);
    if (!result) throw new ApiError(500, "Failed to complete multipart upload");

    return res.status(200).json(new ApiResponse(200, { fileKey }, "Multipart upload completed"));
});

const cancelMultipartUpload = asyncHandler(async (req, res) => {
    const { fileKey, uploadId } = req.body ?? {};
    if (
        typeof fileKey !== "string" ||
        !fileKey.includes(`/${req.user._id}/`) ||
        typeof uploadId !== "string" ||
        !uploadId
    ) {
        throw new ApiError(400, "Invalid abort multipart request");
    }
    await abortMultipartUpload(fileKey, uploadId);
    return res.status(200).json(new ApiResponse(200, {}, "Multipart upload aborted"));
});

export {
    publishAVideo,
    getVideoById,
    getAllVideos,
    updateVideo,
    deleteAVideo,
    toggleVideoVisibility,
    getPresignedUploadUrl,
    confirmDirectVideoUpload,
    semanticSearchVideos,
    startMultipartUpload,
    getMultipartChunkUrl,
    finishMultipartUpload,
    cancelMultipartUpload
}
