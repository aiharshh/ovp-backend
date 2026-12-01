// REDIS - REmote DIctionary Server stays inside RAM
// Helps in Caching - Doesn't hit MongoDB again and again
// docker exec -it twitube-redis redis-cli
import Redis from "ioredis"

let redisClient = null;
let isRedisReady = false;

if(process.env.REDIS_URL && process.env.REDIS_URL.trim()){
    redisClient = new Redis(process.env.REDIS_URL, {
        maxRetriesPerRequest: 1,
        enableReadyCheck: true,
        retryStrategy(times){
            // Stop retrying after 3 attempts so the app falls back to MongoDB gracefully
            if(times>3) return null;
            return Math.min(times * 200, 1000);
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
    if (!redisClient || !isRedisReady) return false;
    try{
        await redisClient.set(key, JSON.stringify(value), "EX", ttlSeconds);
        return true;
    }
    catch(error){
        return false;
    }
}

export { redisClient, getCache, setCache };