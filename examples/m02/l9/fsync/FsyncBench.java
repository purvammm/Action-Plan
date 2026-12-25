import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;

import static java.nio.file.StandardOpenOption.APPEND;
import static java.nio.file.StandardOpenOption.CREATE;
import static java.nio.file.StandardOpenOption.WRITE;

/**
 * Writing 100-byte commit records to a log file, as a database's write-ahead log does:
 *   1. buffered: write() only; the record sits in the kernel's page cache (lost if the power fails);
 *   2. write + force per record, appending: the file grows, so the file system must also log the new size;
 *   3. write + force per record into a preallocated file (databases reuse zero-filled WAL segments);
 *   4. group commit: 64 writers hand records to one log thread, which writes a batch and forces it once.
 * force(false) is fdatasync on Linux. The file is created in the current folder, so run it on the disk
 * you want to measure. Run with: java FsyncBench.java
 */
public class FsyncBench {

    static final int RECORD = 100;
    static final Path LOG = Path.of("bench-wal.log");

    public static void main(String[] args) throws Exception {
        System.out.println("Commit records of " + RECORD + " bytes, file in the current folder");
        try {
            buffered(100_000);
            forceEach("2. append + force per record", 1_000, false);
            forceEach("3. preallocated + force per record", 1_000, true);
            groupCommit(64, 200);
        } finally {
            Files.deleteIfExists(LOG);
        }
    }

    /** Opens a fresh log: append-only, or a zero-filled file of `bytes` that commits overwrite in order. */
    static FileChannel open(long preallocate) throws IOException {
        Files.deleteIfExists(LOG);
        if (preallocate == 0) return FileChannel.open(LOG, CREATE, WRITE, APPEND);
        FileChannel ch = FileChannel.open(LOG, CREATE, WRITE);
        ch.write(ByteBuffer.allocate((int) preallocate));             // zero-fill, like wal_init_zero
        ch.force(true);
        ch.position(0);
        return ch;
    }

    static ByteBuffer record(long n) {
        ByteBuffer b = ByteBuffer.allocate(RECORD);
        b.putLong(n).put("SGM-PAY-2027-000042 debit 124950 paise".getBytes()).position(RECORD - 1).put((byte) '\n');
        return b.flip();
    }

    static void buffered(int n) throws IOException {
        try (FileChannel log = open(0)) {
            long t0 = System.nanoTime();
            for (int i = 0; i < n; i++) log.write(record(i));
            double s = (System.nanoTime() - t0) / 1e9;
            System.out.printf("  %-38s %.0f records/s, %.2f us each, not durable yet%n", "1. buffered write, no force", n / s, s * 1e6 / n);
        }
    }

    static void forceEach(String label, int n, boolean preallocated) throws IOException {
        long[] lat = new long[n];
        try (FileChannel log = open(preallocated ? (long) n * RECORD : 0)) {
            long t0 = System.nanoTime();
            for (int i = 0; i < n; i++) {
                long s = System.nanoTime();
                log.write(record(i));
                log.force(false);                                     // wait until the device has the data
                lat[i] = System.nanoTime() - s;
            }
            double s = (System.nanoTime() - t0) / 1e9;
            Arrays.sort(lat);
            System.out.printf("  %-38s %.0f records/s, p50 %.2f ms, p99 %.2f ms per commit%n",
                    label, n / s, lat[n / 2] / 1e6, lat[n * 99 / 100] / 1e6);
        }
    }

    record Pending(ByteBuffer data, CompletableFuture<Void> done) { }

    static void groupCommit(int writers, int commitsEach) throws Exception {
        int n = writers * commitsEach;
        BlockingQueue<Pending> queue = new ArrayBlockingQueue<>(writers);
        AtomicLong forces = new AtomicLong();
        try (FileChannel log = open((long) n * RECORD)) {
            Thread logWriter = Thread.ofPlatform().daemon().start(() -> {
                List<Pending> batch = new ArrayList<>();
                try {
                    while (true) {
                        batch.add(queue.take());                      // wait for the first commit...
                        queue.drainTo(batch);                         // ...and take every commit that queued meanwhile
                        for (Pending p : batch) log.write(p.data());
                        log.force(false);                             // one device flush for the whole batch
                        forces.incrementAndGet();
                        for (Pending p : batch) p.done().complete(null);
                        batch.clear();
                    }
                } catch (InterruptedException | IOException e) {
                    batch.forEach(p -> p.done().completeExceptionally(e));
                }
            });
            long[] lat = new long[n];
            AtomicLong next = new AtomicLong();
            long t0 = System.nanoTime();
            try (ExecutorService clients = Executors.newVirtualThreadPerTaskExecutor()) {
                for (int w = 0; w < writers; w++) {
                    clients.submit(() -> {
                        for (int i = 0; i < commitsEach; i++) {
                            long s = System.nanoTime();
                            Pending p = new Pending(record(i), new CompletableFuture<>());
                            queue.put(p);
                            p.done().join();                          // a commit returns only when it is durable
                            lat[(int) next.getAndIncrement()] = System.nanoTime() - s;
                        }
                        return null;
                    });
                }
            }
            double s = (System.nanoTime() - t0) / 1e9;
            logWriter.interrupt();
            Arrays.sort(lat);
            System.out.printf("  %-38s %.0f records/s, p50 %.2f ms, p99 %.2f ms per commit%n",
                    "4. group commit, " + writers + " writers", n / s, lat[n / 2] / 1e6, lat[n * 99 / 100] / 1e6);
            System.out.printf("     %d forces for %d commits: %.1f commits share each force on average%n",
                    forces.get(), n, n / (double) forces.get());
        }
    }
}
