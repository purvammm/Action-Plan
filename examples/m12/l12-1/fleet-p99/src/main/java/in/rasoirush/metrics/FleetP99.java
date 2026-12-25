package in.rasoirush.metrics;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.TreeMap;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

import io.micrometer.core.instrument.Timer;
import io.micrometer.prometheusmetrics.PrometheusConfig;
import io.micrometer.prometheusmetrics.PrometheusMeterRegistry;

/** Two order-service pods on IPL-final night: what is the p99 of the whole fleet? */
public class FleetP99 {

    record Pod(String name, int requests, int minMs, int maxMs) {}

    static final Pattern BUCKET = Pattern.compile("^rasoi_checkout_seconds_bucket\\{.*le=\"([^\"]+)\"\\} (\\S+)$");
    static final Pattern P99 = Pattern.compile("^rasoi_checkout_client_seconds\\{.*quantile=\"0.99\"\\} (\\S+)$");

    public static void main(String[] args) {
        var pods = List.of(new Pod("pod A (healthy node)", 9_000, 20, 60),
                           new Pod("pod B (noisy node)  ", 1_000, 400, 900));
        var random = new Random(42);
        var all = new ArrayList<Long>();
        var summedBuckets = new TreeMap<Double, Double>();      // le -> cumulative count, like sum by (le)
        double sumOfP99s = 0;

        for (Pod pod : pods) {
            var registry = new PrometheusMeterRegistry(PrometheusConfig.DEFAULT);      // one per JVM
            Timer withHistogram = Timer.builder("rasoi.checkout").publishPercentileHistogram().register(registry);
            Timer clientSide = Timer.builder("rasoi.checkout.client").publishPercentiles(0.99).register(registry);
            for (int i = 0; i < pod.requests(); i++) {
                long ms = pod.minMs() + random.nextInt(pod.maxMs() - pod.minMs());
                withHistogram.record(ms, TimeUnit.MILLISECONDS);
                clientSide.record(ms, TimeUnit.MILLISECONDS);
                all.add(ms);
            }
            int buckets = 0;
            double p99 = Double.NaN;
            for (String line : registry.scrape().split("\n")) {                   // what Prometheus reads
                var b = BUCKET.matcher(line);
                if (b.matches()) {
                    double le = b.group(1).equals("+Inf") ? Double.POSITIVE_INFINITY : Double.parseDouble(b.group(1));
                    summedBuckets.merge(le, Double.parseDouble(b.group(2)), Double::sum);
                    buckets++;
                }
                var q = P99.matcher(line);
                if (q.matches()) p99 = Double.parseDouble(q.group(1));
            }
            sumOfP99s += p99;
            System.out.printf("%s %,6d requests, client-side p99 %.3f s, %d histogram buckets%n",
                    pod.name(), pod.requests(), p99, buckets);
        }
        all.sort(null);
        long trueP99 = all.get((int) Math.ceil(0.99 * all.size()) - 1);
        System.out.printf("avg(quantile=\"0.99\") across the two pods      %.3f s%n", sumOfP99s / pods.size());
        System.out.printf("true p99 of all %,d requests                %.3f s%n", all.size(), trueP99 / 1000.0);
        System.out.printf("histogram_quantile(0.99, summed buckets)     %.3f s%n", histogramQuantile(0.99, summedBuckets));
    }

    /** Prometheus' histogram_quantile: find the bucket that holds the rank, interpolate linearly inside it. */
    static double histogramQuantile(double q, TreeMap<Double, Double> cumulative) {
        double rank = q * cumulative.lastEntry().getValue(), lowerBound = 0, lowerCount = 0;
        for (var bucket : cumulative.entrySet()) {
            if (bucket.getValue() >= rank) {
                return lowerBound + (bucket.getKey() - lowerBound) * (rank - lowerCount) / (bucket.getValue() - lowerCount);
            }
            lowerBound = bucket.getKey();
            lowerCount = bucket.getValue();
        }
        return lowerBound;
    }
}
