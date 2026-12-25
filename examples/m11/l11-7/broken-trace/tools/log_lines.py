# Prints "[application] [traceId-spanId] message" for the business log lines; "[no trace]" when the MDC was empty.
import re, sys

for path in sys.argv[1:]:
    for line in open(path, encoding='utf-8'):
        if not re.search(r'placing|reserving stock|sending SMS', line):
            continue
        app = re.search(r'\[([a-z]+-service)\]', line).group(1)
        corr = re.search(r'\[([0-9a-f]{32}-[0-9a-f]{16})\]', line)
        message = line.rstrip('\n').split(' : ', 1)[1]
        print(f"  [{app}] [{corr.group(1) if corr else 'no trace'}] {message}")
