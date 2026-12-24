// Two facts that decide whether a self-check really checks anything.
public class Assertions {
    static int checks = 0;

    static boolean counted() {
        checks++;
        return true;
    }

    public static void main(String[] args) {
        // 1. Java skips assert statements unless the JVM runs with -ea (enable assertions).
        assert counted() : "never fails";
        System.out.println("assert evaluated its condition " + checks + " time(s)");

        // 2. Comparing by subtraction overflows at the extremes of int.
        int a = 0, b = Integer.MIN_VALUE;
        System.out.println("0 - Integer.MIN_VALUE = " + (a - b));
        System.out.println("a > b: " + (a > b) + ", a - b > 0: " + (a - b > 0));
        try {
            Math.subtractExact(a, b);
        } catch (ArithmeticException e) {
            System.out.println("Math.subtractExact(a, b) throws: " + e.getMessage());
        }
    }
}
