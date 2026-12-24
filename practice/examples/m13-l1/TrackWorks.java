import java.util.*;

// Lesson 13.1 · Track works on the Pune–Lonavla line, as closed ranges of kilometre posts
// [fromKm, toKm]: both posts are inside the work. Merge the works for the speed-restriction
// notice, insert a new work into the merged list, and find the stretches where the overhead-wire
// crew works at the same time as the track crew.
public class TrackWorks {
    record Work(int fromKm, int toKm) {
        @Override
        public String toString() {
            return "[" + fromKm + ", " + toKm + "]";
        }
    }

    // Closed intervals share a point exactly when each one starts no later than the other ends.
    static boolean overlapsClosed(Work a, Work b) {
        return a.fromKm() <= b.toKm() && b.fromKm() <= a.toKm();
    }

    // Half-open intervals [from, to) share a point exactly when each one starts before the other ends.
    static boolean overlapsHalfOpen(int aFrom, int aTo, int bFrom, int bTo) {
        return aFrom < bTo && bFrom < aTo;
    }

    static List<Work> merge(List<Work> works) {
        List<Work> byStart = new ArrayList<>(works);              // sort a copy, not the caller's list
        byStart.sort(Comparator.comparingInt(Work::fromKm));
        List<Work> merged = new ArrayList<>();
        // Invariant: merged covers exactly the works seen so far, as disjoint ranges sorted by start
        // with a gap between neighbours; only the last range can still grow.
        for (Work w : byStart) {
            if (!merged.isEmpty() && w.fromKm() <= merged.getLast().toKm()) {
                Work last = merged.removeLast();                  // records are immutable: replace it
                merged.add(new Work(last.fromKm(), Math.max(last.toKm(), w.toKm())));
            } else {
                merged.add(w);
            }
        }
        return merged;
    }

    // works is sorted by start and disjoint. Three phases: before the new work, absorbed, after it.
    static List<Work> insert(List<Work> works, Work add) {
        List<Work> out = new ArrayList<>();
        int i = 0, n = works.size();
        while (i < n && works.get(i).toKm() < add.fromKm()) out.add(works.get(i++));
        int from = add.fromKm(), to = add.toKm();
        // Invariant: [from, to] is the union of add and every work absorbed so far.
        while (i < n && works.get(i).fromKm() <= to) {
            from = Math.min(from, works.get(i).fromKm());
            to = Math.max(to, works.get(i).toKm());
            i++;
        }
        out.add(new Work(from, to));
        while (i < n) out.add(works.get(i++));
        return out;
    }

    // Both lists sorted and disjoint. Invariant: every common stretch that involves a[0..i) or
    // b[0..j) has been reported.
    static List<Work> intersect(List<Work> a, List<Work> b) {
        List<Work> out = new ArrayList<>();
        int i = 0, j = 0;
        while (i < a.size() && j < b.size()) {
            int lo = Math.max(a.get(i).fromKm(), b.get(j).fromKm());
            int hi = Math.min(a.get(i).toKm(), b.get(j).toKm());
            if (lo <= hi) out.add(new Work(lo, hi));
            if (a.get(i).toKm() < b.get(j).toKm()) i++; else j++;  // the one that ends first is done
        }
        return out;
    }

    public static void main(String[] args) {
        List<Work> works = List.of(new Work(18, 25), new Work(3, 7), new Work(12, 18), new Work(6, 9), new Work(30, 30));
        List<Work> merged = merge(works);
        System.out.println("track works: " + works);
        System.out.println("merged:      " + merged);
        System.out.println("closed [12, 18] and [18, 25] overlap: " + overlapsClosed(new Work(12, 18), new Work(18, 25)));
        System.out.println("half-open [12, 18) and [18, 25) overlap: " + overlapsHalfOpen(12, 18, 18, 25));
        System.out.println("insert [8, 13]:  " + insert(merged, new Work(8, 13)));
        System.out.println("insert [26, 28]: " + insert(merged, new Work(26, 28)));
        List<Work> wire = List.of(new Work(0, 4), new Work(9, 14), new Work(26, 31));
        System.out.println("wire works:  " + wire);
        System.out.println("both crews:  " + intersect(merged, wire));
    }
}
