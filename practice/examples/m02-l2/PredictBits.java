// Lesson 2.2 · try-it 1: predict both numbers.
public class PredictBits {
    public static void main(String[] args) {
        int x = 52;                                // 110100 in binary
        System.out.println((x & (x - 1)) + " " + (x & -x));
    }
}
