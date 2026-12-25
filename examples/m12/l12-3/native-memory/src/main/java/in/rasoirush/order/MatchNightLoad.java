package in.rasoirush.order;

import java.nio.ByteBuffer;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.locks.LockSupport;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Reproduces the memory that grew in order-service during the IPL final, outside the heap. */
@RestController
class MatchNightLoad {

    private final List<ByteBuffer> clientBuffers = new CopyOnWriteArrayList<>();

    /** Busy request threads (each about 1,000 frames deep, as in a Spring call stack) plus off-heap I/O buffers. */
    @GetMapping("/load/match-night")
    String matchNight(@RequestParam int threads, @RequestParam int directMb) throws InterruptedException {
        var ready = new CountDownLatch(threads);
        for (int i = 0; i < threads; i++) {
            Thread.ofPlatform().name("checkout-" + i).daemon().start(() -> {
                deepCall(1024, ready);
            });
        }
        ready.await();
        for (int i = 0; i < directMb; i++) {
            ByteBuffer buffer = ByteBuffer.allocateDirect(1024 * 1024);
            for (int p = 0; p < buffer.capacity(); p += 4096) buffer.put(p, (byte) 1);  // touch every page
            clientBuffers.add(buffer);
        }
        return "started " + threads + " threads, holding " + clientBuffers.size() + " MB of direct buffers";
    }

    @GetMapping("/load/more-direct")
    String moreDirect(@RequestParam int mb) {
        try {
            for (int i = 0; i < mb; i++) clientBuffers.add(ByteBuffer.allocateDirect(1024 * 1024));
            return "ok";
        } catch (OutOfMemoryError e) {
            return e.getClass().getSimpleName() + ": " + e.getMessage();
        }
    }

    private static void deepCall(int depth, CountDownLatch ready) {
        long[] pad = new long[24];
        if (depth > 0) {
            deepCall(depth - 1, ready);
            pad[0]++;
            return;
        }
        ready.countDown();
        LockSupport.park();                           // a request thread waiting on a slow call
    }
}
