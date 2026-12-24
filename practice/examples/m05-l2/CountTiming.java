import java.util.HashMap;
import java.util.Map;
import java.util.Random;

// Counting 10^7 lower-case letters with an int[26] and with HashMap.merge. Timings depend on the
// machine and the JIT warming up, so the program runs three rounds and prints each.
// Run: java --source 21 CountTiming.java
public class CountTiming {
    public static void main(String[] args) {
        int n = 10_000_000;
        char[] s = new char[n];
        Random rnd = new Random(5);
        for (int i = 0; i < n; i++) s[i] = (char) ('a' + rnd.nextInt(26));
        for (int round = 1; round <= 3; round++) {
            long t0 = System.nanoTime();
            int[] counts = new int[26];
            for (char ch : s) counts[ch - 'a']++;
            long t1 = System.nanoTime();
            Map<Character, Integer> map = new HashMap<>();
            for (char ch : s) map.merge(ch, 1, Integer::sum);
            long t2 = System.nanoTime();
            System.out.printf("round %d: int[26] %.1f ms, HashMap.merge %.1f ms (both count %d a's)%n",
                    round, (t1 - t0) / 1e6, (t2 - t1) / 1e6, counts[0], map.get('a'));
        }
    }
}
