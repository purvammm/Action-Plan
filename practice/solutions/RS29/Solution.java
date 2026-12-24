class Solution {
    public int[] ticketCycle(int a, int b, int m, int s) {
        // Phase 1. Invariant: after t rounds the tortoise is at x(t) and the hare at x(2t). They meet
        // at the first t >= 1 with x(t) == x(2t): t is at least mu and a multiple of lambda.
        int tortoise = next(s, a, b, m), hare = next(next(s, a, b, m), a, b, m);
        Trace.row("phase", 1, "tortoise", tortoise, "hare", hare); // @trace
        while (tortoise != hare) {
            tortoise = next(tortoise, a, b, m);
            hare = next(next(hare, a, b, m), a, b, m);
            Trace.row("phase", 1, "tortoise", tortoise, "hare", hare); // @trace
        }
        // Phase 2. The tortoise restarts at x(0) and both move one step at a time, so after i steps
        // they are at x(i) and x(t + i); these are equal exactly from i = mu on.
        int mu = 0;
        tortoise = s;
        Trace.row("phase", 2, "tortoise", tortoise, "hare", hare, "mu", mu); // @trace
        while (tortoise != hare) {
            tortoise = next(tortoise, a, b, m);
            hare = next(hare, a, b, m);
            mu++;
            Trace.row("phase", 2, "tortoise", tortoise, "hare", hare, "mu", mu); // @trace
        }
        // Phase 3. Walk once round the cycle from x(mu) to measure its length.
        int lambda = 1;
        hare = next(tortoise, a, b, m);
        Trace.row("phase", 3, "tortoise", tortoise, "hare", hare, "lambda", lambda); // @trace
        while (tortoise != hare) {
            hare = next(hare, a, b, m);
            lambda++;
            Trace.row("phase", 3, "tortoise", tortoise, "hare", hare, "lambda", lambda); // @trace
        }
        return new int[]{mu, lambda};
    }

    private static int next(int x, int a, int b, int m) {
        return (int) (((long) a * x + b) % m);            // a * x reaches 10^18: multiply in long
    }
}
