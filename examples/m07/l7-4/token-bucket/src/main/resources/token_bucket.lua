-- Token bucket. KEYS[1] = bucket key; ARGV[1] = capacity; ARGV[2] = refill per second; ARGV[3] = cost.
-- Returns {allowed (1 or 0), whole tokens left, milliseconds until the request could succeed}.
local capacity = tonumber(ARGV[1])
local rate = tonumber(ARGV[2])
local cost = tonumber(ARGV[3])

local time = redis.call('TIME')                        -- the server's clock, the same for every pod
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)

local state = redis.call('HMGET', KEYS[1], 'tokens', 'updated')
local tokens = tonumber(state[1]) or capacity           -- a new client starts with a full bucket
local updated = tonumber(state[2]) or now
tokens = math.min(capacity, tokens + (now - updated) * rate / 1000)

local allowed, wait = 0, 0
if tokens >= cost then
  tokens = tokens - cost
  allowed = 1
else
  wait = math.ceil((cost - tokens) * 1000 / rate)
end

redis.call('HSET', KEYS[1], 'tokens', tokens, 'updated', now)
redis.call('PEXPIRE', KEYS[1], math.ceil(capacity * 1000 / rate))  -- an idle bucket is full again: drop it
return { allowed, math.floor(tokens), wait }
