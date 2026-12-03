import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import { Subscription } from "../models/subscription.models.js";
import { Video } from "../models/video.models.js";
import { Tweet } from "../models/tweet.models.js"

const getFollowingFeed = asyncHandler( async(req, res) => {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;

    const subscriptions = await Subscription.find({ subscriber: req.user._id}).select("channel");
    const channelIds = subscriptions.map((sub) => sub.channel);

    if(channelIds.length === 0) {
        return res
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    {
                        feed: [],
                        page,
                        limit,
                        hasNextPage: false
                    },
                    "Follow creators to see their posts in your feed"
                )
            )
    };
    
    const feedData = await buildUnifiedFeed({
        ownerFilter: {
            owner: {
                $in: channelIds
            }
        },
        page,
        limit
    })
    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                feedData,
                "Following feed fetched successfully"
            )
        )
})

const getExploreFeed = asyncHandler( async(req, res) => {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;

    const feedData = await buildUnifiedFeed({
        ownerFilter: {},
        page,
        limit
    });

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                feedData,
                "Explore feed fetched successfully"
            )
        )
});

export {
    getFollowingFeed,
    getExploreFeed
}