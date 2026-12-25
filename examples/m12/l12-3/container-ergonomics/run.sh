#!/usr/bin/env bash
# What HotSpot chooses when it believes it has a given amount of memory and CPUs.
# Here -XX:MaxRAM and -XX:ActiveProcessorCount stand in for a container limit;
# in a pod the JVM reads the same numbers from cgroups (UseContainerSupport).
set -euo pipefail
pick() { # java binary, then JVM options: print GC, max heap, initial heap, compact headers
  local j="$1"; shift
  "$j" "$@" -XX:+PrintFlagsFinal -version 2>/dev/null | awk '
    / MaxHeapSize /       { max = $4 / 1048576 }
    / InitialHeapSize /   { init = $4 / 1048576 }
    / UseSerialGC /       { if ($4 == "true") gc = "Serial" }
    / UseG1GC /           { if ($4 == "true") gc = "G1" }
    / UseZGC /            { if ($4 == "true") gc = "ZGC" }
    / UseCompactObjectHeaders / { coh = $4 }
    END { printf "%-6s max heap %5d MB  initial %4d MB  compact headers %s\n", gc, max, init, coh }'
}
row() { local label="$1"; shift; printf '%-34s %s' "$label" "$(pick "$@")"; echo; }

echo "== JDK 25 ($(java -version 2>&1 | head -1 | cut -d'"' -f2)): defaults for a given limit"
row "128 MB, 1 CPU"                java -XX:MaxRAM=128m -XX:ActiveProcessorCount=1
row "512 MB, 1 CPU"                java -XX:MaxRAM=512m -XX:ActiveProcessorCount=1
row "1 GB, 1 CPU"                  java -XX:MaxRAM=1g   -XX:ActiveProcessorCount=1
row "2 GB, 2 CPUs"                 java -XX:MaxRAM=2g   -XX:ActiveProcessorCount=2
row "2 GB, 2 CPUs, MaxRAMPercentage=75" java -XX:MaxRAM=2g -XX:ActiveProcessorCount=2 -XX:MaxRAMPercentage=75
row "2 GB, 2 CPUs, -Xmx1g"         java -XX:MaxRAM=2g   -XX:ActiveProcessorCount=2 -Xmx1g
row "2 GB, 2 CPUs, -XX:+UseZGC"    java -XX:MaxRAM=2g   -XX:ActiveProcessorCount=2 -XX:+UseZGC
row "4 GB, 4 CPUs"                 java -XX:MaxRAM=4g   -XX:ActiveProcessorCount=4

echo "== JDK 27 ($("$JDK27_HOME/bin/java" -version 2>&1 | head -1 | cut -d'"' -f2)): the same 1-CPU machine"
row "1 CPU (JEP 523, JEP 534)"     "$JDK27_HOME/bin/java" -XX:ActiveProcessorCount=1 -Xmx128m
"$JDK27_HOME/bin/java" -XX:MaxRAM=512m -version 2>&1 | grep -i 'MaxRAM' || true
