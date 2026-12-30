#!/usr/bin/env bash
# QA part 2: run the verify scripts of labs in the clean clone, resumably, within a time budget.
#   run_labs.sh BUDGET_SECONDS lab[:services] ...      services: o (private Ollama), p (with-pg), q (with-qdrant)
# For each lab and mode (sh = ./verify.sh, starter = ./verify.sh --starter, ps = pwsh -File verify.ps1) that has no
# line in results.tsv yet, runs it and appends: lab, mode, exit code, last line, seconds, start (UTC), env label.
# Offline emulation (QA_ONLINE unset): HTTP(S) proxies point at a closed port, uv and Maven run offline, so anything
# that needs a download fails instead of quietly fetching it.
set -u
. /root/.cache/tools/env.sh
BUDGET=$1; shift
CLONE=${QA_CLONE:-/root/.cache/qa-clone}
OUT=${QA_OUT:-/root/.cache/qa2/labs}
mkdir -p "$OUT"
RES="$OUT/results.tsv"
touch "$RES"
export JAVA_HOME=/root/.local/share/mise/installs/java/corretto-25.0.5.1.2
export PATH="$JAVA_HOME/bin:/root/.local/share/mise/installs/maven/3.9.16/apache-maven-3.9.16/bin:$PATH"
LABEL=online
if [ -z "${QA_ONLINE:-}" ]; then
  LABEL=offline
  for v in HTTP_PROXY HTTPS_PROXY ALL_PROXY http_proxy https_proxy all_proxy; do export "$v=http://127.0.0.1:9"; done
  export NO_PROXY=localhost,127.0.0.1,::1 no_proxy=localhost,127.0.0.1,::1
  export UV_OFFLINE=1
  export MAVEN_ARGS="${MAVEN_ARGS:-} -o"
fi
export WITH_PG_WAIT_SECONDS=${WITH_PG_WAIT_SECONDS:-900} WITH_QDRANT_WAIT_SECONDS=${WITH_QDRANT_WAIT_SECONDS:-900}
T0=$SECONDS
for spec in "$@"; do
  lab=${spec%%:*}; svc=""; [ "$spec" != "$lab" ] && svc=${spec#*:}
  modes=${QA_MODES:-sh starter ps}
  for mode in $modes; do
    key="$lab	$mode	"
    grep -q "^$key" "$RES" && continue
    if [ $((SECONDS - T0)) -gt "$BUDGET" ]; then echo "budget reached before $lab $mode"; exit 0; fi
    left=$(( ${QA_DEADLINE:-1600} - (SECONDS - T0) ))
    tmo=${QA_TIMEOUT:-1500}; [ "$left" -lt "$tmo" ] && tmo=$left
    case $mode in
      sh) cmd=(./verify.sh) ;;
      starter) cmd=(./verify.sh --starter) ;;
      ps) cmd=(/root/.cache/tools/pwsh/pwsh -NoProfile -File verify.ps1) ;;
    esac
    wrap=()
    case $svc in *o*) wrap+=(env WITH_OLLAMA_PRIVATE=1 /root/.cache/tools/bin/with-ollama) ;; esac
    case $svc in *p*) wrap+=(/root/.cache/tools/bin/with-pg) ;; esac
    case $svc in *q*) wrap+=(/root/.cache/tools/bin/with-qdrant) ;; esac
    extra=()
    [ "$lab" = m01-inside-the-box ] && extra=(env HF_HUB_OFFLINE=1)
    log="$OUT/$lab.$mode.log"
    start=$(date -u +%H:%M:%S)
    s0=$SECONDS
    echo ">> $lab $mode ($svc) at $start"
    ( cd "$CLONE/labs/$lab" && timeout "$tmo" ${wrap[@]+"${wrap[@]}"} ${extra[@]+"${extra[@]}"} "${cmd[@]}" ) >"$log" 2>&1 </dev/null
    rc=$?
    dur=$((SECONDS - s0))
    if [ $rc = 124 ] && [ "$tmo" -lt "${QA_TIMEOUT:-1500}" ]; then echo "   cut by the call deadline after ${dur}s: not recorded"; mv "$log" "$log.cut"; exit 0; fi
    last=$(grep -v '^\s*$' "$log" | tail -1 | tr '\t' ' ' | cut -c1-120)
    printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$lab" "$mode" "$rc" "$last" "$dur" "$start" "$LABEL" >>"$RES"
    echo "   rc=$rc ${dur}s last: $last"
  done
done
echo "group done in $((SECONDS - T0)) s"
