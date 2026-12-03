import { User } from "../models/user.models.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import jwt from "jsonwebtoken"

// it will verify if there exists a user or not
export const verifyJWT = asyncHandler( async(req, _, next) => {
    try {
        const token = req.cookies?.accessToken || 
        req.header("Authorization")?.replace("Bearer ", "")
    
        if(!token){
            throw new ApiError(401, "Unauthorized Request")
        }
    
        const decodedToken = await jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
    
        const user = await User.findById(decodedToken?._id).select(" -password -refreshToken ")
    
        if(!user){
            throw new ApiError(401, "Invalid Access Token")
        }
    
        // we added a 'user' object in the req.user
        req.user = user;
        next()
    } catch (error) {
        throw new ApiError(401, error?.message || "Invalid Access token")
    }

}) 

// Optional verify jwt is for 
// if the user has set a valid token, attach req.user so we can 
// personalise isLiked and watchHistory. If they didn't send a token don't throw 401 
// and allow then as a guest
export const optionalVerifyJWT = asyncHandler( async(req, _, next) => {
    try{
        const token = req.cookies?.accessToken || req.header("Authorization")?.replace("Bearer ", "");
        if(!token){
            return next(); // gets user continue with req.user = undefined
        }
        const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
        const user = await User.findById(decodedToken?._id).select("-password -refreshToken")
        if(user){
            req.user = user;
        }
        return next();
    }
    catch(error){
        // Invalid or expired token it means
        // but we will still allow watching public video as guest hence simply send forward
        return next();
    }
})