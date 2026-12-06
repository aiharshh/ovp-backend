import mongoose, { Schema } from "mongoose"

const playlistSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: true
    },

    videos: [{
            type: Schema.Types.ObjectId,
            ref: "Video"
        }
    ],
    owner: {
        type: Schema.Types.ObjectId,
        ref: "User"
    },

}, { timestamps: true })

playlistSchema.index({ owner: 1 });

export const Playlist = new mongoose.model("Playlist", playlistSchema);