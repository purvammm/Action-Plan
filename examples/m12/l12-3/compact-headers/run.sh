#!/usr/bin/env bash
# The same objects, with 12-byte (default on JDK 25) and 8-byte (JEP 519) object headers.
set -euo pipefail
javac -d out HeaderSize.java
java -Xmx512m -cp out HeaderSize
java -Xmx512m -XX:+UseCompactObjectHeaders -cp out HeaderSize
rm -rf out
