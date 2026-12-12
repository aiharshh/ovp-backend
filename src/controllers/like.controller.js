import mongoose, { isValidObjectId } from "mongoose";
import { Like } from "../models/like.models.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { Video } from "../models/video.models.js";
import { Comment } from "../models/comment.models.js";
import { Tweet } from "../models/tweet.models.js";

const toggleLikeOnTarget = async (res, userId, targetFilter, label) => {
    const existing = await Like.findOne({ likedBy: userId, ...targetFilter });
    // ...targetFilter is spread operator, which unpacks the comment: commendId or tweet: tweetId
    if (existing) {
        await Like.findByIdAndDelete(existing._id);
    } 
    else {
        await Like.create({ likedBy: userId, ...targetFilter });
    }
    return res
        .status(200)
        .json(
            new ApiResponse(
                200, 
                { liked : !existing },
                existing ? `Unliked ${label} successfully` : `Liked ${label} successfully`)
        );
};

// const toggleVideoLike = asyncHandler( async(req, res) => {

//     const { videoId } = req.params;
//     if(!isValidObjectId(videoId)){
//         throw new ApiError(400, "Video not found");
//     }
//     const existing = await Like.findOne({
//         likedBy: req.user._id,
//         video: videoId
//     })
//     // if Like exists unlike it
//     if(existing){
//         await Like.findByIdAndDelete(existing._id);
//     }
//     // if Like doesn't exists then add like
//     else{
//         await Like.create({
//             likedBy: req.user?._id,
//             video: videoId
//         })
//     }

//     return res
//     .status(200)
//     .json(
//         new ApiResponse(
//             200,
//             {},
//             existing ? "Unliked the video" : "Liked the video"
//         )
//     )

// })

const toggleVideoLike = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid Video Id");
    }
    if(!(await Video.findById(videoId))){
        throw new ApiError(404, "Video not found");
    }
    return toggleLikeOnTarget(
        res,
        req.user._id,
        { video: videoId },
        "video"
    );
});

const toggleCommentLike = asyncHandler( async(req, res)=> {
    const {commentId} = req.params;

    if(!isValidObjectId(commentId)){
        throw new ApiError(400, "Invalid Comment Id")
    }
    if (!(await Comment.findById(commentId))) {
        throw new ApiError(404, "Comment not found");
    }
    return toggleLikeOnTarget(
        res,
        req.user._id,
        { comment: commentId },
        "comment"
    );
})

const toggleTweetLike = asyncHandler(async (req, res) => {
    const { tweetId } = req.params;

    if (!isValidObjectId(tweetId)) {
        throw new ApiError(400, "Invalid Tweet Id")
    }
    if (!(await Tweet.findById(tweetId))) {
        throw new ApiError(404, "Tweet not found");
    }
    return toggleLikeOnTarget(
        res,
        req.user._id,
        { tweet: tweetId },
        "tweet"
    );
})

const getLikedVideos = asyncHandler( async(req, res) => {
    const likedVideos = await Like.aggregate([
        {
            $match: {
                likedBy: new mongoose.Types.ObjectId(req.user._id),
                video: {
                    $exists: true
                }
            }
        },
        {
            $lookup: {
                from: "videos",
                localField: "video",
                foreignField: "_id",
                as: "likedVideo",
                pipeline: [
                    {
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
                        }
                    },
                    {
                        $addFields: {
                            owner: {
                                $first: "$owner"
                            }
                        }
                    }
                ]
            }
        },
        {
            $addFields:{
                likedVideo: {
                    $first: "$likedVideo"
                }
            }
        },
        {
            $match: {
                likedVideo: {
                    $ne: null // $ne = not equal
                }
            }
        }
    ]);
    return res
    .status(200)
    .json(
        new ApiResponse(200, likedVideos, "Liked videos fetched successfully")
    )
})

export {
    toggleVideoLike,
    toggleCommentLike,
    toggleTweetLike,
    getLikedVideos
}