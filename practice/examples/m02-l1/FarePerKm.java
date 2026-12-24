// Lesson 2.1 · try-it 3: the buggy line and the fixed line, on the same inputs.
public class FarePerKm {
    static long buggy(int paisePerKm, int km) {
        long total = paisePerKm * km;          // the bug: int times int
        return total;
    }
    static long fixed(int paisePerKm, int km) {
        long total = (long) paisePerKm * km;   // widen one operand first
        return total;
    }
    public static void main(String[] args) {
        int paisePerKm = 150_000, km = 30_000;    // a Rs 1 500 per km charter over 30 000 km
        System.out.println("buggy: " + buggy(paisePerKm, km));
        System.out.println("fixed: " + fixed(paisePerKm, km));
    }
}
