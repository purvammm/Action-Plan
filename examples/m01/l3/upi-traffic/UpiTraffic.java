/**
 * From a public monthly volume to requests a second and requests in flight.
 * Calibration figure: NPCI reported 24,715 million UPI transactions in November 2026 (a 30-day month).
 * Peak factors, the 10% share and the time per payment are course assumptions, not NPCI figures.
 * Run with: java UpiTraffic.java
 */
public class UpiTraffic {

    static final double MONTHLY_VOLUME = 24_715_000_000d;   // NPCI, November 2026
    static final int DAYS = 30;
    static final int SECONDS_A_DAY = 86_400;                 // about 10^5 when you round in your head

    public static void main(String[] args) {
        double perDay = MONTHLY_VOLUME / DAYS;
        double average = perDay / SECONDS_A_DAY;

        System.out.println("UPI, November 2026 (NPCI): 24,715 million transactions in 30 days");
        System.out.printf("  per day          %,9.1f million%n", perDay / 1e6);
        System.out.printf("  average          %,9.0f a second (%.1f million / 86,400 s)%n", average, perDay / 1e6);
        for (double factor : new double[] {2, 3, 5}) {
            System.out.printf("  peak, factor %.0f   %,9.0f a second%n", factor, average * factor);
        }

        // The head-math version: 24.7 billion / 30 = 0.82 billion a day; / 10^5 s = 8,200 a second.
        double rough = 0.82e9 / 1e5;
        System.out.printf("  rounded in your head: %,.0f a second (%.0f%% low, fine for a design)%n",
                rough, 100 * (1 - rough / average));

        // SangamPay plans for a 10% share of the network.
        double share = 0.10, peakFactor = 3;
        double payAverage = average * share;
        double payPeak = payAverage * peakFactor;
        System.out.println();
        System.out.println("SangamPay at a 10% share, peak factor 3");
        System.out.printf("  per day          %,9.1f million%n", perDay * share / 1e6);
        System.out.printf("  average          %,9.0f a second%n", payAverage);
        System.out.printf("  peak             %,9.0f a second%n", payPeak);

        // Little's law: requests in flight L = arrival rate (lambda) x time each one spends inside (W).
        System.out.println();
        System.out.println("Little's law at SangamPay's peak: L = lambda x W");
        double w = 3.0;                                          // seconds from request to final status
        System.out.printf("  %-37s -> %,7.0f in flight%n", "every payment takes 3 s", payPeak * w);
        double slowShare = 0.05, slowW = 30.0;                  // a slow bank holds 5% of payments for 30 s
        double mixed = payPeak * ((1 - slowShare) * w + slowShare * slowW);
        System.out.printf("  %-37s -> %,7.0f in flight%n", "5% of them wait 30 s for a slow bank", mixed);
        System.out.printf("  so one slow dependency raises the concurrency the service must hold by %.0f%%%n",
                100 * (mixed / (payPeak * w) - 1));
    }
}
