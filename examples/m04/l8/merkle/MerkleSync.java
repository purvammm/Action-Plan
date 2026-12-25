import java.util.ArrayList;
import java.util.List;
import java.util.SplittableRandom;

/**
 * Merkle-tree anti-entropy between two replicas of one token range in SangamKV.
 *
 * Replica A has every cart; replica B was down past the hint window and missed 100 puts. Each replica
 * hashes its keys into a binary tree over the token range: a leaf covers 1/2^depth of the range, and an
 * inner node hashes its two children. The replicas compare roots, walk down only where hashes differ,
 * and stream the rows of the leaves that differ. Deeper trees stream fewer rows but cost more memory.
 */
public class MerkleSync {
    static final int KEYS = 1_000_000;        // carts in this token range
    static final int MISSED = 100;            // puts that replica B never received
    static final int VALUE_BYTES = 2_000;     // an average cart
    static final int HASH_BYTES = 8;          // 64-bit hashes keep the example small (real systems use more bits)

    public static void main(String[] args) {
        long[] token = new long[KEYS];
        long[] versionA = new long[KEYS];
        long[] versionB = new long[KEYS];
        for (int i = 0; i < KEYS; i++) {
            token[i] = mix64(fnv64("cart:u" + i));          // where the key sits in the token range
            versionA[i] = versionB[i] = 1;
        }
        SplittableRandom rnd = new SplittableRandom(2027);
        int changed = 0;
        while (changed < MISSED) {                            // A applied 100 newer versions that B missed
            int i = rnd.nextInt(KEYS);
            if (versionA[i] == versionB[i]) {
                versionA[i]++;
                changed++;
            }
        }
        System.out.printf("%,d carts per replica; replica B missed %d puts%n%n", KEYS, MISSED);
        System.out.println("depth  leaves     keys/leaf  tree memory  hashes compared  leaves differ  carts streamed  data streamed");
        for (int depth : new int[] {8, 12, 16, 20}) {
            long[] a = build(token, versionA, depth);
            long[] b = build(token, versionB, depth);
            Sync s = sync(a, b, depth);
            long streamed = 0;
            int[] perLeaf = keysPerLeaf(token, depth);
            for (int leaf : s.differingLeaves) {
                streamed += perLeaf[leaf];                    // the whole leaf is streamed, not just the changed keys
            }
            int leaves = 1 << depth;
            System.out.printf("%5d  %,9d  %9.1f  %11s  %,15d  %,13d  %,14d  %13s%n", depth, leaves, (double) KEYS / leaves,
                    mb((long) (2 * leaves - 1) * HASH_BYTES), s.compared, s.differingLeaves.size(), streamed,
                    mb(streamed * VALUE_BYTES + (long) s.compared * HASH_BYTES));
        }
        long digests = (long) KEYS * (HASH_BYTES + 8);        // without a tree: send (key hash, version) for every key
        System.out.printf("%nwithout a tree: send %,d key digests (%s) to find the same %d carts%n", KEYS, mb(digests), MISSED);
    }

    /**
     * The tree as an array: node 1 is the root, node k has children 2k and 2k + 1, and the 2^depth leaves are
     * nodes 2^depth … 2^(depth+1) − 1. A leaf's hash combines (token, version) of every key in its slice.
     */
    static long[] build(long[] token, long[] version, int depth) {
        int leaves = 1 << depth;
        long[] tree = new long[2 * leaves];
        for (int i = 0; i < token.length; i++) {
            int leaf = (int) (token[i] >>> (64 - depth));     // the top bits of the token pick the leaf
            tree[leaves + leaf] ^= mix64(token[i] * 31 + version[i]);   // XOR: the order of keys does not matter
        }
        for (int k = leaves - 1; k >= 1; k--) {
            tree[k] = mix64(tree[2 * k] * 0x9E3779B97F4A7C15L + tree[2 * k + 1]);   // order of children matters
        }
        return tree;
    }

    record Sync(int compared, List<Integer> differingLeaves) {
    }

    /** Breadth-first comparison from the root: only children of differing nodes are exchanged. */
    static Sync sync(long[] a, long[] b, int depth) {
        int leaves = 1 << depth;
        int compared = 1;
        List<Integer> level = new ArrayList<>(List.of(1));
        if (a[1] == b[1]) {
            return new Sync(compared, List.of());
        }
        while (level.get(0) < leaves) {
            List<Integer> next = new ArrayList<>();
            for (int k : level) {
                for (int c : new int[] {2 * k, 2 * k + 1}) {
                    compared++;
                    if (a[c] != b[c]) {
                        next.add(c);
                    }
                }
            }
            level = next;
        }
        List<Integer> out = new ArrayList<>();
        for (int k : level) {
            out.add(k - leaves);
        }
        return new Sync(compared, out);
    }

    static int[] keysPerLeaf(long[] token, int depth) {
        int[] count = new int[1 << depth];
        for (long t : token) {
            count[(int) (t >>> (64 - depth))]++;
        }
        return count;
    }

    static long fnv64(String s) {                             // FNV-1a, 64 bits
        long h = 0xcbf29ce484222325L;
        for (int i = 0; i < s.length(); i++) {
            h ^= s.charAt(i);
            h *= 0x100000001b3L;
        }
        return h;
    }

    static long mix64(long z) {                               // the SplitMix64 finaliser spreads the bits
        z = (z ^ (z >>> 30)) * 0xbf58476d1ce4e5b9L;
        z = (z ^ (z >>> 27)) * 0x94d049bb133111ebL;
        return z ^ (z >>> 31);
    }

    static String mb(long bytes) {
        return bytes >= 1_000_000 ? String.format("%.1f MB", bytes / 1e6) : String.format("%.1f KB", bytes / 1e3);
    }
}
