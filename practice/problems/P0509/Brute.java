class Brute {
    // The recurrence written as recursion: obviously correct, and exponential
    // (2 * F(n + 1) - 1 calls, which is 2 692 537 for n = 30).
    public int fib(int n) {
        return n < 2 ? n : fib(n - 1) + fib(n - 2);
    }
}
