require('dotenv').config();
module.exports = {
  port: process.env.PORT || 3000,
  databaseUrl: process.env.DATABASE_URL,
  redisUrl: process.env.REDIS_URL,
  jwtSecret: process.env.JWT_SECRET,
  holdTtlSeconds: parseInt(process.env.HOLD_TTL_SECONDS || '600', 10),
};
