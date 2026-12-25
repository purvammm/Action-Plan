#!lua name=board
-- The rank card in one round trip: position and score, then the entries with more points.
-- Both calls run on the server one after the other, so no ball can land between them.
-- no-writes lets replicas run it through FCALL_RO.
server.register_function{
  function_name = 'rank_card',
  flags = { 'no-writes' },
  callback = function(keys, args)
    local slot = 4194304                                  -- 2^22, as in the composite score
    local r = server.call('ZREVRANK', keys[1], args[1], 'WITHSCORE')
    if not r then return nil end
    local half = math.floor(tonumber(r[2]) / slot)        -- the points, doubled
    return { r[1], r[2], server.call('ZCOUNT', keys[1], (half + 1) * slot, '+inf') }
  end
}
