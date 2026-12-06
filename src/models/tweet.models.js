import mongoose, { Schema } from "mongoose"

const tweetSchema = new Schema({
    content: {
        type: String, 
        required: true
    },
    owner: {
        type: Schema.Types.ObjectId,
        ref: "User"
    }
}, {timestamps: true})

tweetSchema.index({ owner: 1, createdAt: -1 });

export const Tweet = new mongoose.model("Tweet", tweetSchema)