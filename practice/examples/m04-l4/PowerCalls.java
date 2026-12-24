public class PowerCalls {
    static int calls;

    static double power(double x, long e) {
        calls++;
        if (e == 0) return 1.0;
        double half = power(x, e / 2);
        return e % 2 == 0 ? half * half : half * half * x;
    }

    public static void main(String[] args) {
        calls = 0;
        double v = power(2.0, 13);
        System.out.println("power(2.0, 13) = " + v + " in " + calls + " calls");
    }
}
