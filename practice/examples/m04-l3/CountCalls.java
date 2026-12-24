import java.util.Arrays;

public class CountCalls {
    static int calls;

    static int fib(int n) {
        calls++;
        if (n <= 1) return n;
        return fib(n - 1) + fib(n - 2);
    }

    static int fibMemo(int n, int[] memo) {
        calls++;
        if (n <= 1) return n;
        if (memo[n] != -1) return memo[n];
        memo[n] = fibMemo(n - 1, memo) + fibMemo(n - 2, memo);
        return memo[n];
    }

    public static void main(String[] args) {
        calls = 0;
        fib(6);
        System.out.println("plain fib(6): " + calls + " calls");
        int[] memo = new int[7];
        Arrays.fill(memo, -1);
        calls = 0;
        fibMemo(6, memo);
        System.out.println("memoised fib(6): " + calls + " calls");
    }
}
