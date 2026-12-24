import java.util.*;

// Module 24 lab · the same mixed operations (set a value, sum a range) answered by five designs.
// Usage: java --source 21 RangeTiming.java [n] [seed]     (defaults: 50000 positions, seed 24)
// Every design counts the array cells it touches, so the counts are the same on every machine;
// the times are not. All five must print the same checksum.
public class RangeTiming {
    interface Design { void set(int i, long v); long sum(int l, int r); }   // 0-based, inclusive

    static long touched;                                         // array cells read or written

    static final class Plain implements Design {
        final long[] a;
        Plain(long[] start) { a = start.clone(); }
        public void set(int i, long v) { a[i] = v; touched++; }
        public long sum(int l, int r) { long s = 0; for (int i = l; i <= r; i++) s += a[i]; touched += r - l + 1; return s; }
    }

    static final class PrefixRebuild implements Design {
        final long[] a, prefix;
        PrefixRebuild(long[] start) {
            a = start.clone();
            prefix = new long[a.length + 1];
            for (int i = 0; i < a.length; i++) prefix[i + 1] = prefix[i] + a[i];
        }
        public void set(int i, long v) {
            a[i] = v;
            for (int j = i; j < a.length; j++) prefix[j + 1] = prefix[j] + a[j];   // every later prefix changes
            touched += a.length - i;
        }
        public long sum(int l, int r) { touched += 2; return prefix[r + 1] - prefix[l]; }
    }

    static final class Fenwick implements Design {
        final long[] a, tree;
        Fenwick(long[] start) {
            a = start.clone();
            tree = new long[a.length + 1];
            for (int i = 0; i < a.length; i++) add(i + 1, a[i]);
        }
        void add(int i, long d) { for (; i < tree.length; i += i & -i) { tree[i] += d; touched++; } }
        long prefix(int i) { long s = 0; for (; i > 0; i -= i & -i) { s += tree[i]; touched++; } return s; }
        public void set(int i, long v) { add(i + 1, v - a[i]); a[i] = v; }
        public long sum(int l, int r) { return prefix(r + 1) - prefix(l); }
    }

    static final class Recursive implements Design {
        final long[] tree;
        final int n;
        Recursive(long[] start) { n = start.length; tree = new long[4 * n]; build(start, 1, 0, n - 1); }
        void build(long[] a, int k, int lo, int hi) {
            if (lo == hi) { tree[k] = a[lo]; return; }
            int mid = lo + (hi - lo) / 2;
            build(a, 2 * k, lo, mid);
            build(a, 2 * k + 1, mid + 1, hi);
            tree[k] = tree[2 * k] + tree[2 * k + 1];
        }
        void set(int k, int lo, int hi, int i, long v) {
            touched++;
            if (lo == hi) { tree[k] = v; return; }
            int mid = lo + (hi - lo) / 2;
            if (i <= mid) set(2 * k, lo, mid, i, v); else set(2 * k + 1, mid + 1, hi, i, v);
            tree[k] = tree[2 * k] + tree[2 * k + 1];
        }
        long sum(int k, int lo, int hi, int l, int r) {
            touched++;
            if (r < lo || hi < l) return 0;
            if (l <= lo && hi <= r) return tree[k];
            int mid = lo + (hi - lo) / 2;
            return sum(2 * k, lo, mid, l, r) + sum(2 * k + 1, mid + 1, hi, l, r);
        }
        public void set(int i, long v) { set(1, 0, n - 1, i, v); }
        public long sum(int l, int r) { return sum(1, 0, n - 1, l, r); }
    }

    static final class BottomUp implements Design {
        final long[] tree;
        final int n;
        BottomUp(long[] start) {
            n = start.length;
            tree = new long[2 * n];
            for (int i = 0; i < n; i++) tree[n + i] = start[i];
            for (int v = n - 1; v >= 1; v--) tree[v] = tree[2 * v] + tree[2 * v + 1];
        }
        public void set(int i, long v) {
            int p = n + i;
            tree[p] = v;
            touched++;
            for (p /= 2; p >= 1; p /= 2) { tree[p] = tree[2 * p] + tree[2 * p + 1]; touched++; }
        }
        public long sum(int left, int right) {
            long s = 0;
            for (int l = left + n, r = right + n + 1; l < r; l /= 2, r /= 2) {
                if ((l & 1) == 1) { s += tree[l++]; touched++; }
                if ((r & 1) == 1) { s += tree[--r]; touched++; }
            }
            return s;
        }
    }

    public static void main(String[] args) {
        int n = args.length > 0 ? Integer.parseInt(args[0]) : 50_000;
        long seed = args.length > 1 ? Long.parseLong(args[1]) : 24;
        Random rnd = new Random(seed);
        long[] start = new long[n];
        for (int i = 0; i < n; i++) start[i] = 1 + rnd.nextInt(1_000_000_000);
        int ops = n;
        int[][] op = new int[ops][];
        for (int j = 0; j < ops; j++) {
            if (j % 2 == 0) op[j] = new int[]{1, rnd.nextInt(n), 1 + rnd.nextInt(1_000_000_000)};
            else { int a = rnd.nextInt(n), b = rnd.nextInt(n); op[j] = new int[]{2, Math.min(a, b), Math.max(a, b)}; }
        }
        System.out.printf("n = %d positions, %d operations (every other one a set, the rest range sums), seed %d%n", n, ops, seed);
        System.out.printf("%-15s %15s %10s%n", "design", "cells touched", "ms");
        String[] names = {"plain array", "prefix rebuild", "Fenwick tree", "segment tree", "bottom-up tree"};
        long first = 0;
        boolean agree = true;
        for (int d = 0; d < names.length; d++) {
            Design s = switch (d) {
                case 0 -> new Plain(start);
                case 1 -> new PrefixRebuild(start);
                case 2 -> new Fenwick(start);
                case 3 -> new Recursive(start);
                default -> new BottomUp(start);
            };
            touched = 0;                                         // count the operations, not the build
            long checksum = 0;
            long t0 = System.nanoTime();
            for (int[] o : op) {
                if (o[0] == 1) s.set(o[1], o[2]);
                else checksum = checksum * 31 + s.sum(o[1], o[2]);
            }
            long ms = (System.nanoTime() - t0) / 1_000_000;
            if (d == 0) first = checksum; else agree &= checksum == first;
            System.out.printf("%-15s %15d %10d%n", names[d], touched, ms);
        }
        System.out.println("checksum of the sums: " + first + "; all five designs agree: " + agree);
    }
}
