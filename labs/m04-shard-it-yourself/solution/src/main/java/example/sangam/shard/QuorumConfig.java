package example.sangam.shard;

import java.util.List;

/**
 * Settings for {@link QuorumSimulator}; the names and defaults match the course's quorum widget
 * ({@code SDModels.quorum} in {@code src/shared/models/50-quorum.js}), so a config can be printed as JSON and
 * replayed there.
 *
 * @param n            home replicas, named A, B, C, …
 * @param r            responses a read waits for
 * @param w            acknowledgements a write waits for
 * @param latency      one-way latency of each home replica to the backbone in ms (missing entries are 10)
 * @param jitter       extra delay per message, a seeded integer 0 … jitter ms
 * @param skew         clock offset of each home replica in ms (missing entries are 0)
 * @param mode         last-writer-wins timestamps or version vectors
 * @param sloppy       sloppy quorum: writes go to spares when a home replica is unreachable (hinted handoff)
 * @param spares       spare nodes S1, S2, S3 (only with sloppy)
 * @param spareLatency one-way latency of each spare in ms
 * @param readRepair   send the newest version to responders that returned an older one
 * @param timeoutMs    how long a coordinator waits for W acknowledgements or R responses
 * @param handoffMs    how often spares try to hand hints back
 * @param crash        crash windows such as "C@1000-3000" (C is down from 1,000 ms to 3,000 ms)
 * @param partition    partitions such as "B+C@2000-4000" (B and C are cut off from the rest)
 * @param ops          an explicit schedule such as "w:A@0", "r:B@40"; empty means a seeded one
 * @param count        operations in the seeded schedule
 * @param writeShare   share of writes in the seeded schedule
 * @param gapMs        mean gap between seeded operations in ms
 * @param settleMs     time after the last operation for hints and repairs to finish
 * @param seed         seed of the schedule, then of the message jitter
 */
public record QuorumConfig(int n, int r, int w, List<Integer> latency, int jitter, List<Integer> skew,
                           QuorumSimulator.Mode mode, boolean sloppy, int spares, int spareLatency, boolean readRepair,
                           int timeoutMs, int handoffMs, List<String> crash, List<String> partition, List<String> ops,
                           int count, double writeShare, int gapMs, int settleMs, int seed) {

    public QuorumConfig {
        if (n < 1 || n > 7) {
            throw new IllegalArgumentException("n must be 1 … 7, got " + n);
        }
        if (r < 1 || r > n || w < 1 || w > n) {
            throw new IllegalArgumentException("r and w must be 1 … n (n = " + n + "), got r = " + r + ", w = " + w);
        }
        if (spares < 0 || spares > 3) {
            throw new IllegalArgumentException("spares must be 0 … 3, got " + spares);
        }
        latency = List.copyOf(latency);
        skew = List.copyOf(skew);
        crash = List.copyOf(crash);
        partition = List.copyOf(partition);
        ops = List.copyOf(ops);
    }

    public static Builder builder() {
        return new Builder();
    }

    /** A builder that starts from the widget's defaults. */
    public static final class Builder {
        private int n = 3;
        private int r = 2;
        private int w = 2;
        private List<Integer> latency = List.of(5, 10, 40);
        private int jitter = 5;
        private List<Integer> skew = List.of();
        private QuorumSimulator.Mode mode = QuorumSimulator.Mode.LWW;
        private boolean sloppy;
        private int spares = 1;
        private int spareLatency = 5;
        private boolean readRepair;
        private int timeoutMs = 200;
        private int handoffMs = 100;
        private List<String> crash = List.of();
        private List<String> partition = List.of();
        private List<String> ops = List.of();
        private int count = 12;
        private double writeShare = 0.5;
        private int gapMs = 60;
        private int settleMs = 1000;
        private int seed = 5;

        public Builder n(int v) { n = v; return this; }
        public Builder r(int v) { r = v; return this; }
        public Builder w(int v) { w = v; return this; }
        public Builder latency(Integer... v) { latency = List.of(v); return this; }
        public Builder jitter(int v) { jitter = v; return this; }
        public Builder skew(Integer... v) { skew = List.of(v); return this; }
        public Builder mode(QuorumSimulator.Mode v) { mode = v; return this; }
        public Builder sloppy(boolean v) { sloppy = v; return this; }
        public Builder spares(int v) { spares = v; return this; }
        public Builder spareLatency(int v) { spareLatency = v; return this; }
        public Builder readRepair(boolean v) { readRepair = v; return this; }
        public Builder timeoutMs(int v) { timeoutMs = v; return this; }
        public Builder handoffMs(int v) { handoffMs = v; return this; }
        public Builder crash(String... v) { crash = List.of(v); return this; }
        public Builder partition(String... v) { partition = List.of(v); return this; }
        public Builder ops(String... v) { ops = List.of(v); return this; }
        public Builder count(int v) { count = v; return this; }
        public Builder writeShare(double v) { writeShare = v; return this; }
        public Builder gapMs(int v) { gapMs = v; return this; }
        public Builder settleMs(int v) { settleMs = v; return this; }
        public Builder seed(int v) { seed = v; return this; }

        public QuorumConfig build() {
            return new QuorumConfig(n, r, w, latency, jitter, skew, mode, sloppy, spares, spareLatency, readRepair,
                    timeoutMs, handoffMs, crash, partition, ops, count, writeShare, gapMs, settleMs, seed);
        }
    }
}
