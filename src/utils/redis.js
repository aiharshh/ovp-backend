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

export { redisClient, getCache, setCache };