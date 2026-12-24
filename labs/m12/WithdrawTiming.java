import java.util.*;

// Module 12 lab · Withdrawals from the Rail Saathi waitlist:
// PriorityQueue.remove(Object) for every withdrawal, against lazy deletion with a HashSet.
// Both hand out seats to everyone left, best first, and must produce the same order.
// Run: java --source 21 WithdrawTiming.java            (n = 100 000 passengers, 20 000 withdrawals)
//      java --source 21 WithdrawTiming.java 200000 40000
public class WithdrawTiming {
    record Passenger(int id, int senior, int booked) {}

    // Seniors first, then the earlier booking, then the smaller id: the rule of Waitlist Confirmation Order.
    static final Comparator<Passenger> BEST = Comparator.comparingInt(Passenger::senior).reversed()
            .thenComparingInt(Passenger::booked).thenComparingInt(Passenger::id);

    public static void main(String[] args) {
        int n = args.length > 0 ? Integer.parseInt(args[0]) : 100_000;
        int w = args.length > 1 ? Integer.parseInt(args[1]) : 20_000;
        Random rnd = new Random(10);
        Passenger[] all = new Passenger[n];
        for (int i = 0; i < n; i++) all[i] = new Passenger(i + 1, rnd.nextInt(10) == 0 ? 1 : 0, rnd.nextInt(1_000_000));
        List<Passenger> leaving = new ArrayList<>(Arrays.asList(all));
        Collections.shuffle(leaving, rnd);
        leaving = leaving.subList(0, w);                   // w distinct passengers withdraw

        System.out.println("n = " + n + " waiting, " + w + " withdrawals, then every seat handed out");
        for (int round = 1; round <= 2; round++) {         // round 1 includes JIT warm-up
            long t0 = System.nanoTime();
            PriorityQueue<Passenger> eager = new PriorityQueue<>(BEST);
            for (Passenger p : all) eager.offer(p);
            for (Passenger p : leaving) eager.remove(p);   // O(n) scan with equals, then O(log n)
            int[] eagerOrder = drain(eager, Set.of());
            long t1 = System.nanoTime();

            PriorityQueue<Passenger> lazy = new PriorityQueue<>(BEST);
            for (Passenger p : all) lazy.offer(p);
            Set<Integer> withdrawn = new HashSet<>();
            for (Passenger p : leaving) withdrawn.add(p.id());   // O(1): the entry stays, now stale
            int[] lazyOrder = drain(lazy, withdrawn);
            long t2 = System.nanoTime();

            System.out.printf(Locale.ROOT, "round %d: remove(Object) %8.1f ms   lazy deletion %6.1f ms   same order: %b%n",
                    round, (t1 - t0) / 1e6, (t2 - t1) / 1e6, Arrays.equals(eagerOrder, lazyOrder));
        }
    }

    // Polls everyone left, skipping withdrawn passengers when they reach the top.
    static int[] drain(PriorityQueue<Passenger> pq, Set<Integer> withdrawn) {
        int[] order = new int[pq.size()];
        int k = 0;
        while (!pq.isEmpty()) {
            Passenger p = pq.poll();
            if (withdrawn.contains(p.id())) continue;     // stale: skip it
            order[k++] = p.id();
        }
        return Arrays.copyOf(order, k);
    }
}
