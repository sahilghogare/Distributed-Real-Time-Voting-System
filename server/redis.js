// Allow disabling Redis via env var to avoid noisy logs when Redis is not installed
if (String(process.env.REDIS_DISABLED || '').trim() === '1') {
  // No-op stubs to keep the app running without Redis
  const noop = async () => {};
  module.exports = {
    redisClient: null,
    publisher: null,
    subscriber: null,
    publishVoteEvent: noop,
    publishElectionEvent: noop,
    subscribeToEvents: () => {},
    setCache: noop,
    getCache: async () => null,
    deleteCache: noop,
  };
  return;
}

const redis = require('redis');

// Redis client configuration
const redisClient = redis.createClient({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  retry_strategy: (options) => {
    if (options.error && options.error.code === 'ECONNREFUSED') {
      console.log('Redis server connection refused, retrying...');
      return new Error('Redis server connection refused');
    }
    if (options.total_retry_time > 1000 * 60 * 60) {
      console.log('Redis retry time exhausted');
      return new Error('Retry time exhausted');
    }
    if (options.attempt > 10) {
      console.log('Redis max retry attempts reached');
      return undefined;
    }
    return Math.min(options.attempt * 100, 3000);
  }
});

redisClient.on('connect', () => {
  console.log('Connected to Redis server');
});

redisClient.on('error', (err) => {
  console.log('Redis connection error:', err.message);
});

redisClient.on('ready', () => {
  console.log('Redis client ready');
});

// Connect to Redis (with fallback)
redisClient.connect().catch((err) => {
  console.log('Redis not available, continuing without real-time features:', err.message);
});

// Pub/Sub for real-time updates
const publisher = redisClient.duplicate();
const subscriber = redisClient.duplicate();

publisher.connect().catch((err) => {
  console.log('Redis publisher not available:', err.message);
});
subscriber.connect().catch((err) => {
  console.log('Redis subscriber not available:', err.message);
});

// Publish vote event
async function publishVoteEvent(voteData) {
  try {
    await publisher.publish('vote_events', JSON.stringify({
      type: 'new_vote',
      data: voteData,
      timestamp: new Date().toISOString()
    }));
  } catch (error) {
    console.error('Error publishing vote event:', error);
  }
}

// Publish election event
async function publishElectionEvent(eventData) {
  try {
    await publisher.publish('election_events', JSON.stringify({
      type: 'election_update',
      data: eventData,
      timestamp: new Date().toISOString()
    }));
  } catch (error) {
    console.error('Error publishing election event:', error);
  }
}

// Subscribe to events
async function subscribeToEvents(callback) {
  try {
    await subscriber.subscribe('vote_events', 'election_events');
    subscriber.on('message', (channel, message) => {
      try {
        const eventData = JSON.parse(message);
        callback(eventData);
      } catch (error) {
        console.error('Error parsing event message:', error);
      }
    });
  } catch (error) {
    console.error('Error subscribing to events:', error);
  }
}

// Cache operations
async function setCache(key, value, ttl = 3600) {
  try {
    await redisClient.setEx(key, ttl, JSON.stringify(value));
  } catch (error) {
    console.error('Error setting cache:', error);
  }
}

async function getCache(key) {
  try {
    const value = await redisClient.get(key);
    return value ? JSON.parse(value) : null;
  } catch (error) {
    console.error('Error getting cache:', error);
    return null;
  }
}

async function deleteCache(key) {
  try {
    await redisClient.del(key);
  } catch (error) {
    console.error('Error deleting cache:', error);
  }
}

module.exports = {
  redisClient,
  publisher,
  subscriber,
  publishVoteEvent,
  publishElectionEvent,
  subscribeToEvents,
  setCache,
  getCache,
  deleteCache
};
