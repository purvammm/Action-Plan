"""Special Exercise 1: add k to exactly one element to maximise the sum of
max(arr[j], arr[j+1]) over all adjacent pairs. Buggy, brute-force and O(n) versions."""
import random


def best_sum_buggy(arr, k=10):
    best = 0
    for i in range(len(arr)):
        arr[i] += k                      # BUG: this change is never undone
        total = 0
        for j in range(len(arr) - 1):
            total += max(arr[j], arr[j + 1])
        best = max(best, total)
    return best


def best_sum_bruteforce(arr, k=10):
    best = float("-inf")
    for i in range(len(arr)):
        trial = arr.copy()               # every trial starts from the original
        trial[i] += k
        total = 0
        for j in range(len(trial) - 1):
            total += max(trial[j], trial[j + 1])
        best = max(best, total)
    return best


def best_sum_undo(arr, k=10):
    best = float("-inf")
    for i in range(len(arr)):
        arr[i] += k                      # try
        total = sum(max(arr[j], arr[j + 1]) for j in range(len(arr) - 1))
        arr[i] -= k                      # undo before the next trial
        best = max(best, total)
    return best


def best_sum_fast(arr, k=10):
    n = len(arr)
    if n < 2:
        return 0
    base = sum(max(arr[j], arr[j + 1]) for j in range(n - 1))
    best = float("-inf")
    for i in range(n):
        old = new = 0
        if i > 0:                        # pair (i-1, i)
            old += max(arr[i - 1], arr[i])
            new += max(arr[i - 1], arr[i] + k)
        if i < n - 1:                    # pair (i, i+1)
            old += max(arr[i], arr[i + 1])
            new += max(arr[i] + k, arr[i + 1])
        best = max(best, base - old + new)
    return best


if __name__ == "__main__":
    assert best_sum_buggy([5, 5, 5, 5]) == 45
    assert best_sum_bruteforce([5, 5, 5, 5]) == 35
    assert best_sum_undo([5, 5, 5, 5]) == 35
    assert best_sum_fast([5, 5, 5, 5]) == 35
    assert best_sum_fast([7]) == 0 and best_sum_bruteforce([7]) == 0
    rnd = random.Random(42)
    for _ in range(3000):
        a = [rnd.randint(-20, 20) for _ in range(rnd.randint(1, 9))]
        k = rnd.randint(0, 15)
        b = best_sum_bruteforce(a, k)
        assert b == best_sum_fast(a, k) == best_sum_undo(list(a), k), (a, k)
    print("array_mutation.py: all checks passed (buggy=45, correct=35, 3000 random cases agree)")
