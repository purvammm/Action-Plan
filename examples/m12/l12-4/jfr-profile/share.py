#!/usr/bin/env python3
"""Share of CPU-time samples that have a frame on the stack: a flame graph in numbers."""
import json, subprocess, sys

recording, frames = sys.argv[1], sys.argv[2:]
raw = subprocess.run(["jfr", "print", "--json", "--stack-depth", "64", "--events", "jdk.CPUTimeSample", recording],
                     capture_output=True, text=True, check=True).stdout
events = json.loads(raw)["recording"]["events"]
stacks = []
for e in events:
    st = e["values"].get("stackTrace")
    if st:
        stacks.append([f'{f["method"]["type"]["name"].replace("/", ".")}.{f["method"]["name"]}' for f in st["frames"]])
print(f"  {len(stacks)} CPU-time samples with a stack")
for name in frames:
    hits = sum(1 for s in stacks if any(fr.startswith(name) for fr in s))
    print(f"  {name:<52} {100 * hits / len(stacks):5.1f}%")
# one sample that went through String.matches, printed from Pattern.matches outwards
for e in events:
    st = e["values"].get("stackTrace")
    names = [f'{f["method"]["type"]["name"].replace("/", ".")}.{f["method"]["name"]}' for f in st["frames"]] if st else []
    if "java.util.regex.Pattern.compile" in names and "java.util.regex.Pattern.matches" in names:
        i = names.index("java.util.regex.Pattern.matches")
        print("  one sample that was inside Pattern.compile, from Pattern.matches out to the controller:")
        for f in st["frames"][i:]:
            name = f'{f["method"]["type"]["name"].replace("/", ".")}.{f["method"]["name"]}'
            print(f'    at {name} line {f["lineNumber"]}')
            if name.endswith("CheckoutController.quote"):
                break
        break
