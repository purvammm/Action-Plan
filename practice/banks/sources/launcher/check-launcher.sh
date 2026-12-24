#!/usr/bin/env bash
# check-launcher.sh · runs the two launcher files with every JDK given as an argument (a JDK home
# folder), or with the java on PATH when none is given, and prints what each one did.
#   bash check-launcher.sh                       # the java on PATH
#   bash check-launcher.sh /path/jdk-21 /path/jdk-25
cd "$(dirname "$0")"
homes=("$@"); [ ${#homes[@]} -eq 0 ] && homes=("")
for h in "${homes[@]}"; do
  j="${h:+$h/bin/}java"
  echo "== $("$j" -version 2>&1 | head -1)"
  for f in LaunchFirst.java LaunchSecond.java; do
    out=$("$j" --source 21 "$f" 2>&1); code=$?
    echo "   $f -> exit $code: $(echo "$out" | head -1)"
  done
done
