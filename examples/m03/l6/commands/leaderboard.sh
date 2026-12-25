#!/usr/bin/env bash
# The sorted-set commands behind SangamOne Fantasy's live leaderboard, on Valkey 9.2.
# Runs against VALKEY_HOST:VALKEY_PORT (default localhost:6379). With the course's Compose file:
#   VALKEY_CLI="docker compose exec -T valkey valkey-cli --no-raw" bash leaderboard.sh
set -euo pipefail
CLI=${VALKEY_CLI:-"valkey-cli -h ${VALKEY_HOST:-localhost} -p ${VALKEY_PORT:-6379} --no-raw"}
show() { echo "valkey> $*"; $CLI "$@"; }                   # print a command, then run it

echo "== 1. Five entries after 14 overs: the member is the entry number, the score its points"
show ZADD final 412.5 e17 398 e5 412.5 e3 377 e42 360.5 e8
show ZREVRANGE final 0 -1 WITHSCORES
echo "# e3 and e17 tie on 412.5. Equal scores are ordered by the member's bytes (reversed here),"
echo "# so e3 comes before e17: an order that means nothing to a player."

echo
echo "== 2. Ball 14.3: the opener hits a four (5 points); e3 has him as captain (2x), e42 as vice-captain (1.5x)"
show ZINCRBY final 10 e3
show ZINCRBY final 7.5 e42
show ZINCRBY final 5 e17
echo "# The same ball delivered twice: ZINCRBY adds again, so e17 is now 5 points too high."
show ZINCRBY final 5 e17
echo "# Writing the new total instead is idempotent: once or twice, e17 ends at 417.5."
show ZADD final 417.5 e17
show ZADD final 417.5 e17
show ZREVRANGE final 0 -1 WITHSCORES

echo
echo "== 3. Kavya owns e42: her position (0-based) and score in one call, her rank, her neighbours"
show ZREVRANK final e42 WITHSCORE
echo "# Rank = 1 + the number of entries with more points:"
show ZCOUNT final "(384.5" +inf
show ZREVRANGE final 1 3 WITHSCORES

echo
echo "== 4. Composite scores: half-points x 2^22 + (2^22 - 1 - entry number)"
echo "# On equal points the earlier entry sorts first. Doubles hold whole numbers exactly up to 2^53."
echo "# The same five entries, plus e2, which also has 422.5 points (845 half-points):"
c() { echo $(( $1 * 4194304 + 4194303 - $2 )); }
show ZADD board "$(c 845 3)" e3 "$(c 835 17)" e17 "$(c 796 5)" e5 "$(c 769 42)" e42 "$(c 721 8)" e8 "$(c 845 2)" e2
show ZREVRANGE board 0 -1
echo "# Entries with more than 422.5 points, then entries with exactly 422.5:"
show ZCOUNT board "$(( 846 * 4194304 ))" +inf
show ZCOUNT board "$(( 845 * 4194304 ))" "$(( 846 * 4194304 - 1 ))"
echo "# So e2 and e3 share rank 1 and e17 is rank 3; e2 is listed first because it joined first."

echo
echo "== 5. The rank card in one round trip: a Valkey function (rank_card.lua) that replicas can run"
echo 'valkey> FUNCTION LOAD REPLACE "$(cat rank_card.lua)"'
$CLI FUNCTION LOAD REPLACE "$(cat rank_card.lua)"
show FCALL_RO rank_card 1 board e42
echo "# Position 4 (0-based), the composite score, and 4 entries ahead: Kavya's rank is 5."
echo "# A private league of friends is a view: ZMSCORE reads their scores, the API sorts them."
show ZMSCORE board e42 e5 e8

echo
echo "== 6. Encoding and clean-up"
echo "# Small sorted sets are a compact listpack; past 128 members (or 64-byte members) Valkey 9.2 uses a B+ tree."
show OBJECT ENCODING board
echo "# After the final standings are safely in PostgreSQL, the live board expires a day later."
show EXPIRE board 86400
show TTL board
