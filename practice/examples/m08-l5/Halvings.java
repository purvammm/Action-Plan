public class Halvings {
    public static void main(String[] args) {
        double lo = 0, hi = 1000;
        int steps = 0;
        while (hi - lo > 1e-6) {
            double mid = lo + (hi - lo) / 2;
            if (mid * mid * mid >= 500) hi = mid;      // any monotone test: here, the cube root of 500
            else lo = mid;
            steps++;
        }
        System.out.printf("%d halvings, cube root of 500 = %.6f%n", steps, hi);
    }
}
