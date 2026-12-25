#!/usr/bin/env bash
# Runs ApplicationModules.verify() on both versions of the monolith, then one module test.
set -uo pipefail
echo "== 1. verify() on the tangled version"
"$MVNW" -q -ntp -o test -Dtest=TangledModularityTests > tangled.log 2>&1
echo "build exit code: $?"
awk '/^org.springframework.modulith.core.Violations/ {f = 1} f && /^\tat / {exit} f' tangled.log
rm -f tangled.log
echo "== 2. verify() on the modular version"
"$MVNW" -q -ntp -o test -Dtest=ModularityTests 2>&1 | grep -E '^(# |> Logical|  [+o] |verify)'
echo "== 3. @ApplicationModuleTest for the order module"
"$MVNW" -q -ntp -o test -Dtest=OrderModuleTests 2>&1 \
  | sed -n -E 's/^.*(ModuleContextCustomizer|ScanPackageCustomizer) : (.+)$/\2/p; /^(PaymentService bean|OrderPlaced published)/p' \
  | grep -v -E '^> (Logical name|Base package|Excluded)'
