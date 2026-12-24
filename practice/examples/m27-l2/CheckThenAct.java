import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.LongAdder;

public class CheckThenAct {
    static void await(CountDownLatch latch) {
        try { latch.await(); } catch (InterruptedException e) { throw new IllegalStateException(e); }
    }

    static void runAll(List<Thread> threads) throws InterruptedException {
        for (Thread t : threads) t.start();
        for (Thread t : threads) t.join();
    }

    // One lock around the check and the act: they cannot be separated.
    static final Map<Integer, String> guarded = new HashMap<>();
    static synchronized boolean bookIfFree(int seat, String who) {
        if (guarded.containsKey(seat)) return false;
        guarded.put(seat, who);
        return true;
    }

    public static void main(String[] args) throws InterruptedException {
        // 1. Check, then act, on a plain HashMap. The latches force the bad interleaving every time:
        //    Asha checks, Ravi checks and books, then Asha books.
        Map<Integer, String> seats = new HashMap<>();
        List<String> told = new ArrayList<>();
        CountDownLatch ashaChecked = new CountDownLatch(1), raviDone = new CountDownLatch(1);
        Thread asha = new Thread(() -> {
            boolean free = !seats.containsKey(12);
            ashaChecked.countDown();
            await(raviDone);                                  // Ravi runs in the gap
            if (free) { seats.put(12, "Asha"); told.add("Asha: booked seat 12"); }
        });
        Thread ravi = new Thread(() -> {
            await(ashaChecked);
            if (!seats.containsKey(12)) { seats.put(12, "Ravi"); told.add("Ravi: booked seat 12"); }
            raviDone.countDown();
        });
        runAll(List.of(asha, ravi));
        System.out.println(told + ", but seat 12 belongs to " + seats.get(12));

        // 2. The same race with eight passengers, fixed two ways.
        AtomicInteger viaLock = new AtomicInteger(), viaMap = new AtomicInteger();
        ConcurrentHashMap<Integer, String> chm = new ConcurrentHashMap<>();
        List<Thread> threads = new ArrayList<>();
        for (int p = 0; p < 8; p++) {
            String who = "passenger " + p;
            threads.add(new Thread(() -> {
                if (bookIfFree(12, who)) viaLock.incrementAndGet();
                if (chm.putIfAbsent(12, who) == null) viaMap.incrementAndGet();   // check and act in one call
            }));
        }
        runAll(threads);
        System.out.println("successful bookings: synchronized " + viaLock + ", putIfAbsent " + viaMap);

        // 3. Counting tickets per station from four threads: atomic updates, exact totals.
        ConcurrentHashMap<String, Integer> counts = new ConcurrentHashMap<>();
        ConcurrentHashMap<String, LongAdder> adders = new ConcurrentHashMap<>();
        threads.clear();
        for (int w = 0; w < 4; w++) threads.add(new Thread(() -> {
            for (int i = 0; i < 100_000; i++) {
                counts.merge("PUNE", 1, Integer::sum);
                adders.computeIfAbsent("PUNE", k -> new LongAdder()).increment();
            }
        }));
        runAll(threads);
        System.out.println("merge: " + counts.get("PUNE") + ", LongAdder: " + adders.get("PUNE").sum());
        try {
            chm.put(13, null);
        } catch (NullPointerException e) {
            System.out.println("ConcurrentHashMap.put(13, null): NullPointerException");
        }
    }
}
