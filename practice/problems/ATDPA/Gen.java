import java.util.*;

// Prints one input for Frog 1. Arguments: mode n seed.
//   random: heights from 1 to 10^4
//   zigzag: heights alternate between low and high values, so the cheapest route jumps two stones
//           at a time along the low ones
//   ramp:   heights rise and fall in long slopes, so most single jumps are cheap and a greedy
//           look at the next two stones is often tempted the wrong way
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]);
        Random rnd = new Random(Long.parseLong(args[2]));
        StringBuilder sb = new StringBuilder();
        sb.append(n).append('\n');
        for (int i = 0; i < n; i++) {
            int h = switch (mode) {
                case "random" -> 1 + rnd.nextInt(10_000);
                case "zigzag" -> i % 2 == 0 ? 1 + rnd.nextInt(100) : 9_900 + rnd.nextInt(101);
                case "ramp" -> {
                    int phase = i % 2_000;
                    yield 1 + (phase < 1_000 ? phase * 9 : (2_000 - phase) * 9) + rnd.nextInt(10);
                }
                default -> throw new IllegalArgumentException("unknown mode " + mode);
            };
            sb.append(h).append(i + 1 < n ? ' ' : '\n');
        }
        System.out.print(sb);
    }
}
