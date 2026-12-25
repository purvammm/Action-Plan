import java.util.List;

/**
 * Availability targets as downtime you can afford, and what happens when components are chained or
 * duplicated. Run with: java Nines.java
 */
public class Nines {

    static final double MONTH_MIN = 30 * 24 * 60;     // 43,200 minutes in a 30-day month
    static final double YEAR_MIN = 365 * 24 * 60;     // 525,600 minutes in a year

    public static void main(String[] args) {
        System.out.println("Downtime budget: (1 - availability) x the period");
        System.out.println("  target     a 30-day month     a 365-day year");
        for (double a : List.of(0.99, 0.999, 0.9995, 0.9999, 0.99999)) {
            System.out.printf("  %-9s  %-17s  %s%n",
                    pct(a), duration((1 - a) * MONTH_MIN), duration((1 - a) * YEAR_MIN));
        }

        // Components in series: a redirect needs every one of them, so availabilities multiply.
        // Planning numbers for the SangamLink redirect path (course assumptions, not vendor promises).
        double lb = 0.9999, service = 0.9995, cache = 0.999, db = 0.9995;
        double serial = lb * service * cache;
        System.out.println();
        System.out.println("In series (load balancer, then redirect service, then Valkey):");
        System.out.printf("  %s x %s x %s = %s  (%s a month)%n",
                pct(lb), pct(service), pct(cache), pct(serial), duration((1 - serial) * MONTH_MIN));

        // A fallback in parallel: the read succeeds if Valkey OR PostgreSQL answers.
        // 1 - P(both down), which is only true when their failures are independent.
        double dataTier = 1 - (1 - cache) * (1 - db);
        double withFallback = lb * service * dataTier;
        System.out.println("With a fallback to PostgreSQL when Valkey is down (independent failures):");
        System.out.printf("  data tier 1 - (1 - %s)(1 - %s) = %s%n", pct(cache), pct(db), pct(dataTier));
        System.out.printf("  whole path %s  (%s a month)%n", pct(withFallback), duration((1 - withFallback) * MONTH_MIN));

        // What each of two serial tiers must reach for the whole path to meet a 99.99% target.
        double target = 0.9999;
        double each = Math.sqrt(target);
        System.out.println();
        System.out.printf("For %s end to end with two tiers in series, each needs %s (%s a month)%n",
                pct(target), pct(each), duration((1 - each) * MONTH_MIN));

        // One bad deploy against the budget.
        double budget = (1 - target) * MONTH_MIN;
        System.out.printf("A 10-minute outage uses %.0f%% of the %s monthly budget of %s%n",
                100 * 10 / budget, pct(target), duration(budget));
    }

    /** 0.998401 -> "99.84%", 0.9999995 -> "99.99995%": keep the nines plus one more digit (at most five). */
    static String pct(double a) {
        String raw = String.format("%.8f", a * 100);
        String decimals = raw.substring(raw.indexOf('.') + 1);
        int firstNotNine = 0;
        while (firstNotNine < decimals.length() && decimals.charAt(firstNotNine) == '9') firstNotNine++;
        int keep = Math.min(5, firstNotNine + 2);
        String s = String.format("%." + keep + "f", a * 100).replaceAll("0+$", "").replaceAll("\\.$", "");
        return s + "%";
    }

    /** Minutes to a readable duration: "7 h 12 min", "4 min 19 s", "26 s". */
    static String duration(double minutes) {
        long s = Math.round(minutes * 60);
        long d = s / 86_400, h = s % 86_400 / 3_600, m = s % 3_600 / 60, sec = s % 60;
        if (d > 0) return d + " d " + h + " h " + m + " min";
        if (h > 0) return h + " h " + m + " min" + (sec > 0 ? " " + sec + " s" : "");
        if (m > 0) return m + " min" + (sec > 0 ? " " + sec + " s" : "");
        return sec + " s";
    }
}
