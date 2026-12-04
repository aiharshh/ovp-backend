import { uploadOnCloudinary, deleteFromCloudinary } from "./cloudinary.js"
import { uploadOnS3, deleteFromS3 } from "./s3.js";

const isS3 = process.env.STORAGE_PROVIDER === "s3";
// Unified upload handler - delegates to Cloudinary or AWS S3
// based on STORAGE_PROVIDER in .env

const uploadFile = async( localFilePath, options = {}) => {
    if(isS3){
        return await uploadOnS3(localFilePath, options.folder || "twitube");
    }
    return await uploadOnCloudinary(localFilePath);
};

// Unified Deletion Handler
// no controller ever has to manually parse URLs again:
const deleteFile = async (fileUrlOrId, resourceType = "image") => {
    if (!fileUrlOrId) return null;
    if (isS3) {
        return await deleteFromS3(fileUrlOrId);
    }
    const publicId = fileUrlOrId.startsWith("http")
        ? fileUrlOrId.split("/").pop().split(".")[0]
        : fileUrlOrId;
    return await deleteFromCloudinary(publicId, resourceType);
};

export { uploadFile, deleteFile };