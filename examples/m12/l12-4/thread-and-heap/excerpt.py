#!/usr/bin/env python3
"""Print the lock holder and one waiter from a jcmd Thread.print dump, keeping only the frames that matter."""
import re, sys

blocks = open(sys.argv[1]).read().split('\n\n')
def show(title, block):
    lines = block.splitlines()
    print(title)
    print(' ' + next(l for l in lines if 'java.lang.Thread.State' in l).strip())
    keep = [l for l in lines if l.strip().startswith(('at in.rasoirush', '- locked <', '- waiting to lock <'))]
    for l in keep:
        print('    ' + re.sub(r'<0x[0-9a-f]+>', '<0x...>', l.strip()))

holder = next(b for b in blocks if '- locked <' in b and 'PaySetuTokens' in b)
waiter = next(b for b in blocks if '- waiting to lock <' in b and 'PaySetuTokens' in b)
show('  the holder:', holder)
show('  one of the waiters:', waiter)
