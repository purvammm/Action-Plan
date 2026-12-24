// Lesson 3.1 · the answers to the "Try it" predictions, checked by a real run.
// Run: java --source 21 PredictCounts.java
public class PredictCounts {
    public static void main(String[] args) {
        int checks = 0;
        for (int i = 0; i < 6; i++)
            for (int j = i + 1; j < 6; j++)
                checks++;
        System.out.println("pairs for n = 6: " + checks);

        int steps = 0;
        for (int len = 1; len < 100; len *= 2)
            for (int i = 0; i < len; i++)
                steps++;
        System.out.println("blocks for n = 100: " + steps);

        for (long n : new long[]{1_000, 50_000, 1_000_000}) {
            System.out.println("n = " + n + ": n^2/1000 = " + n * n / 1000 + ", 50n = " + 50 * n);
        }
    }
}
