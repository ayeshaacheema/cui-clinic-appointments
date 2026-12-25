// In-memory TTL cache (stand-in for Redis in production).
// Used for the most frequent read: browsing study rooms (resource A).
const store = new Map();
const stats = { hits: 0, misses: 0, sets: 0, invalidations: 0 };

function get(key) {
  const entry = store.get(key);
  if (!entry || entry.expires < Date.now()) {
    if (entry) store.delete(key);
    stats.misses++;
    return undefined;
  }
  stats.hits++;
  return entry.value;
}

function set(key, value, ttlSec) {
  // store a copy so later mutations of the source object don't leak into the cache
  store.set(key, { value: JSON.parse(JSON.stringify(value)), expires: Date.now() + ttlSec * 1000 });
  stats.sets++;
}

// Delete every key that starts with prefix (e.g. "rooms:" or "availability:<roomId>")
function invalidate(prefix) {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
      stats.invalidations++;
    }
  }
}

// Express middleware: cache-aside for GET responses.
// Adds X-Cache: HIT|MISS so the behaviour is visible in tests / devtools.
function cacheResponse(keyFn, ttlSec) {
  return (req, res, next) => {
    const key = keyFn(req);
    // Browsers must revalidate (ETag) so they never show stale data after a staff edit
    res.set('Cache-Control', 'private, no-cache');
    const hit = get(key);
    if (hit !== undefined) {
      res.set('X-Cache', 'HIT');
      return res.json(hit);
    }
    res.set('X-Cache', 'MISS');
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode === 200) set(key, body, ttlSec);
      return originalJson(body);
    };
    next();
  };
}

module.exports = {
  get,
  set,
  invalidate,
  cacheResponse,
  stats: () => ({ ...stats, keys: store.size }),
};
