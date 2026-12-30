import mongoose from "mongoose"
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2"

const videoSchema = new mongoose.Schema({
    videoFile: {
        type: String, // Cloudinary url 
        required: true,
    },
    thumbnail: {
        type: String, // Cloudinary url
        required: true,
    },
    title: {
        type: String, 
        required: true,
    },
    description: {
        type: String,
        required: true,
    },
    duration: {
        type: Number, // Cloudinary url
        required: true,
    },
    views: {
        type: Number,
        default: 0,
    },
    isPublished: {
        type: Boolean,
        default: true,
    },
    isShort: {
        type: Boolean,
        default: false,
        index: true,
    },
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
    },
    embedding: {
        type: [Number],
        select: false // bcz mongoose never send 768 numbers to the frontend in normal queries
    }
}, {timestamps: true})

videoSchema.index({ isPublished: 1, createdAt: -1 });
videoSchema.index({ isPublished: 1, isShort: 1, createdAt: -1 });
videoSchema.index({ owner: 1, isPublished: 1, createdAt: -1 });
videoSchema.index({ isPublished: 1, views: -1 });

videoSchema.plugin(mongooseAggregatePaginate)
//Indexing things so that we get results fetched in O(logN) and not O(n)
// Tokenizes words for fast keyword search.
videoSchema.index({ title: "text", description: "text" });
export const Video = mongoose.model("Video", videoSchema)