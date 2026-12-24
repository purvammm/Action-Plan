import java.util.Random;

// Lab investigation for module 9: three ways to write the words of a long route in reverse order.
// All three pass the P0151 harness (its inputs have at most 10 000 characters); this program
// measures how their time grows when the number of words doubles.
// Run: java --source 21 BuildTiming.java        (or: java --source 21 BuildTiming.java 5000 to start smaller)
public class BuildTiming {
    public static void main(String[] args) {
        int start = args.length > 0 ? Integer.parseInt(args[0]) : 10_000;
        int[] sizes = {start, start * 2, start * 4};
        String[] names = {"append from the back", "insert(0, word)", "word + \" \" + result"};
        double[][] ms = new double[3][sizes.length];
        boolean agree = true;
        for (int round = 0; round < 2; round++) {                 // round 0 warms up the JIT
            for (int k = 0; k < sizes.length; k++) {
                String[] words = route(sizes[k], 42 + k);
                String expected = null;
                for (int b = 0; b < 3; b++) {
                    double best = Double.MAX_VALUE;
                    String out = null;
                    for (int rep = 0; rep < 3; rep++) {           // keep the fastest of three runs
                        long t0 = System.nanoTime();
                        out = build(b, words);
                        best = Math.min(best, (System.nanoTime() - t0) / 1e6);
                    }
                    if (expected == null) expected = out;
                    else if (!expected.equals(out)) agree = false;
                    ms[b][k] = best;
                }
            }
        }
        System.out.printf("time in ms                %10s %10s %10s   growth%n",
                "n=" + sizes[0], "n=" + sizes[1], "n=" + sizes[2]);
        for (int b = 0; b < 3; b++) {
            System.out.printf("%-24s %10.2f %10.2f %10.2f   %4.1fx%n", names[b], ms[b][0], ms[b][1], ms[b][2], ms[b][2] / ms[b][1]);
        }
        System.out.println("growth = time at the largest n / time at the middle n; n = number of words");
        System.out.println(agree ? "all three builders return the same text" : "MISMATCH between builders");
    }

    static String build(int how, String[] words) {
        switch (how) {
            case 0 -> {                                            // O(total length)
                StringBuilder sb = new StringBuilder();
                for (int i = words.length - 1; i >= 0; i--) {
                    sb.append(words[i]);
                    if (i > 0) sb.append(' ');
                }
                return sb.toString();
            }
            case 1 -> {                                            // each insert shifts everything written
                StringBuilder sb = new StringBuilder();
                for (String w : words) {
                    if (sb.length() > 0) sb.insert(0, ' ');
                    sb.insert(0, w);
                }
                return sb.toString();
            }
            default -> {                                           // each step copies the whole result
                String result = "";
                for (String w : words) result = result.isEmpty() ? w : w + " " + result;
                return result;
            }
        }
    }

    // n station-like words of 3 to 9 lower-case letters, from a fixed seed.
    static String[] route(int n, long seed) {
        Random rnd = new Random(seed);
        String[] words = new String[n];
        for (int i = 0; i < n; i++) {
            char[] w = new char[3 + rnd.nextInt(7)];
            for (int j = 0; j < w.length; j++) w[j] = (char) ('a' + rnd.nextInt(26));
            words[i] = new String(w);
        }
        return words;
    }
}
