import mongoose, { isValidObjectId } from "mongoose";
import { Comment } from "../models/comment.models.js"
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { Video } from "../models/video.models.js";
import { Like } from "../models/like.models.js";
import { Tweet } from "../models/tweet.models.js";

const addComment = asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }
    const video = await Video.findById(videoId);
    if (!video) {
        throw new ApiError(404, "Video not found");
    }
    if (!video.isPublished && video.owner?.toString() !== req.user?._id?.toString()) {
        throw new ApiError(403, "Cannot comment on a private video");
    }
    const { content } = req.body ?? {};
    if (typeof content !== "string" || !content.trim()) {
        throw new ApiError(400, "Comment content cannot be empty!");
    }

    // Creates the comment on THIS video:
    const comment = await Comment.create({
        content: content.trim(),
        video: videoId,
        owner: req.user._id
    });

    return res
        .status(201)
        .json(new ApiResponse(201, comment, "Comment added successfully"));
});

const addTweetComment = asyncHandler(async (req, res) => {
    const { tweetId } = req.params;
    if (!isValidObjectId(tweetId)) {
        throw new ApiError(400, "Invalid tweet ID");
    }
    const tweet = await Tweet.findById(tweetId);
    if(!tweet){
        throw new ApiError(404, "Tweet not found");
    }
    const { content } = req.body ?? {};
    if (typeof content !== "string" || !content.trim()) {
        throw new ApiError(400, "Comment content cannot be empty!");
    }
    
    const comment = await Comment.create({
        content: content.trim(),
        tweet: tweetId,
        owner: req.user._id
    });

    return res
        .status(201)
        .json(new ApiResponse(201, comment, "Comment added successfully"));
});

const updateComment = asyncHandler( async(req, res) => {
    const { commentId } = req.params;
    if(!isValidObjectId(commentId)){
        throw new ApiError(400, "Comment Id invalid");
    }
    // 1. Get the videoId and check if it's valid object id
    // 2. Check if the comment on the video id is of that user
    // 3. Check if comment already exists in mongoDB (take id)
    // 4. Edit that comment if commment id exists

    const { content } = req.body ?? {};

    if (typeof content !== "string" || !content.trim()) {
        throw new ApiError(400, "Comment content cannot be empty!");
    }

    const comment = await Comment.findById(commentId);

    if(!comment){
        throw new ApiError(404, "Comment not found");
    }

    if(comment.owner.toString() !== req.user?._id.toString()){
        throw new ApiError(403, "You are not authorized to update this comment");
    }
    
    comment.content = content.trim();
    await comment.save({
        validateBeforeSave: false
    })
    
    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            comment,
            "Comment updated successfully"
        )
    )
})

const deleteComment = asyncHandler(async(req, res) => {
    const { commentId } = req.params;
    if(!isValidObjectId(commentId)){
        throw new ApiError(400, "Comment Id Invalid");
    }

    const comment = await Comment.findById(commentId);

    if (!comment) {
        throw new ApiError(404, "Comment not found");
    }

    const isCommentOwner = comment.owner.toString() === req.user?._id.toString();
    const video = comment.video ? await Video.findById(comment.video) : null;
    const isVideoOwner = video?.owner?.toString() === req.user?._id.toString();

    if (!isCommentOwner && !isVideoOwner) {
        throw new ApiError(403, "Unauthorised to delete this comment");
    }

    await Promise.all([
        Comment.findByIdAndDelete(commentId),
        Like.deleteMany({ comment: commentId })
    ]);
    
    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            comment,
            "Comment deleted successfully!")
    )
})

const getVideoComments = asyncHandler( async(req, res) => {
    const { videoId } = req.params;
    const { page = 1, limit = 10 } = req.query;
    // 1. We will fetch the video's details
    // 2. We will fetch all the videos 
    // 3. we will match all the user who commented on that video
    // 4. Then we will lookup owner from users, owner, foreignField: _id, as owner of the comment
    // 5. Then we will project fullname, avatar and name of user.
    // 6. We will also fetch the comment's like
    // 7. and finally addFields of likeCount
    // 8. Now aggregatePaginate on it 

    if(!isValidObjectId(videoId)){
        throw new ApiError(400, "Video not found")
    }
    const video = await Video.findById(videoId);
    if(!video){
        throw new ApiError(404, "Video not found");
    }
    if(!video.isPublished && video.owner?.toString() !== req.user?._id?.toString()){
        throw new ApiError(403, "Cannot view comments on a private video");
    }
    const commentsAggregate = Comment.aggregate([
        // 1. Match comments for this video
        {
            $match: {
                video: new mongoose.Types.ObjectId(videoId)
            }
        },
        // 2. Lookup the commenter's profile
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
        // 3. Lookup likes on each comment
        {
            $lookup: {
                from: "likes",
                localField: "_id",
                foreignField: "comment",
                as: "likes"
            }
        },
        // 4. Flatten the owne and like count
        {
            $addFields: {
                owner: {
                    $first: "$owner"
                },
                likesCount: {
                    $size: "$likes"
                },
                isLiked: req.user?._id
                    ? { $in: [req.user._id, "$likes.likedBy"] }
                    : false
            }
        },
        {
            $project: { likes: 0 }
        },
        // 5. Newest comments first
        {
            $sort: {
                createdAt: -1
            }
        }
    ]);

    const options = {
        page: Math.max(1, parseInt(page, 10) || 1),
        limit: Math.min(50, Math.max(1, parseInt(limit, 10) || 10))
    };

    const comments = await Comment.aggregatePaginate(commentsAggregate, options);

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            comments,
            "Comments fetched successfully"
        )
    )
})

const getTweetComments = asyncHandler(async (req, res) => {
    const { tweetId } = req.params;
    const { page = 1, limit = 10 } = req.query;

    if (!isValidObjectId(tweetId)) {
        throw new ApiError(400, "Invalid tweet ID");
    }
    const tweet = await Tweet.findById(tweetId);
    if (!tweet) {
        throw new ApiError(404, "Tweet not found");
    }

    const commentsAggregate = Comment.aggregate([
        { $match: { tweet: new mongoose.Types.ObjectId(tweetId) } },
        {
            $lookup: {
                from: "users",
                localField: "owner",
                foreignField: "_id",
                as: "owner",
                pipeline: [{ $project: { fullName: 1, username: 1, avatar: 1 } }]
            }
        },
        {
            $lookup: {
                from: "likes",
                localField: "_id",
                foreignField: "comment",
                as: "likes"
            }
        },
        {
            $addFields: {
                owner: { $first: "$owner" },
                likesCount: { $size: "$likes" },
                isLiked: req.user?._id
                    ? { $in: [req.user._id, "$likes.likedBy"] }
                    : false
            }
        },
        { $project: { likes: 0 } },
        { $sort: { createdAt: -1 } }
    ]);

    const options = {
        page: Math.max(1, parseInt(page, 10) || 1),
        limit: Math.min(50, Math.max(1, parseInt(limit, 10) || 10))
    };

    const comments = await Comment.aggregatePaginate(commentsAggregate, options);
    return res.status(200).json(new ApiResponse(200, comments, "Tweet comments fetched successfully"));
});

export {
    addComment,
    updateComment,
    deleteComment,
    getVideoComments,
    addTweetComment,
    getTweetComments
}