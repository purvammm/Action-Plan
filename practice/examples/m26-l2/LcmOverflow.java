public class LcmOverflow {
    static int gcd(int a, int b) {
        return b == 0 ? a : gcd(b, a % b);
    }

    public static void main(String[] args) {
        int a = 99_991, b = 99_989;                 // two signal cycles, in seconds
        long wrong = a * b / gcd(a, b);             // int * int overflows before the widening
        long right = (long) a / gcd(a, b) * b;      // widen and divide first
        System.out.println("wrong: " + wrong);
        System.out.println("right: " + right);
    }
}
