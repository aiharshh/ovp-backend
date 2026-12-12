import mongoose, { Schema } from "mongoose"

const likeSchema = mongoose.Schema({
    video: {
        type: Schema.Types.ObjectId,
        ref: "Video"
    },
    comment: {
        type: Schema.Types.ObjectId,
        ref: "Comment"
    },
    tweet: {
        type: Schema.Types.ObjectId,
        ref: "Tweet"
    },
    likedBy: {
        type: Schema.Types.ObjectId,
        ref: "User"
    },

}, {timestamps: true})

// If a user double-clicks the Like button really fast (sending 2 requests at the same millisecond), both Like.findOne(...) checks can see "no like yet" and insert 2 duplicate Like docs for the same video/comment/tweet!
// Hence we use partialFilterExpression
// When you like a comment, video is empty (null). When you like a second comment, video is also empty (null).
// A normal unique: true index on(likedBy, video) would crash on that 2nd comment like, yelling "Duplicate (Harsh, null)!"
// partialFilterExpression: { video: { $exists: true } } tells MongoDB: "Only check uniqueness on (likedBy, video) for rows where video actually exists!"
// Single-field indexes for fast $lookup counts by target
likeSchema.index(
    { likedBy: 1, video: 1 },
    { unique: true, partialFilterExpression: { video: { $exists: true } } }
);
likeSchema.index(
    { likedBy: 1, comment: 1 },
    { unique: true, partialFilterExpression: { comment: { $exists: true } } }
);
likeSchema.index(
    { likedBy: 1, tweet: 1 },
    { unique: true, partialFilterExpression: { tweet: { $exists: true } } }
);

export const Like = mongoose.model("Like", likeSchema)