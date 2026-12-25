import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Reviews a practice design round: prints the 45-minute plan as clock times, compares the phases you
 * actually ran with the plan, and applies the course's rubric rule to three sets of scores.
 * Input: mock-round.txt in the same folder. Run with: java MockReview.java
 */
public class MockReview {

    /** One phase of the 45-minute SDE-2 round and the minutes the plan gives it. */
    record Phase(String name, int planned) {}

    static final List<Phase> PLAN = List.of(
            new Phase("requirements", 5),
            new Phase("estimates", 5),
            new Phase("api-and-data", 8),
            new Phase("high-level-design", 12),
            new Phase("deep-dives", 12),
            new Phase("wrap-up", 3));

    /** The eight rubric dimensions, each scored 1 to 4, in the order the scores appear in the file. */
    static final List<String> DIMENSIONS = List.of("requirements", "estimation", "api", "hld",
            "deepdives", "tradeoffs", "reliability", "communication");

    record Scores(String candidate, List<Integer> values) {
        double mean() { return values.stream().mapToInt(Integer::intValue).average().orElse(0); }
    }

    public static void main(String[] args) throws Exception {
        LocalTime start = LocalTime.of(0, 0);
        Map<String, Integer> endMinute = new LinkedHashMap<>();
        List<Scores> scores = new ArrayList<>();

        for (String line : Files.readAllLines(Path.of("mock-round.txt"))) {
            String[] f = line.trim().split("\\s+");
            if (f[0].isEmpty() || f[0].startsWith("#")) continue;      // blank lines and comments
            switch (f[0]) {
                case "start" -> start = LocalTime.parse(f[1]);
                case "end" -> endMinute.put(f[1], Integer.parseInt(f[2]));
                case "score" -> {
                    List<Integer> v = new ArrayList<>();
                    for (int i = 2; i < f.length; i++) v.add(Integer.parseInt(f[i]));
                    if (v.size() != DIMENSIONS.size()) throw new IllegalArgumentException("need 8 scores: " + line);
                    scores.add(new Scores(f[1], v));
                }
                default -> throw new IllegalArgumentException("unknown line: " + line);
            }
        }

        // 1. The plan as clock times, so you can glance at a watch during the round.
        System.out.println("45-minute plan, starting at " + start);
        int minute = 0;
        for (Phase p : PLAN) {
            System.out.printf("  %s-%s  %-18s %2d min%n",
                    start.plusMinutes(minute), start.plusMinutes(minute + p.planned()), p.name(), p.planned());
            minute += p.planned();
        }

        // 2. Your round against the plan. Drift is how far behind the plan you were when the phase ended.
        System.out.println();
        System.out.println("Your round against the plan");
        System.out.println("  phase               planned  actual  behind at the end");
        int plannedEnd = 0, previousEnd = 0;
        String worst = "";
        int worstOverrun = 0;
        List<String> squeezed = new ArrayList<>();
        for (Phase p : PLAN) {
            plannedEnd += p.planned();
            int end = endMinute.getOrDefault(p.name(), previousEnd);
            int actual = end - previousEnd;
            System.out.printf("  %-18s %5d %7d %9s%n", p.name(), p.planned(), actual, signed(end - plannedEnd));
            if (actual - p.planned() > worstOverrun) { worstOverrun = actual - p.planned(); worst = p.name(); }
            if (actual < p.planned()) squeezed.add(p.name() + " got " + actual + " of " + p.planned() + " min");
            previousEnd = end;
        }
        System.out.println("  Biggest overrun: " + worst + " (" + signed(worstOverrun) + " min)");
        System.out.println("  Squeezed: " + (squeezed.isEmpty() ? "nothing" : String.join("; ", squeezed)));

        // 3. The rubric rule: a mean of 3 or more with no score of 1 suggests a hire at that level.
        System.out.println();
        System.out.println("Rubric (1-4 on each of 8 dimensions)");
        for (Scores s : scores) {
            System.out.printf("  %s  %s  mean %.2f  -> %s%n", s.candidate(), s.values(), s.mean(), verdict(s));
        }
    }

    static String verdict(Scores s) {
        for (int i = 0; i < s.values().size(); i++) {
            if (s.values().get(i) == 1) return "no hire at this level: a 1 on " + DIMENSIONS.get(i);
        }
        return s.mean() >= 3.0 ? "suggests a hire at this level" : "below the bar: mean under 3";
    }

    static String signed(int n) { return (n > 0 ? "+" : "") + n; }
}
