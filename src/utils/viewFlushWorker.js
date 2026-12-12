import { redisClient } from "./redis.js";
import { Video } from "../models/video.models.js";

const startViewFlushWorker = (interval = 60000) => { // 60 seconds
    if(!redisClient) return;
    setInterval( async() => {
        try {
            // check if redis is actually connected
            // ask redis for all unique videoIds in pendingset
            if(redisClient.status !== "ready") return;

            const videoIds = await redisClient.smembers("video:views:pending");
            if(!videoIds || videoIds.length === 0) return; // no one watched anything

            const bulkOps = [];
            for (const videoId of videoIds) {
                // 1. Atomically read the view count AND delete the key (GETDEL = GET + DEL)
                // 2. Remove this videoId from the pending set - srem = set remove
                // 3. Redis returns strings ("400"), so convert it to a number (400)

                // AI gave me gel and del separately, but when I went through docs
                // I found out geldel which does both together and saved 1 ms
                // by not calling gel and del separately and it costs as 1ms
                await redisClient.srem("video:views:pending", videoId);
                const countStr = await redisClient.getdel(`video:views:${videoId}`);
                const viewsToAdd = parseInt(countStr, 10);
                if (viewsToAdd > 0) {
                    console.log(`[ViewFlushWorker] Video ${videoId}: +${viewsToAdd} views queued`);
                    bulkOps.push({
                        updateOne: {
                            filter: { _id: videoId },
                            update: { $inc: { views: viewsToAdd } }
                        }
                    });
                }
            }
            // bulkWrite does it in 1 single roundTrip
            if(bulkOps.length > 0){
                try {
                    await Video.bulkWrite(bulkOps);
                } catch ( dbError ) {
                    console.error("[ViewFlushWorker] DB flush failed, restoring to Redis: ", dbError.message);
                    await Promise.all(
                        bulkOps.map((op) => {
                            const id = op.updateOne.filter._id;
                            const count = op.updateOne.update.$inc.views;
                            return Promise.all([
                                redisClient.incrby(`video:views:${id}`, count),

                                redisClient.sadd("video:views:pending", String(id))
                            ]);
                        })
                    );
                }
                // console.log(`[ViewFlushWorker] Flushed views for ${bulkOps.length} videos to your database`)
            }
        } catch (error) {
            console.error("[ViewFlushWorker] Error: ", error.message);
        }
    }, interval);
// Atomic Batch Flush Worker (SMEMBERS + GETDEL + SREM + Video.bulkWrite) 
// — collapses thousands of DB writes into 1 single roundtrip every 60 seconds.
//Graceful Degradation — automatically falls back to MongoDB if Redis is ever offline.
}

export {
    startViewFlushWorker
}