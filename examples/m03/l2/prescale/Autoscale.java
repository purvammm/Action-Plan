// Autoscale.java: reactive autoscaling against pre-scaling for the T20 final's toss (a simulation).
// SangamOne Fantasy locks every team at the toss, so team edits peak in the last ten minutes before it.
// Run: java Autoscale.java
import java.util.ArrayList;
import java.util.List;

public class Autoscale {

    // Assumptions (simplified). Time is in seconds relative to the toss (0).
    static final double POD_RPS = 400;        // one pod (2 vCPU JVM) serves 400 requests a second at 100% CPU
    static final double TARGET = 0.6;         // autoscaler target: 60% CPU
    static final int SYNC_S = 15;             // the autoscaler decides every 15 s (Kubernetes HPA default)
    static final int METRIC_LAG_S = 30;       // CPU is averaged over the last 30 s, so the signal lags
    static final int POD_START_S = 60;        // schedule, pull, start the JVM, pass the readiness probe
    static final int WARM_UP_S = 60;          // a cold JVM (JIT still compiling) serves half as much at first
    static final double SLOW_ABOVE = 0.85;    // above 85% CPU, queueing pushes p99 past the 200 ms budget
    static final int SPARE_SLOTS = 60;        // pods that fit on nodes already running
    static final int NODE_START_S = 120;      // a new node joins the cluster before its pods can start
    static final int SCALE_DOWN_WINDOW_S = 300; // scale-down stabilisation window (HPA default)
    static final double POD_HOUR_INR = 7546.0 / 730;  // one 2 vCPU server for an hour (course price list)

    // Requests a second: a flat evening, a rush of last-minute edits, the lock at the toss, then browsing.
    static double demand(double t) {
        double[][] points = {{-2400, 6000}, {-1200, 6000}, {-600, 15000}, {-180, 30000}, {-60, 60000},
                {0, 60000}, {120, 18000}, {600, 18000}};
        for (int i = 1; i < points.length; i++) {
            if (t <= points[i][0]) {
                double f = (t - points[i - 1][0]) / (points[i][0] - points[i - 1][0]);
                return points[i - 1][1] + f * (points[i][1] - points[i - 1][1]);
            }
        }
        return points[points.length - 1][1];
    }

    record Result(String name, int[] readyAt, double shed, double slow, double total, double podHours) {}

    static Result simulate(String name, Integer preScaleTo, int preScaleAt) {
        List<Double> readyTimes = new ArrayList<>();             // when each pod becomes ready
        for (int i = 0; i < 25; i++) readyTimes.add(-99999.0);     // 25 pods carry the 6,000 a second evening
        double[] util = new double[700 * 7];                       // CPU utilisation per second
        List<double[]> recommendations = new ArrayList<>();         // {time, desired} for scale-down damping
        double shed = 0, slow = 0, total = 0, podSeconds = 0;
        int minReplicas = 25;
        int[] readyEveryMinute = new int[19];                       // ready pods at -10 … +8 minutes
        for (int t = -2400; t <= 600; t++) {
            final int now = t;
            int ready = (int) readyTimes.stream().filter(r -> r <= now).count();
            double capacity = readyTimes.stream().filter(r -> r <= now)
                    .mapToDouble(r -> now - r < WARM_UP_S ? POD_RPS / 2 : POD_RPS).sum();
            double d = demand(t), u = d / Math.max(1, capacity);
            total += d;
            shed += Math.max(0, d - capacity);                      // beyond 100% CPU requests time out or get 503
            if (u > SLOW_ABOVE) slow += Math.min(d, capacity);      // served, but too slowly
            util[t + 2400] = Math.min(1.0, u);
            podSeconds += readyTimes.size();                        // starting pods cost money too
            if (t % 60 == 0 && t >= -600 && t <= 480) readyEveryMinute[(t + 600) / 60] = ready;
            if (preScaleTo != null && t == preScaleAt) minReplicas = preScaleTo;   // the scheduled step
            if (t % SYNC_S != 0) continue;
            double avg = 0;                                         // the lagging CPU signal
            for (int s = 0; s < METRIC_LAG_S; s++) avg += util[Math.max(0, t + 2400 - s)];
            avg /= METRIC_LAG_S;
            int current = readyTimes.size();
            int desired = (int) Math.ceil(ready * avg / TARGET);
            desired = Math.min(desired, Math.max(current * 2, current + 4));   // at most +100% or +4 per period
            recommendations.add(new double[] {t, desired});
            recommendations.removeIf(r -> r[0] < now - SCALE_DOWN_WINDOW_S);
            int damped = (int) recommendations.stream().mapToDouble(r -> r[1]).max().orElse(desired);
            int target = Math.max(minReplicas, desired > current ? desired : damped);
            while (readyTimes.size() < target) {                    // scale out
                boolean needsNode = readyTimes.size() >= SPARE_SLOTS;
                readyTimes.add(t + POD_START_S + (needsNode ? NODE_START_S : 0.0));
            }
            while (readyTimes.size() > target) readyTimes.remove(readyTimes.size() - 1);   // scale in
        }
        return new Result(name, readyEveryMinute, shed, slow, total, podSeconds / 3600);
    }

    public static void main(String[] args) {
        Result reactive = simulate("reactive", null, 0);
        Result pre = simulate("pre-scaled", 250, -1800);            // 30 minutes before the toss: 250 pods
        System.out.println("Simulated: SangamOne Fantasy team API around the toss (pod = 400 requests/s at 100% CPU)");
        System.out.println("minute  demand/s  pods needed  ready (reactive)  ready (pre-scaled)");
        for (int i = 0; i < 19; i += 2) {
            int minute = i - 10;
            double d = demand(minute * 60.0);
            System.out.printf("%+5d  %9.0f  %11d  %16d  %18d%n", minute, d, (int) Math.ceil(d / (POD_RPS * TARGET)),
                    reactive.readyAt()[i], pre.readyAt()[i]);
        }
        for (Result r : List.of(reactive, pre)) {
            System.out.printf("%-10s failed %,.0f and slow %,.0f of %,.0f requests (%.1f%%); %,.0f pod-hours, about ₹%,.0f%n",
                    r.name(), r.shed(), r.slow(), r.total(), 100 * (r.shed() + r.slow()) / r.total(),
                    r.podHours(), r.podHours() * POD_HOUR_INR);
        }
    }
}
