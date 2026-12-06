import mongoose, { isValidObjectId } from "mongoose";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { Video } from "../models/video.models.js";
import { Subscription } from "../models/subscription.models.js";
import { Like } from "../models/like.models.js";

const getChannelStats = asyncHandler( async(req, res) => {
    if(!req.user?._id){
        throw new ApiError(400, "User not found")
    }

    const totalSubscribers = await Subscription.countDocuments({
        channel: req.user._id
    })

    const videoStats = await Video.aggregate([
        {
            $match: {
                owner: new mongoose.Types.ObjectId(req.user?._id)
            }
        },
        {
            $group: {
                _id: null,
                totalVideos: {
                    $sum: 1
                },
                totalViews: {
                    $sum: "$views"
                }
            }
        }
    ])


    // const totalLikes = await Like.aggregate([
    //     {
    //         $lookup: {
    //             from: "videos",
    //             localField: "video",
    //             foreignField: "_id",
    //             as: "videoInfo"
    //         }
    //     },
    //     {
    //         $unwind: "$videoInfo"
    //     },
    //     {
    //         $match: {
    //             "videoInfo.owner": new mongoose.Types.ObjectId(req.user._id)
    //         }
    //     },
    //     {
    //         $count: "totalLikes"
    //     }
    // ])

    const likeStats = await Video.aggregate([
        {
            $match: {
                owner: new mongoose.Types.ObjectId(req.user._id)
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
            $group: {
                _id: null,
                totalLikes: {
                    $sum: {
                        $size: "$likes"
                    }
                }
            }
        }
    ]);

    const channelStats = {
        totalSubscribers,
        totalVideos: videoStats[0]?.totalVideos || 0,
        totalViews: videoStats[0]?.totalViews || 0,
        totalLikes: likeStats[0]?.totalLikes || 0
    };

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                channelStats,
                "Channel stats fetched successfully"
            )
        );
})

const getChannelVideos = asyncHandler( async(req, res) => {
    const videos = await Video.find({
        owner: req.user?._id
    })
    .sort({
        createdAt: -1
    });

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                videos,
                "Channel videos fetched successfully!"
            )
        )
})

export {
    getChannelStats,
    getChannelVideos
}