public class TrRecursion1 {
    // Meant to count the ways to climb n steps taking 1 or 2 steps at a time.
    static int ways(int n) {
        if (n <= 1) return n;
        return ways(n - 1) + ways(n - 2);
    }

    public static void main(String[] args) {
        System.out.println(ways(1));
        System.out.println(ways(2));
        System.out.println(ways(4));
    }
}
