package example.sangam.loadtest;

import java.util.Arrays;
import java.util.List;

/** Nearest-rank percentiles of request latencies, over every request (failed ones included). */
public final class Percentiles {
    private final long[] sorted;

    public Percentiles(List<Sample> samples) {
        this.sorted = samples.stream().mapToLong(Sample::latencyNanos).sorted().toArray();
    }

    public Percentiles(long... latencyNanos) {
        this.sorted = latencyNanos.clone();
        Arrays.sort(sorted);
    }

    public int count() {
        return sorted.length;
    }

    /** The smallest latency that at least p% of the requests did not exceed, in milliseconds (0 when empty). */
    public double ms(double p) {
        if (sorted.length == 0) return 0;
        int rank = (int) Math.ceil(p / 100.0 * sorted.length);
        return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1] / 1e6;
    }

    public double maxMs() {
        return sorted.length == 0 ? 0 : sorted[sorted.length - 1] / 1e6;
    }
}
