import mongoose from "mongoose"
import jwt from "jsonwebtoken"
import bcrypt from "bcrypt"


const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        index: true, // Easily Searchable
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
    },
    fullName: {
        type: String,
        required: true,
        trim: true,
        index: true,
    },
    avatar: {
        type: String, // colodinary url
        required: true,
    },
    coverImage: {
        type: String, // colodinary url
    },
    watchHistory: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Video",
        }
    ],
    password: {
        type: String,
        required: [function () {
            return !this.googleId;
        }, "Password is Required"]
    },
        googleId: {
        type: String,
        unique: true,
        sparse: true, // sparse: true? Normal email/password users won't have a googleId. In MongoDB, a plain unique: true index treats missing/null values as duplicates, so the 2nd normal signup would crash with E11000 duplicate key! sparse: true tells MongoDB to only enforce uniqueness on documents that actually have googleId.
    },
        resetPasswordToken: {
        type: String,
    },
    resetPasswordExpiry: {
        type: Date,
    },
    refreshTokens: [
        {
            type: String
        }
    ] // array because if a user logins from mobile then logins from laptop so it doesn't logout him

}, { timestamps: true })

userSchema.pre('save', async function(next) {
    if(!this.isModified("password") || !this.password) return; // not modified password
    this.password = await bcrypt.hash(this.password, 10)
})

userSchema.methods.isPasswordCorrect = async function(password){
    if(!this.password) return false;
    return await bcrypt.compare(password, this.password)
    // bcrypt.compare(input, undefined) throws an error instead of returning false. Guarding it ensures that if a Google-only user accidentally tries the password form, they get a clean 401 Invalid User Credentials instead of a 500 crash.
}


userSchema.methods.generateAccessToken = function(){
    return jwt.sign(
        {
            _id: this._id,
            email: this.email,
            username: this.username,
            fullName: this.fullName
        },
        process.env.ACCESS_TOKEN_SECRET,
        {
            expiresIn: process.env.ACCESS_TOKEN_EXPIRY
        }
    )
}

userSchema.methods.generateRefreshToken = function () {
    return jwt.sign(
        {
            _id: this._id
        },
        process.env.REFRESH_TOKEN_SECRET,
        {
            expiresIn: process.env.REFRESH_TOKEN_EXPIRY
        }
    )
}


export const User = mongoose.model("User", userSchema)