// ToyLsm.java: a toy LSM-tree (memtable, flushed sorted runs, Bloom filters) under three compaction
// policies, counting write, read and space amplification. Lesson 4.2.
// Run: java ToyLsm.java        (about 10 seconds; the output is the same on every run)
import java.util.*;

public class ToyLsm {
    static final int MEMTABLE = 10_000;             // entries per memtable before a flush (RocksDB: 64 MB)
    static final int KEYS = 1_000_000;              // distinct order ids in the key space
    static final int WRITES = 4_000_000;            // every order is written about 4 times (status changes)
    static final int BITS_PER_KEY = 10, PROBES = 7; // Bloom filter sizing: about 1% false positives

    /** One immutable sorted run (an SSTable): sorted keys, the version stored for each, a Bloom filter. */
    record Run(long[] keys, int[] versions, long[] bloom) {
        static Run of(long[] keys, int[] versions) {
            long[] bits = new long[Math.max(1, (keys.length * BITS_PER_KEY + 63) / 64)];
            for (long k : keys) for (int i = 0; i < PROBES; i++) { int b = bit(k, i, bits.length * 64); bits[b >>> 6] |= 1L << b; }
            return new Run(keys, versions, bits);
        }
        int size() { return keys.length; }
        boolean mightContain(long k) {              // false means "certainly not in this run"
            for (int i = 0; i < PROBES; i++) { int b = bit(k, i, bloom.length * 64); if ((bloom[b >>> 6] & (1L << b)) == 0) return false; }
            return true;
        }
        boolean contains(long k) { return Arrays.binarySearch(keys, k) >= 0; }
    }

    // Double hashing: probe i of key k is h1 + i * h2 (mod m), both halves of one 64-bit mix of the key.
    static int bit(long k, int i, int m) {
        long z = k * 0x9E3779B97F4A7C15L;
        z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9L; z = (z ^ (z >>> 27)) * 0x94D049BB133111EBL; z ^= z >>> 31;
        return (int) Math.floorMod((int) z + (long) i * (int) (z >>> 32), (long) m);
    }

    /** Merges two runs; where a key appears in both, the newer version wins and the older one is dropped. */
    static Run merge2(Run newer, Run older) {
        long[] k = new long[newer.size() + older.size()]; int[] v = new int[k.length];
        int a = 0, b = 0, n = 0;
        while (a < newer.size() || b < older.size()) {
            if (b == older.size() || (a < newer.size() && newer.keys[a] <= older.keys[b])) {
                if (b < older.size() && newer.keys[a] == older.keys[b]) b++;   // the older copy is garbage now
                k[n] = newer.keys[a]; v[n++] = newer.versions[a++];
            } else { k[n] = older.keys[b]; v[n++] = older.versions[b++]; }
        }
        return Run.of(Arrays.copyOf(k, n), Arrays.copyOf(v, n));
    }

    static abstract class Lsm {
        final String name;
        TreeMap<Long, Integer> mem = new TreeMap<>(); // the memtable (RocksDB uses a skip list)
        long ingested, written;                       // entries the application wrote / entries written to disk
        Lsm(String name) { this.name = name; }
        abstract void flushed(Run r);                 // where a new run goes: this is the compaction policy
        abstract List<List<Run>> groups();            // tiers or levels, newest first, for reads and printing

        void put(long key, int version) {
            mem.put(key, version); ingested++;
            if (mem.size() < MEMTABLE) return;
            long[] k = new long[mem.size()]; int[] v = new int[mem.size()]; int i = 0;
            for (var e : mem.entrySet()) { k[i] = e.getKey(); v[i++] = e.getValue(); }
            mem = new TreeMap<>();
            written += k.length;                      // the flush writes each entry once
            flushed(Run.of(k, v));
        }
        Run compact(List<Run> newestFirst) {          // one compaction: read the inputs, write one new run
            Run out = newestFirst.get(newestFirst.size() - 1);
            for (int i = newestFirst.size() - 2; i >= 0; i--) out = merge2(newestFirst.get(i), out);
            written += out.size();
            return out;
        }
        List<Run> runs() { List<Run> all = new ArrayList<>(); groups().forEach(all::addAll); return all; }
        long stored() { long s = mem.size(); for (Run r : runs()) s += r.size(); return s; }
        /** Point read: memtable first, then the runs newest first. Returns how many runs it had to search. */
        int get(long key, boolean useBloom) {
            if (mem.containsKey(key)) return 0;
            int searched = 0;
            for (Run r : runs()) {
                if (useBloom && !r.mightContain(key)) continue;   // skipped without reading the run
                searched++;
                if (r.contains(key)) break;
            }
            return searched;
        }
        String shape(String label) {                  // entries per run, grouped by tier or level
            StringJoiner s = new StringJoiner("  ", name + ":  ", "");
            for (int i = 0; i < groups().size(); i++)
                s.add(label + i + " " + groups().get(i).stream().map(r -> String.format("%,d", r.size())).toList());
            return s.toString();
        }
    }

    /** Runs pile up; nothing is ever merged. */
    static final class NoCompaction extends Lsm {
        final List<Run> runs = new ArrayList<>();
        NoCompaction() { super("no compaction"); }
        void flushed(Run r) { runs.add(0, r); }
        List<List<Run>> groups() { return List.of(runs); }
    }

    /** Size-tiered (Cassandra's STCS, RocksDB's universal): 4 runs of similar size merge into one bigger run. */
    static final class SizeTiered extends Lsm {
        final List<List<Run>> tiers = new ArrayList<>();
        SizeTiered() { super("size-tiered"); }
        void flushed(Run r) { add(0, r); }
        void add(int t, Run r) {
            while (tiers.size() <= t) tiers.add(new ArrayList<>());
            List<Run> tier = tiers.get(t);
            tier.add(0, r);
            if (tier.size() == 4) { Run m = compact(new ArrayList<>(tier)); tier.clear(); add(t + 1, m); }
        }
        List<List<Run>> groups() { return tiers; }
    }

    /** Levelled (RocksDB's default, Cassandra's LCS): L0 takes 4 flushes; below it each level is one run, 10x the last. */
    static final class Levelled extends Lsm {
        final List<List<Run>> levels = new ArrayList<>(List.of(new ArrayList<>()));   // levels.get(0) is L0
        Levelled() { super("levelled"); }
        void flushed(Run r) {
            levels.get(0).add(0, r);
            if (levels.get(0).size() == 4) { List<Run> in = new ArrayList<>(levels.get(0)); levels.get(0).clear(); push(1, in); }
        }
        void push(int i, List<Run> newer) {           // merge into level i; spill down while it is over its target
            while (levels.size() <= i) levels.add(new ArrayList<>());
            List<Run> in = new ArrayList<>(newer);
            in.addAll(levels.get(i));
            levels.get(i).clear();
            Run m = compact(in);
            long target = 4L * MEMTABLE * (long) Math.pow(10, i - 1);   // L1 40,000 entries, L2 400,000, L3 4 million
            if (m.size() > target) push(i + 1, List.of(m)); else levels.get(i).add(m);
        }
        List<List<Run>> groups() { return levels; }
    }

    public static void main(String[] args) {
        List<Lsm> trees = List.of(new NoCompaction(), new SizeTiered(), new Levelled());
        Random rnd = new Random(42);
        long[] writes = new long[WRITES];
        BitSet live = new BitSet(KEYS);
        for (int i = 0; i < WRITES; i++) { writes[i] = rnd.nextInt(KEYS); live.set((int) writes[i]); }
        for (Lsm t : trees) for (int i = 0; i < WRITES; i++) t.put(writes[i], i);

        System.out.printf("%,d writes to %,d order ids (%,d distinct were written); memtable %,d entries%n%n",
                WRITES, KEYS, live.cardinality(), MEMTABLE);
        String head = "%-14s %5s %11s %7s %7s %12s %13s %13s%n";
        System.out.printf(head, "policy", "runs", "entries", "space", "write", "runs/get", "runs/get", "runs/get");
        System.out.printf(head, "", "", "on disk", "amp", "amp", "(hit, Bloom)", "(miss, Bloom)", "(miss, none)");
        for (Lsm t : trees) {
            Random q = new Random(7);
            long hit = 0, miss = 0, missNoBloom = 0, n = 100_000;
            for (int i = 0; i < n; i++) {
                int k; do k = q.nextInt(KEYS); while (!live.get(k));
                hit += t.get(k, true);
                long absent = KEYS + q.nextInt(KEYS);        // an order id that was never written
                miss += t.get(absent, true);
                missNoBloom += t.get(absent, false);
            }
            System.out.printf("%-14s %5d %,11d %7.2f %7.2f %12.2f %13.2f %13.2f%n", t.name, t.runs().size(), t.stored(),
                    (double) t.stored() / live.cardinality(), (double) t.written / t.ingested,
                    (double) hit / n, (double) miss / n, (double) missNoBloom / n);
        }
        System.out.printf("%n%s%n%s%n", trees.get(1).shape("tier "), trees.get(2).shape("L"));
        double fp = Math.pow(1 - Math.exp(-(double) PROBES / BITS_PER_KEY), PROBES);
        System.out.printf("%nBloom filter: %d bits and %d probes per key; theory says %.2f%% of absent keys pass a filter.%n",
                BITS_PER_KEY, PROBES, 100 * fp);
    }
}
