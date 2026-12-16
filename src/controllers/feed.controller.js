import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { Subscription } from "../models/subscription.models.js";
import { Video } from "../models/video.models.js";
import { Tweet } from "../models/tweet.models.js"
import { Like } from "../models/like.models.js"

// MongoDB lives inside video collection ans tweet lives inside tweet collection, 
// We can't run a simple .find() across two different collections at once
// so buildUnifiedFeed fetches from both collections and merges them into one chronological timeline

const buildUnifiedFeed = async ({ ownerFilter = {}, page = 1, limit = 10, cursor, userId=null}) => {
    const parsedCursor = cursor ? new Date(cursor) : null;
    const useCursor = parsedCursor && !Number.isNaN(parsedCursor.getTime());
    // is someone sends cursor=abc it becomes false & falls back to page, if cursor=2026-12-12T10:00:00.000Z into a JavaScript Date.
    // baseFilter - only fetch posts older than the last post the user saw

    const baseFilter = useCursor
        ? { ...ownerFilter, createdAt: { $lt: parsedCursor } }
        : ownerFilter;

    // With cursor: only fetch (limit + 1) items! Without cursor: fallback to page * limit
    const fetchLimit = useCursor ? limit + 1 : limit * page;
    // limit + 1 because if mergedFeed.length > 10 it means hasNextPage = true

    // Promise.all fetches all video and tweet quer at the exact time in parallel
    // 30ms + 30ms = 60ms, but in parallel so both fetches in 30ms
    // ...ownerFilter: Unpaacks whatever filter you passed in {} for explore, {owner: {$in: channelIds}}
    const [ videos, tweets ] = await Promise.all([
        Video.find({ ...baseFilter, isPublished: true})
        // replaces the creator's raw ID with their name, username and avatar pic
            .populate("owner", "fullName username avatar")
            .sort({ createdAt: -1})
            .limit(fetchLimit)
            //.lean() -Normally mongoose wraps every result in a heavy class with .save() 
            //.validate(), etc. returns plain, lightweight JS objects - 3x - 5x faster
            .lean(),
        Tweet.find(baseFilter)
            .populate("owner", "fullName username avatar")
            .sort({ createdAt: -1 })
            .limit(fetchLimit)
            .lean()
    ]);

    const mergedFeed = [
        ...videos.map((video) => ({
            ...video, type: "video"
        })),
        ...tweets.map((tweet) => ({
            ...tweet, type: "tweet"
        }))
    ].sort((a,b) => new Date(b.createdAt) -  new Date(a.createdAt));

    const startIndex = useCursor ? 0 : (page - 1) * limit;
    const paginatedFeed = mergedFeed.slice(startIndex, startIndex + limit);
    // Lines 57–58: Split the 10 items on this page into videoIds and tweetIds.
    const videoIds = paginatedFeed.filter((x) => x.type === "video").map((x) => x._id);
    const tweetIds = paginatedFeed.filter((x) => x.type === "tweet").map((x) => x._id);
    // Lines 60–76 (Promise.all): Run 3 fast DB queries in parallel only for those 10 IDs: Count likes per video (videoCounts) // Count likes per tweet(tweetCounts) // If logged in (userId), check which of those 10 items this user liked(userLikes).
    const [videoCounts, tweetCounts, userLikes] = await Promise.all([
        videoIds.length
            ? Like.aggregate([{ $match: { video: { $in: videoIds } } }, { $group: { _id: "$video", count: { $sum: 1 } } }])
            : [],
        tweetIds.length
            ? Like.aggregate([{ $match: { tweet: { $in: tweetIds } } }, { $group: { _id: "$tweet", count: { $sum: 1 } } }])
            : [],
        userId && (videoIds.length || tweetIds.length)
            ? Like.find({
                likedBy: userId,
                $or: [
                    ...(videoIds.length ? [{ video: { $in: videoIds } }] : []),
                    ...(tweetIds.length ? [{ tweet: { $in: tweetIds } }] : [])
                ]
            }).select("video tweet").lean()
            : []
    ]);
    // Lines 78–81 (Map & Set): Put counts in a Map (id -> count) and your liked IDs in a Set for instant O(1) lookups.
    const vCountMap = new Map(videoCounts.map((c) => [c._id.toString(), c.count]));
    const tCountMap = new Map(tweetCounts.map((c) => [c._id.toString(), c.count]));
    const likedVideosSet = new Set(userLikes.filter((l) => l.video).map((l) => l.video.toString()));
    const likedTweetsSet = new Set(userLikes.filter((l) => l.tweet).map((l) => l.tweet.toString()));
    // Lines 83–88: Copy each item and attach { likesCount, isLiked } !
    const enrichedFeed = paginatedFeed.map((item) => {
        const idStr = item._id.toString();
        return item.type === "video"
            ? { ...item, likesCount: vCountMap.get(idStr) || 0, isLiked: likedVideosSet.has(idStr) }
            : { ...item, likesCount: tCountMap.get(idStr) || 0, isLiked: likedTweetsSet.has(idStr) };
    });

    const hasNextPage = mergedFeed.length > startIndex + limit;
    const nextCursor = hasNextPage && paginatedFeed.length > 0
        ? paginatedFeed[paginatedFeed.length - 1].createdAt
        : null;

    return{
        feed: enrichedFeed,
        page: useCursor ? null : page,
        limit,
        hasNextPage,
        nextCursor
    };
};

const getFollowingFeed = asyncHandler( async(req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    // to prevent negative limit * page
    const cursor = typeof req.query.cursor === "string" ? req.query.cursor : undefined;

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
                        hasNextPage: false,
                        nextCursor: null,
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
        limit,
        cursor,
        userId: req.user?._id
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
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));

    const cursor = typeof req.query.cursor === "string" ? req.query.cursor : undefined;

    const feedData = await buildUnifiedFeed({
        ownerFilter: {},
        page,
        limit,
        cursor,
        userId: req.user?._id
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