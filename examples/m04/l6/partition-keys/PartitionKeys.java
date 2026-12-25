import java.util.*;

/**
 * Simulated: one minute of Diwali-sale orders under four partition keys on 8 shards, then how much
 * data moves when 8 shards become 10. Seeded, so every run prints the same numbers.
 *
 *   java PartitionKeys.java
 */
public class PartitionKeys {
    static final int SHARDS = 8, ORDERS = 120_000;               // 2,000 orders a second for a minute
    static final String HOT = "m_blasters_store";                  // a flash deal: 3 in 10 orders

    /** A well-mixed 32-bit hash of a string (FNV-1a, then the MurmurHash3 finaliser). */
    static long hash(String s) {
        int h = 0x811c9dc5;
        for (byte b : s.getBytes(java.nio.charset.StandardCharsets.UTF_8)) h = (h ^ (b & 0xff)) * 0x01000193;
        h ^= h >>> 16; h *= 0x85ebca6b; h ^= h >>> 13; h *= 0xc2b2ae35; h ^= h >>> 16;
        return Integer.toUnsignedLong(h);
    }

    record Order(String id, String merchant, long millis) {}

    interface Scheme { int shard(Order o, int suffix); }

    public static void main(String[] args) {
        var rnd = new Random(2027);
        List<Order> orders = new ArrayList<>();
        long start = 1_824_662_400_000L;                              // the sale opens (epoch ms)
        for (int i = 0; i < ORDERS; i++) {
            String m = rnd.nextInt(10) < 3 ? HOT : "m_" + rnd.nextInt(1_999);
            long t = start + i / 2;                                    // 2 orders a millisecond
            orders.add(new Order("SGM-ORD-2027-%07d".formatted(i + 1), m, t));
        }
        // Range shards were cut on last week's order times; every new order sorts after the last cut.
        Scheme range = (o, n) -> SHARDS - 1;
        Scheme byOrder = (o, n) -> (int) (hash(o.id()) % SHARDS);
        Scheme byMerchant = (o, n) -> (int) (hash(o.merchant()) % SHARDS);
        Scheme salted = (o, n) -> (int) (hash(o.merchant().equals(HOT) ? HOT + "#" + n : o.merchant()) % SHARDS);

        System.out.printf("Simulated: %,d orders in one minute of the sale, 8 shards; %s takes 3 in 10 orders.%n%n", ORDERS, HOT);
        System.out.printf("%-46s %8s %10s %23s%n", "partition key", "hottest", "max/mean", "shards read for a");
        System.out.printf("%-46s %8s %10s %23s%n", "", "shard", "load", "merchant's orders");
        report("order time (range)", orders, range, "1");
        report("hash(order_id)", orders, byOrder, "8");
        report("hash(merchant_id), then order time", orders, byMerchant, "1");
        report("as above, " + HOT + " split into #0..#7", orders, salted, "1 (8 for the hot one)");

        System.out.println();
        System.out.println("Moving from 8 shards to 10, 1,000,000 keys:");
        int keys = 1_000_000, modMoved = 0;
        for (int k = 0; k < keys; k++) {
            long h = hash("key:" + k);
            if (h % 8 != h % 10) modMoved++;
        }
        System.out.printf("  shard = hash %% N                        %5.1f%% of keys move%n", 100.0 * modMoved / keys);
        // 1,024 fixed partitions; shards own whole partitions. Two new shards take ~102 partitions each.
        int partitions = 1_024, fairShare = partitions / 10, taken = 2 * fairShare;
        System.out.printf("  1,024 fixed partitions, whole ones move %5.1f%% of keys move (%d partitions)%n", 100.0 * taken / partitions, taken);
        // Range splitting: cut the two busiest ranges in half and give each upper half to a new shard.
        System.out.printf("  split two ranges, move the upper halves  %5.1f%% of keys move (the shards are now uneven)%n", 100.0 * 2 / 16);
        System.out.printf("  the least any scheme can move           %5.1f%% (the two new shards' fair share)%n", 100.0 * 2 / 10);
    }

    static void report(String label, List<Order> orders, Scheme scheme, String fanout) {
        int[] load = new int[SHARDS];
        int i = 0;
        for (Order o : orders) load[scheme.shard(o, i++ % 8)]++;
        int max = Arrays.stream(load).max().orElse(0);
        double mean = orders.size() / (double) SHARDS;
        System.out.printf("%-46s %7.1f%% %10.2f %23s%n", label, 100.0 * max / orders.size(), max / mean, fanout);
    }
}
