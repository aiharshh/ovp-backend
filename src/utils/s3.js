import { 
    S3Client, 
    PutObjectCommand, 
    DeleteObjectCommand, 
    HeadObjectCommand,
    CreateMultipartUploadCommand,
    UploadPartCommand,
    CompleteMultipartUploadCommand,
    AbortMultipartUploadCommand
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import fs from "fs";
import path from "path";

// initialize AWS S3 client using credentials from .env

const s3Client = new S3Client({
    region: process.env.AWS_REGION || "ap-south-1",
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || process.env.AWS_ACCESSKEYID || "",
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || ""
    }
});

const checkS3ObjectExists = async (fileUrl) => {
    try{
        if(!fileUrl) return false;
        const key = decodeURIComponent(new URL(fileUrl).pathname.slice(1));
        await s3Client.send(new HeadObjectCommand({
            Bucket: process.env.AWS_BUCKET_NAME,
            Key: key
        }));
        return true;
    }
    catch{
        return false;
    }
};

const uploadOnS3 = async (localFilePath, folder = "media") => {
    try{
        if(!localFilePath) return null;
        const fileStream = fs.createReadStream(localFilePath);
        // We have used this fs.createReadStream because it doesn't load whole 1GB file
        // directly into the database if 2 users upload then it will crash server's ram
        // and our server runs out od memory and crashes
        // so using fs.createReadStream is better than
        // because fs.readDuleSync -> load 1GB directly into server's RAM at a time
        // Stream reads the file in tiny 64KB chunks and pipes them directly to AWS
        // as they read. ad servre's RAM usage stays at practically 0 MB

        const fileName = `${Date.now()}-${path.basename(localFilePath)}`;
        const fileKey = `${folder}/${fileName}`;
        const uploadParams = {
            Bucket: process.env.AWS_BUCKET_NAME,
            Key: fileKey,
            Body: fileStream
        };

        const command = new PutObjectCommand(uploadParams);
        await s3Client.send(command);

        // remove local temporary file after upload
        
        if(fs.existsSync(localFilePath)){
            fs.unlinkSync(localFilePath);
        }
        // Construct the S3 url (or CloudFront CDN URL)
        const fileUrl = process.env.AWS_CLOUDFRONT_DOMAIN ? 
            `https://${process.env.AWS_CLOUDFRONT_DOMAIN}/${fileKey}` :
            `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION || "ap-south-1"}.amazonaws.com/${fileKey}`;

        return {
            url: fileUrl,
            secure_url: fileUrl,
            public_id: fileKey,
            duration: 0
        };
    }
    catch(error) {
        console.error("AWS S3 Upload Error", error);
        if(fs.existsSync(localFilePath)){
            fs.unlinkSync(localFilePath);
        }
        return null;
    }
}

const deleteFromS3 = async(fileKey) => {
    try{
        if(!fileKey) return null;
        // If a full S3/Cloudfornt URL is passed, extract the key (e.g. "twitube/123/-video.mp4")
        if(fileKey.startsWith("http")){
            fileKey = decodeURIComponent(new URL(fileKey).pathname.slice(1));
            // decodeURICompoment cleans the "Whatsapp Video.mp4" etc.
        }
        const deleteParams = {
            Bucket: process.env.AWS_BUCKET_NAME,
            Key: fileKey
        };

        const command = new DeleteObjectCommand(deleteParams);
        const result = await s3Client.send(command);
        return result;
    }
    catch (error) {
        console.error("AWS S3 Delete Error: ", error);
        return null;
    }
};

const generatePresignedUploadUrl = async (fileName, fileType, folder = "twitube") => {
    // Render is a tiny front desk (512 MB RAM). Amazon S3 is a giant warehouse. Before, when a user uploaded a 500 MB video, they dumped it on Render's front desk (Multer), and Render had to carry it to S3. Two users uploading at once = Render crashes!
    // Step 1 (POST /videos/presigned-url): The browser asks Render: "I want to upload vlog.mp4 (video/mp4)." Render uses your secret AWS keys to sign a temporary 5-minute VIP Pass (uploadUrl) and hands back { uploadUrl, fileKey, publicUrl }.
    // Step 2 (PUT uploadUrl — Direct to AWS!): The browser uploads the 500 MB video directly to Amazon S3 using that uploadUrl. Zero bytes touch Render!
    // Step 3 (POST /videos/confirm-upload): Once S3 finishes receiving the file, the browser sends the title, description, and publicUrl to Render, and confirmDirectVideoUpload saves the Video document in MongoDB and invalidates the Redis feed cache!
    try {
        const fileKey = `${folder}/${Date.now()}-${path.basename(fileName)}`;
        const command = new PutObjectCommand({
            Bucket: process.env.AWS_BUCKET_NAME,
            Key: fileKey,
            ContentType: fileType // eg. "video/mp4" or "image/jpg" required because S3 can stream thsi instead of forcing file to download
        })

        const uploadUrl = await getSignedUrl(s3Client, command, {
            expiresIn: 300
        });

        const publicUrl = process.env.AWS_CLOUDFRONT_DOMAIN ?
            `https://${process.env.AWS_CLOUDFRONT_DOMAIN}/${fileKey}` :
            `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION || "ap-south-1"}.amazonaws.com/${fileKey}`;

        return { uploadUrl, fileKey, publicUrl }
    } catch (error) {
        console.error("Presigned URL Error: ", error);
        return null;
    }
}
// In initiate - AWS s3 creataes a multipart sessino and hands back an UploadId (Session ticket
// for stitching chunks later) + fileKey + publicUrl
const initiateMultipartUpload = async (fileName, fileType, folder = "twitube") => {
    try {
        const fileKey = `${folder}/${Date.now()}-${path.basename(fileName)}`;
        const command = new CreateMultipartUploadCommand({
            Bucket: process.env.AWS_BUCKET_NAME,
            Key: fileKey,
            ContentType: fileType
        });
        const { UploadId } = await s3Client.send(command);
        const publicUrl = process.env.AWS_CLOUDFRONT_DOMAIN
            ? `https://${process.env.AWS_CLOUDFRONT_DOMAIN}/${fileKey}`
            : `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION || "ap-south-1"}.amazonaws.com/${fileKey}`;

        return { uploadId: UploadId, fileKey, publicUrl };
    } catch (error) {
        console.error("Initiate Multipart Error:", error);
        return null;
    }
};
// Sign 1 Chunk: Signs UploadPartCommand for one specific partNumber (1,2,3,...)
// for 900s (15m). The browser PUTs that 5MB chunk straight to S3 and S3 returns an ETag(Receipt for that chunk)
const getMultipartPartUrl = async( fileKey, uploadId, partNumber) => {
    try{
        const command = new UploadPartCommand({
            Bucket: process.env.AWS_BUCKET_NAME,
            Key: fileKey,
            UploadId: uploadId,
            PartNumber: partNumber
        });
        return await getSignedUrl(s3Client, command, { expiresIn: 900});
    } catch(error){
        console.error("Presign Part Error:", error);
        return null;
    }
}
// (Stitch Chunks Together) - Sorts parts by PartNumber (1,2,3,...) - S3 requires ascending order!
// and sends CompleteMultiPartUploadCommand. S3 merges all chunks into one final video file inside AWS
const completeMultipartUpload = async (fileKey, uploadId, parts) => {
    try {
        const sortedParts = [...parts].sort((a, b) => a.PartNumber - b.PartNumber);
        const command = new CompleteMultipartUploadCommand({
            Bucket: process.env.AWS_BUCKET_NAME,
            Key: fileKey,
            UploadId: uploadId,
            MultipartUpload: { Parts: sortedParts }
        });
        return await s3Client.send(command);
    } catch (error) {
        console.error("Complete Multipart Error:", error);
        return null;
    }
};
// If user cancels, AbortMultipartUploadCommand tells S3 to delete all partial chunks so 
// you aren't billed for orphaned fragments.
const abortMultipartUpload = async (fileKey, uploadId) => {
    try {
        const command = new AbortMultipartUploadCommand({
            Bucket: process.env.AWS_BUCKET_NAME,
            Key: fileKey,
            UploadId: uploadId
        });
        return await s3Client.send(command);
    } catch (error) {
        console.error("Abort Multipart Error:", error);
        return null;
    }
};

export {
    uploadOnS3,
    deleteFromS3, 
    generatePresignedUploadUrl,
    checkS3ObjectExists,
    initiateMultipartUpload,
    getMultipartPartUrl,
    completeMultipartUpload,
    abortMultipartUpload
}

// When a real browser sends a PUT request straight to S3, remember to add a quick CORS rule in your AWS S3 Console ➔ twitube - media - harsh ➔ Permissions ➔ CORS allowing PUT and GET from your frontend domain(we can set that up in 30 seconds whenever you're ready!).

//Node.js ──► 1. Raw S3 Bucket ──(S3 Event)──► 2.AWS Lambda / FFmpeg──►
//      3.Processed S3 Bucket ──► 4. CloudFront CDN