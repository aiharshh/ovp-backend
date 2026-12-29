import { asyncHandler } from '../utils/asyncHandler.js'
import { ApiError } from '../utils/ApiError.js'
import { User } from '../models/user.models.js'
import { uploadFile, deleteFile } from '../utils/storage.js'
import { ApiResponse } from '../utils/ApiResponse.js'
import jwt from "jsonwebtoken";
import mongoose, { isValidObjectId } from 'mongoose';
import fs from "fs";
import crypto from "crypto";
import { sendEmail } from "../utils/mailer.js";
import { OAuth2Client } from "google-auth-library";

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// every regex has a built in .test function which simply returns true/false

const generateAccessAndRefreshTokens = async (userId, previousToken = null) => {
    try {
        const user = await User.findById(userId);
        const accessToken = user.generateAccessToken();
        const refreshToken = user.generateRefreshToken();

        const existingTokens = Array.isArray(user.refreshTokens) ? user.refreshTokens : [];
        const filteredTokens = previousToken ? 
            existingTokens.filter((t) => t !== hashToken(previousToken)) : existingTokens;

        user.refreshTokens = [...filteredTokens.slice(-4),
            hashToken(refreshToken)];

        await user.save({ validateBeforeSave: false })

        return { accessToken, refreshToken };

    } catch {
        throw new ApiError(500, "Something went wrong while generating refresh and access token");
    }
}

const registerUser = asyncHandler(async (req, res) => {
    // res.status(200).json({
    //     message: "ok"
    // })

    // get user details from frontend (postman)
    // validation - not empty
    // check if user already exists - email, username, 
    // check for images, check for avatar
    // upload them to cloudinary, avatar
    // create user object - create entry in DB
    // remove password and refresh token field from response
    // check for user creation
    // return res

    const { fullName, email, username, password } = req.body ?? {}
    // console.log("email: ", email);

    // console.log(req.body);

    // Validation
    // if(fullName === ""){
    //     throw new ApiError(400, "Full Name is Required")
    // }
    const avatarLocalPath = req.files?.avatar?.[0]?.path;
    const coverImageLocalPath =
        req.files && Array.isArray(req.files.coverImage) && req.files.coverImage.length > 0
            ? req.files.coverImage[0].path
            : undefined;

    try {
        // 1. Block non-strings (like email[$ne]=x) and empty strings
        if (
            [fullName, email, username, password].some((field) => 
                typeof field !== "string" || field.trim() === ""
            )
        ) {
            throw new ApiError(400, "All Fields are Required");
        }
        // 2. Normalize before querying so "Harsh@..." matches "harsh@..."
        const normalizedEmail = email.trim().toLowerCase();
        const normalizedUsername = username.trim().toLowerCase();

        if(!EMAIL_REGEX.test(normalizedEmail)){
            throw new ApiError(400, "Invalid email format");
        }
        if(password.length < 8) {
            throw new ApiError(400, "Password must be at least 8 characters long");
        }
        // check if user exists
        const existedUser = await User.findOne({
            $or: [{ username: normalizedUsername }, { email: normalizedEmail }]
        });
        if (existedUser) {
            throw new ApiError(409, "User with email or username already exists");
        }
    
        // check for images or avatar

        if (!avatarLocalPath) {
            throw new ApiError(400, "Avatar file is required")
        }
    
        // check if uploaded on cloudinary
    
        const avatar = await uploadFile(avatarLocalPath)
        const coverImage = coverImageLocalPath ? await uploadFile(coverImageLocalPath) : null;
    
        if (!avatar?.url) {
            throw new ApiError(400, "Avatar Required")
        }
    
        const user = await User.create({
            fullName: fullName.trim(),
            avatar: avatar.url,
            coverImage: coverImage?.url || "",
            email: normalizedEmail,
            password,
            username: normalizedUsername
        });
        // create user object and remove password and refresh token field
        const createdUser = await User.findById(user._id).select(
            "-password -refreshTokens"
        )
        // check user creation
        if (!createdUser) {
            throw new ApiError(500, "Something went wrong while registering User")
        }
        // return response
        return res.status(201).json(
            new ApiResponse(201, createdUser, "User Registered Successfully")
        )
    } finally {
        // Always delete temp files even if validation or duplicate check threw an error
        for (const filePath of [avatarLocalPath, coverImageLocalPath]) {
            if (filePath && fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }
    }
})

const loginUser = asyncHandler(async (req, res) => {
    // Data from req body
    // username or email and password inputs from user
    // find the user in database - fetch the username/email and password
    // validate the data - password match
    // if password matches then access and refresh token
    // send cookie

    const { email, username, password } = req.body ?? {};
    // if (!(username || email)) {
    //     throw new ApiError(400, "username or email is required")
    // }
    const hasEmail = typeof email === "string" && email.trim() !== "";
    const hasUsername = typeof username === "string" && username.trim() !== "";

    if (!(hasEmail || hasUsername) || typeof password !== "string" || password === "") {
        throw new ApiError(400, "username or email and password are required");
    }

    const orClauses = [];
    if (hasEmail) orClauses.push({ email: email.trim().toLowerCase() });
    if (hasUsername) orClauses.push({ username: username.trim().toLowerCase() });

    const user = await User.findOne({
        $or: orClauses
    })

    if (!user) {
        throw new ApiError(404, "User not found")
    }

    const isPasswordValid = await user.isPasswordCorrect(password)
    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid User Credentials")
    }

    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user._id)

    const loggedInUser = await User.findById(user._id).select(" -password -refreshTokens ")

    const options = {
        httpOnly: true,
        secure: true,
        sameSite: "none"
    };

    return res.status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json(
            new ApiResponse(
                200,
                {
                    user: loggedInUser, accessToken, refreshToken
                },
                "User logged in successfully"
            )
        )
})

const googleLogin = asyncHandler( async(req, res) => {
    const { credential } = req.body ?? {};
    // credential is a JWT signed by google's private key in user's browser
    if(!credential || typeof credential !== "string"){
        throw new ApiError(400, "Google credential is required")
    }
    if(!process.env.GOOGLE_CLIENT_ID){
        throw new ApiError(500, "Google OAuth is not configured")
    }
    let payload;
    try{
        // was this token actually signed by google
        // expiry is he token still fresh (not expired)
        // audience - was this token issues epecifically for your twitube GOOGLE_CLIENT_ID and not stolen from another app
        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        payload = ticket.getPayload();
    } catch{
        throw new ApiError(401, "Invalid or expired Google Token");
    }

    if(!payload?.email || !payload.email_verified){
        // Security gate: ensures Google confirmed the user actually owns that email. Without this, an attacker with an unverified email could claim an existing account.
        throw new ApiError(401, "Google email is not verified");
    }

    const email = payload.email.toLowerCase();
    const googleId = payload.sub; // sub ("subject") is Google's permanent unique ID for that user. Even if the person changes their Gmail address or display name later, sub never changes.
    // looks for an existing twitube account
    let user = await User.findOne({ $or: [{ googleId }, { email }] });
    // if it exists then 
    if(user){
        if(!user.googleId){
            user.googleId = googleId;
            await user.save( {validateBeforeSave: false });
        }
// If they originally signed up with email/password (!user.googleId), we attach googleId so their account is now linked to Google too (validateBeforeSave: false skips re-validating untouched fields).
    } else{
        // rawBase takes the part before @ in their email (e.g. harsh.h@gmail.com → harsh.h), strips anything not in [a-z0-9_.], and ensures it's at least 3 characters.
        const rawBase = email.split("@")[0].toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 14);
        const base = rawBase.length >= 3 ? rawBase : `user_${rawBase}`;
        let username = base;
        // while (await User.exists({ username })): if harsh is already taken, appends 4 random hex characters (_a3f1) until it's unique.
        while (await User.exists({ username })) {
            username = `${base.slice(0, 15)}_${crypto.randomBytes(2).toString("hex")}`;
        }
        const fullName = payload.name?.trim() || username;
        const avatar = payload.picture || `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName)}`;
        // uses their Google profile photo (payload.picture), with a fallback initials avatar so avatar: { required: true } in Mongoose always passes.
        user = await User.create({
            email,
            username,
            fullName,
            avatar,
            googleId,
        });
    }
    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user._id);
    const loggedInUser = await User.findById(user._id).select("-password -refreshTokens");
    const options = {
        httpOnly: true,
        secure: true,
        sameSite: "none",
    };

    return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json(
            new ApiResponse(
                200,
                { user: loggedInUser, accessToken, refreshToken },
                "User logged in with Google successfully"
            )
        );
})

const logoutUser = asyncHandler(async (req, res) => {
    // clear cookies
    // remove refreshToken
    // we will use middleware
    const incomingRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

    if (typeof incomingRefreshToken === "string" && incomingRefreshToken) {
        await User.findByIdAndUpdate(req.user._id, {
            $pull: { refreshTokens: hashToken(incomingRefreshToken) }
        });
    }

    const options = {
        httpOnly: true,
        secure: true,
        sameSite: "none"
    }

    return res
        .status(200)
        .clearCookie("accessToken", options)
        .clearCookie("refreshToken", options)
        .json(new ApiResponse(200, {}, "User Logged out successfully"))

})

const refreshAccessToken = asyncHandler(async (req, res) => {
    const incomingRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

    if (!incomingRefreshToken) {
        throw new ApiError(401, "Unauthorized request")
    }

    // verify token
    try {
        const decodedToken = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET
        )

        const user = await User.findById(decodedToken?._id);
        if(!user){
            throw new ApiError(401, "Invalid Refresh Token");
        }
        const hashedIncoming = hashToken(incomingRefreshToken);
        if (!Array.isArray(user.refreshTokens) || !user.refreshTokens.includes(hashedIncoming)) {
            throw new ApiError(401, "Refresh Token is expired or used");
        }

        const options = {
            httpOnly: true,
            secure: true,
            sameSite: "none"
        }

        const { accessToken, refreshToken: newRefreshToken } =
            await generateAccessAndRefreshTokens(user._id, incomingRefreshToken);

        return res
            .status(200)
            .cookie("accessToken", accessToken, options)
            .cookie("refreshToken", newRefreshToken, options)
            .json(
                new ApiResponse(
                    200,
                    { accessToken, refreshToken: newRefreshToken },
                    "Access Token Refreshed"
                )
            )
    } catch (error) {
        throw new ApiError(error?.statusCode || 401, error?.message || "Invalid Refresh Token")
    }
})

const changeCurrentPassword = asyncHandler(async (req, res) => {
    const { oldPassword, newPassword } = req.body ?? {};

    if(typeof newPassword !== "string" || !newPassword.trim()){
        throw new ApiError(400, "Old and New Password are required ")
    }
    if (newPassword.length < 8) {
        throw new ApiError(400, "New password must be at least 8 characters long");
    }

    const user = await User.findById(req.user?._id);
    if(!user){
        throw new ApiError(404, "User not found");
    }
    // Only verify oldPassword if the account already has a password (Google-only users start with none)
    if (user.password) {
        if (typeof oldPassword !== "string" || !oldPassword.trim()) {
            throw new ApiError(400, "Old password is required");
        }
        const isPasswordCorrect = await user.isPasswordCorrect(oldPassword)
        if(!isPasswordCorrect){
            throw new ApiError(400, "Invalid Old Password");
        }
    }

    user.password = newPassword;
    await user.save({ validateBeforeSave: false })

    return res
        .status(200)
        .json(new ApiResponse(200, {}, "Password Changed Successfully"))
})

const forgotPassword = asyncHandler(async (req, res) => {
    const { email } = req.body ?? {};
    if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
        throw new ApiError(400, "Valid email is required");
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    // Always return the same generic 200 so attackers cannot enumerate registered emails
    const genericMsg = "If an account exists for that email, a password reset link has been sent.";
    if (!user) {
        return res.status(200).json(new ApiResponse(200, {}, genericMsg));
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    user.resetPasswordToken = hashToken(rawToken);
    user.resetPasswordExpiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    await user.save({ validateBeforeSave: false });

    const clientUrl = (process.env.CORS_ORIGIN || "http://localhost:5173").split(",")[0].trim();
    const resetUrl = `${clientUrl}/reset-password?token=${rawToken}`;

    try {
        await sendEmail({
            to: user.email,
            subject: "Reset your TwiTube password",
            text: `Reset your TwiTube password (expires in 15 minutes): ${resetUrl}`,
            html: `<p>Hi ${user.fullName},</p><p>Click below to reset your TwiTube password. This link expires in <strong>15 minutes</strong>.</p><p><a href="${resetUrl}">Reset Password</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
        });
    } catch {
        user.resetPasswordToken = undefined;
        user.resetPasswordExpiry = undefined;
        await user.save({ validateBeforeSave: false });
        throw new ApiError(500, "Could not send reset email. Please try again later.");
    }

    return res.status(200).json(new ApiResponse(200, {}, genericMsg));
});

const resetPassword = asyncHandler(async (req, res) => {
    const { token, newPassword } = req.body ?? {};
    if (typeof token !== "string" || !token.trim()) {
        throw new ApiError(400, "Reset token is required");
    }
    if (typeof newPassword !== "string" || newPassword.trim().length < 8) {
        throw new ApiError(400, "New password must be at least 8 characters long");
    }

    const user = await User.findOne({
        resetPasswordToken: hashToken(token.trim()),
        resetPasswordExpiry: { $gt: new Date() },
    });

    if (!user) {
        throw new ApiError(400, "Reset link is invalid or has expired");
    }

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpiry = undefined;
    user.refreshTokens = []; // invalidate old sessions after password reset
    await user.save({ validateBeforeSave: false });

    return res.status(200).json(new ApiResponse(200, {}, "Password reset successfully"));
});

const getCurrentUser = asyncHandler(async (req, res) => {
    return res
        .status(200)
        .json(new ApiResponse(200, req.user, "Current User fetched successfully"))
})

const updateAccountDetails = asyncHandler(async (req, res) => {
    const { fullName, email } = req.body || {};
    if (typeof fullName !== "string" || !fullName.trim() ||
        typeof email !== "string" || !email.trim()){
        throw new ApiError(400, "Fields are required")
    }
    if (!EMAIL_REGEX.test(email.trim().toLowerCase())) {
        throw new ApiError(400, "Invalid email format");
    }
    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set: {
                fullName: fullName.trim(),
                email: email.trim().toLowerCase(),

            }
        },
        { new: true }
    ).select(" -password -refreshTokens ")

    return res
        .status(200)
        .json(new ApiResponse(200, user, "Account Details updated successfully"))

})

const updateUserAvatar = asyncHandler(async (req, res) => {
    const avatarLocalPath = req.file?.path;
    if (!avatarLocalPath) {
        throw new ApiError(400, "Avatar file is missing");
    }
    const avatar = await uploadFile(avatarLocalPath)

    if (!avatar?.url) {
        throw new ApiError(400, "Error while uploading avatar")
    }

    const oldAvatarUrl = req.user?.avatar;

    const user = await User.findByIdAndUpdate(
        req.user._id,
        {
            $set: {
                avatar: avatar.url
            }
        },
        { new: true }
    ).select(" -password -refreshTokens ")

    if (oldAvatarUrl) {
        await deleteFile(oldAvatarUrl);
    }

    return res
        .status(200)
        .json(new ApiResponse(200, user, "Avatar uploaded successfully"))
})

const updateUserCoverImage = asyncHandler(async (req, res) => {
    const coverImageLocalPath = req.file?.path
    if (!coverImageLocalPath) {
        throw new ApiError(400, "CoverImage file is missing");
    }
    const coverImage = await uploadFile(coverImageLocalPath)

    if (!coverImage?.url) {
        throw new ApiError(400, "Error while uploading on coverImage")
    }
    const oldCoverImage = req.user?.coverImage;

    const user = await User.findByIdAndUpdate(
        req.user._id,
        {
            $set: {
                coverImage: coverImage.url
            }
        },
        { new: true }
    ).select(" -password -refreshTokens ")

    if (oldCoverImage) {
        await deleteFile(oldCoverImage);
    }

    return res
        .status(200)
        .json(new ApiResponse(200, user, "CoverImage uploaded successfully"))
})

const getUserChannelProfile = asyncHandler(async (req, res) => {
    const { username } = req.params
    if (!username?.trim()) {
        throw new ApiError(400, "Username is missing");
    }

    const channel = await User.aggregate([
        {
            $match: {
                username: username?.toLowerCase()
            }
        },
// If a creator has 1,000,000 subscribers, $lookup ... as: "subscribers" tries to stuff all 
// 1,000,000 Subscription documents into one temporary MongoDB document just so $size: "$subscribers"
// can count them—which hits MongoDB's 16 MB document limit and crashes! How $lookup with pipeline:
// [{ $count: "count" }] fixes it: Instead of returning 1,000,000 documents, MongoDB counts them 
// inside the sub - pipeline and returns just[{ count: 1000000 }](~20 bytes!).
        {
            $lookup: {
                from: "subscriptions",
                localField: "_id",
                foreignField: "channel",
                as: "subscribers",
                pipeline: [{ $count: "count" }]
            }
        },
        {
            $lookup: {
                from: "subscriptions",
                localField: "_id",
                foreignField: "subscriber",
                as: "subscribedTo",
                pipeline: [{ $count: "count" }]
            }
        },
        ...(req.user?._id
            ? [
                {
                    $lookup: {
                        from: "subscriptions",
                        localField: "_id",
                        foreignField: "channel",
                        as: "isSubscribedDoc",
                        pipeline: [
                            { $match: { subscriber: new mongoose.Types.ObjectId(req.user._id) } },
                            { $limit: 1 } // tells to stop when it finds one matching subscription
                        ]
                    }
                }
            ]
            : []),
        {
            $addFields: {
                subscribersCount: { $ifNull: [{ $first: "$subscribers.count" }, 0] },
                channelsSubscribedToCount: { $ifNull: [{ $first: "$subscribedTo.count" }, 0] },
                isSubscribed: req.user?._id
                    ? { $gt: [{ $size: "$isSubscribedDoc" }, 0] } //$gt = greater than
                    : false
            }
        },
        {
            $project: {
                fullName: 1,
                username: 1,
                subscribersCount: 1,
                channelsSubscribedToCount: 1,
                isSubscribed: 1,
                avatar: 1,
                coverImage: 1,
                createdAt: 1
            }
        }
    ])

    if (!channel?.length) {
        throw new ApiError(404, "Channel does not exists")
    }

    return res
        .status(200)
        .json(
            new ApiResponse(200, channel[0], "User channel fetched successfully")
        )
})

const getWatchHistory = asyncHandler(async (req, res) => {
    const user = await User.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(req.user._id)
            }
        },
        {
            $lookup: {
                from: "videos",
                let: { ids: "$watchHistory" },
                as: "watchHistory",
                pipeline: [
                    {
                        $match: {
                            $expr: { $in: ["$_id", "$$ids"] },
                            $or: [
                                { isPublished: true },
                                { owner: new mongoose.Types.ObjectId(req.user._id) }
                            ]
                        }
                    },
                    {
                        $addFields: {
                            __order: { $indexOfArray: ["$$ids", "$_id"] }
                        }
                    },
                    { $sort: { __order: 1 } },
                    {
                        $lookup: {
                            from: "users",
                            localField: "owner",
                            foreignField: "_id",
                            as: "owner",
                            pipeline: [
                                { $project: { fullName: 1, username: 1, avatar: 1 } }
                            ]
                        }
                    },
                    {
                        $addFields: {
                            owner: { $first: "$owner" }
                        }
                    },
                    { $project: { __order: 0 } }
                ]
            }
        }
    ])

    return res
        .status(200)
        .json(
            new ApiResponse(200, user[0]?.watchHistory || [], "Watch History fetched successfully")
        )
})

const clearWatchHistory = asyncHandler( async(req, res) => {
    await User.findByIdAndUpdate(req.user?._id,{
        $set: { watchHistory: []}
    })

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                {},
                "Watch history cleared successfully"
            )
        );
})

const removeVideoFromWatchHistory = asyncHandler( async(req, res) => {
    const { videoId } = req.params;
    if(!isValidObjectId(videoId)){
        throw new ApiError(400, "Invalid video Id")
    }
    
    await User.findByIdAndUpdate(req.user?._id, {
        $pull: {
            watchHistory: new mongoose.Types.ObjectId(videoId)
        }
    });
    
    return res
        .status(200)
        .json(
            new ApiResponse(200, {}, "Video removed from watch history successfully")
        )
})
export {
    registerUser,
    loginUser,
    googleLogin,
    forgotPassword,
    resetPassword,
    logoutUser,
    refreshAccessToken,
    changeCurrentPassword,
    getCurrentUser,
    updateAccountDetails,
    updateUserAvatar,
    updateUserCoverImage,
    getUserChannelProfile,
    getWatchHistory,
    clearWatchHistory,
    removeVideoFromWatchHistory
}