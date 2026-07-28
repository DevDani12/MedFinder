const Redis = require("ioredis");

let client = null;

function getRedisClient() {
  if (!client) {
    const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
    client = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      retryStrategy(times) {
        if (times > 3) return null;
        return Math.min(times * 200, 2000);
      },
    });

    client.on("error", (err) => {
      console.warn("Redis connection error (caching disabled):", err.message);
    });

    client.on("connect", () => {
      console.log("Redis connected");
    });
  }
  return client;
}

async function cacheGet(key) {
  try {
    const redis = getRedisClient();
    const data = await redis.get(key);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

async function cacheSet(key, data, ttlSeconds = 300) {
  try {
    const redis = getRedisClient();
    await redis.setex(key, ttlSeconds, JSON.stringify(data));
  } catch {
  }
}

async function cacheDel(pattern) {
  try {
    const redis = getRedisClient();
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  } catch {
  }
}

module.exports = { cacheGet, cacheSet, cacheDel };