import multer from "multer"

const storage = multer.diskStorage({
    destination: function(req, file, cb){
        cb(null, "./public/temp")
    },
    filename: function(req, file, cb){
        // cb(null, file.originalname)
        // Give every file a unique name 
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        cb(null, `${uniqueSuffix}-${file.originalname}`);
    } 
})

export const upload = multer({
    storage: storage,
    limits: {
        fileSize: 100 * 1024 * 1024 // max 100MB
    },
    fileFilter: (req, file, cb) => {
        if(file.mimetype.startsWith("video/") || 
            file.mimetype.startsWith("image/")
        ){
            cb(null, true);
        }
        else{
            cb(new Error("Only video and image files are allowed"));
        }
    }
})