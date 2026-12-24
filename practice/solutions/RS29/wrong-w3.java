// Wrong version w3 of RS29: Reporting the meeting time as the cycle length (generated from the reference by tools/run-java.mjs)
class Solution {
    public int[] ticketCycle(int a, int b, int m, int s) {
        int tortoise = next(s, a, b, m), hare = next(next(s, a, b, m), a, b, m), steps = 1;
        while (tortoise != hare) {
            tortoise = next(tortoise, a, b, m);
            hare = next(next(hare, a, b, m), a, b, m);
            steps++;
        }
        int mu = 0;
        tortoise = s;
        while (tortoise != hare) {
            tortoise = next(tortoise, a, b, m);
            hare = next(hare, a, b, m);
            mu++;
        }
        return new int[]{mu, steps};                      // the meeting time, taken as the cycle length
    }

    private static int next(int x, int a, int b, int m) {
        return (int) (((long) a * x + b) % m);
    }
}
