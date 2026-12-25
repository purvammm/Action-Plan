package example.sangam.machine;

import java.io.Closeable;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.function.LongSupplier;

import static java.nio.file.StandardOpenOption.CREATE;
import static java.nio.file.StandardOpenOption.TRUNCATE_EXISTING;
import static java.nio.file.StandardOpenOption.WRITE;

/**
 * Appends 100-byte commit records to a log, as a database's write-ahead log does, in two ways: buffered (the record
 * reaches the kernel's page cache and would be lost in a power cut) and forced (each write returns only when the
 * storage device has the record). The clock is injected so that tests can check the latency arithmetic.
 */
public final class DurableWrites {

    public static final int RECORD_BYTES = 100;

    /** The log the benchmark writes to: a file here, a fake in the tests. */
    public interface Log extends Closeable {
        void append(ByteBuffer record) throws IOException;

        /** Returns when everything appended so far is on the storage device. */
        void force() throws IOException;
    }

    /**
     * A new, empty file that grows by one record per append, so each force also commits the new file size.
     * force() is FileChannel.force(false), which is fdatasync on Linux.
     */
    public static final class FileLog implements Log {
        private final FileChannel channel;

        public FileLog(Path file) throws IOException {
            this.channel = FileChannel.open(file, CREATE, WRITE, TRUNCATE_EXISTING);
        }

        @Override
        public void append(ByteBuffer record) throws IOException {
            while (record.hasRemaining()) channel.write(record);
        }

        @Override
        public void force() throws IOException {
            channel.force(false);
        }

        @Override
        public void close() throws IOException {
            channel.close();
        }
    }

    /** What one run measured; forces is the number of force() calls the run made. */
    public record Result(String label, int records, long elapsedNanos, long p50Nanos, long p99Nanos, int forces) {

        public double microsPerRecord() {
            return elapsedNanos / 1e3 / records;
        }

        public double recordsPerSecond() {
            return records / (elapsedNanos / 1e9);
        }
    }

    /** One write of the benchmark: record i goes to the log. */
    @FunctionalInterface
    interface Step {
        void write(int i) throws IOException;
    }

    private final LongSupplier nanoTime;

    /** @param nanoTime the clock, {@code System::nanoTime} outside tests */
    public DurableWrites(LongSupplier nanoTime) {
        this.nanoTime = nanoTime;
    }

    /** Appends n records and never forces: fast, and not durable until the kernel writes the pages back. */
    public Result buffered(Log log, int n) throws IOException {
        Counting counted = new Counting(log);
        return measure("buffered", n, counted, i -> counted.append(record(i)));
    }

    /** Appends n records, each one durable before the next starts, as a database does before it confirms a commit. */
    public Result forcedEach(Log log, int n) throws IOException {
        Counting counted = new Counting(log);
        return measure("force after each", n, counted, i -> {
            counted.append(record(i));
            // Lab step 5: here the record is only in the kernel's page cache. Make it durable before the next
            // write starts: the Log interface above has the call that waits for the storage device.
        });
    }

    private Result measure(String label, int n, Counting log, Step step) throws IOException {
        long[] latency = new long[n];
        long start = nanoTime.getAsLong();
        for (int i = 0; i < n; i++) {
            long t0 = nanoTime.getAsLong();
            step.write(i);
            latency[i] = nanoTime.getAsLong() - t0;
        }
        long elapsed = nanoTime.getAsLong() - start;
        Arrays.sort(latency);
        return new Result(label, n, elapsed, latency[n / 2], latency[(int) ((long) (n - 1) * 99 / 100)], log.forces);
    }

    /** Record n: a sequence number, a SangamPay ledger line in paise, padding and a newline, exactly 100 bytes. */
    static ByteBuffer record(long n) {
        ByteBuffer b = ByteBuffer.allocate(RECORD_BYTES);
        b.put(String.format("%012d SGM-PAY-2027-000042 debit 124950 paise", n).getBytes(StandardCharsets.US_ASCII));
        while (b.position() < RECORD_BYTES - 1) b.put((byte) ' ');
        b.put((byte) '\n');
        return b.flip();
    }

    /** Counts force() calls on the way to the real log. */
    private static final class Counting implements Log {
        private final Log inner;
        private int forces;

        Counting(Log inner) {
            this.inner = inner;
        }

        @Override
        public void append(ByteBuffer record) throws IOException {
            inner.append(record);
        }

        @Override
        public void force() throws IOException {
            forces++;
            inner.force();
        }

        @Override
        public void close() throws IOException {
            inner.close();
        }
    }
}
