// REDIS - REmote DIctionary Server stays inside RAM
// Helps in Caching - Doesn't hit MongoDB again and again
// docker exec -it twitube-redis redis-cli
import Redis from "ioredis"
// haven't added the REDIS_URL in Render yet

let redisClient = null;
let isRedisReady = false;

if(process.env.REDIS_URL && process.env.REDIS_URL.trim()){
    redisClient = new Redis(process.env.REDIS_URL, {
        maxRetriesPerRequest: 1, // fail after 1 try to fallback to mongoDB
        enableReadyCheck: true, // Wait until Redis actually confirms it's ready to accept commands before we flip
        retryStrategy(times){
            // Stop retrying after 3 attempts so the app falls back to MongoDB gracefully
            if(times>3) return null;
            // time 1: wait 200ms, time 2: wait 400ms, time 3: wait 600ms
            return Math.min(times * 200, 1000); // 200ms
        }
    });
    
    redisClient.on("ready", () => {
        isRedisReady = true;
        console.log("REDIS Connected and Ready")
    });

    redisClient.on("error", (err) => {
        isRedisReady = false;
        console.warn("REDIS warning, Falling back to System's Database: ", err.message);
    });
}
// Wrapper for getCache and setCache
 const getCache = async(key) => {
    // reading from RAM
    if(!redisClient || !isRedisReady){
        return null;
    }
    try{
        const data = await redisClient.get(key)
        return data ? JSON.parse(data) : null;
    }
    catch(error) {
        return null;
    }
}

const setCache = async(key, value, ttlSeconds = 60) => {
    // Saving in RAM
    if (!redisClient || !isRedisReady) return false;
    try{
        await redisClient.set(key, JSON.stringify(value), "EX", ttlSeconds);
        // JSON.stringify(value): Packs your videos JavaScript object into a text string so Redis can store it.
        // EX = Expire and ttl - time to live = 60 seconds and redis deletes it
        return true;
    }
    catch(error){
        return false;
    }
}
// We use invalidate pattern because we don't want unnecessary load on our system
// So a user publishes a video and if users are on the channel page 
// they won't be able to see the updated data for next 50 seconds,
// so the user is seeing stale data which is outdated data
// So whenever adta is created, updated or deleted immediatley erasing the old cached pages in redis
// os that the next GET request fetched fresh data.
const invalidateCachePattern = async(pattern) => {
    if (!redisClient || !isRedisReady) return;
    try {
        // const keys = await redisClient.keys(pattern);
        // // This will return an array of strings with videos:feed:1, videos:feed:2
        // if(keys.length>0){
        //     await redisClient.unlink(...keys); //spread operator
        //     // unlink removes the key name instantly in O(1) and frees the memory asynchronously in a background thread
        // }


        // This doesn't freezes when there are 1M+ keys in redis.
        // finding a key from 1M keys directly from keys is too overwhelming.
        // Hence this upgrade
        const stream = redisClient.scanStream({
            match: pattern,
            count: 100
        });
        for await (const keys of stream){
            if( keys.length > 0 ){
                await redisClient.unlink(...keys);
            }
        }
    } catch (error) {
        return;
    }
}

const bufferVideoView = async(videoId, viewerKey) => {
    if(!redisClient ||  !isRedisReady) return false;
    try {
        // incr atomic counter
        if (viewerKey) {
            const dedupKey = `video:viewed:${videoId}:${viewerKey}`;
            // NX = only set if not exists; EX 300 = expire after 5 mins
            const isNewView = await redisClient.set(dedupKey, "1", "EX", 300, "NX");
            if (!isNewView) return "deduped";
        }
        // so if there is a user who watched A video 400 times and video B 50 times
        // this will increase redis counts of viewCount A = 400 and viewCount B = 50
        // So now when 60 seconds are completed the redis will find the video A and B
        // but what if we have 100 million videos? it will have to scan everything
        // hence we use the .sadd which adds the video temporary in the set 
        // and that set stores the videoId of A and B and now we don't have to lookup
        // 100 million videos because we have a robust architecture.

        const viewKey = `video:views:${videoId}`;
        const pendingSetKey = 'video:views:pending';
        await Promise.all([
            redisClient.incr(viewKey),
            redisClient.sadd(pendingSetKey, String(videoId))
        ])
        // AI did it await redisClient.incr and .sadd
        // but I cut down the network latency down by doing
        //  Promise.all directly so it runs parallely
        // this INCR + SADD handles 50k+ views/sec without locking MongoDB
        return true;
    } catch (error) {
        console.error('Failed to buffer video view:', error);
        return false;
    }
}

export {
    redisClient,
    getCache,
    setCache,
    invalidateCachePattern,
    bufferVideoView
};