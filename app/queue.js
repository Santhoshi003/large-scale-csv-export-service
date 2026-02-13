const redis = require("redis");

console.log("REDIS_HOST =", process.env.REDIS_HOST);


const client = redis.createClient({
  url: `redis://${process.env.REDIS_HOST}:6379`,
  socket: {
    reconnectStrategy: retries => {
      console.log("Redis reconnect attempt:", retries);
      return Math.min(retries * 100, 3000);
    }
  }
});

client.on("error", err => {
  console.error("Redis error:", err.message);
});

(async () => {
  try {
    await client.connect();
    console.log("Redis connected");
  } catch (err) {
    console.error("Redis connection failed:", err.message);
  }
})();

module.exports = client;
