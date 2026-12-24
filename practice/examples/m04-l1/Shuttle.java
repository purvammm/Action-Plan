public class Shuttle {
    // trips(n): how many trips a two-seat shuttle needs to carry n passengers.
    static int tripsBuggy(int n) {
        if (n == 0) return 0;                          // misses n = -1, which odd n reaches
        return 1 + tripsBuggy(n - 2);
    }

    static int trips(int n) {
        if (n <= 0) return 0;                          // every smallest input the recursion can reach
        return 1 + trips(n - 2);
    }

    public static void main(String[] args) {
        System.out.println("trips(4) = " + tripsBuggy(4));
        try {
            System.out.println("trips(5) = " + tripsBuggy(5));
        } catch (StackOverflowError e) {
            System.out.println("trips(5): StackOverflowError");
        }
        System.out.println("fixed trips(5) = " + trips(5));
    }
}
