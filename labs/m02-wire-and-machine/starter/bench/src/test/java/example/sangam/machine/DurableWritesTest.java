package example.sangam.machine;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class DurableWritesTest {

    /** An in-memory log that remembers what was appended and how often it was forced. */
    static final class MemoryLog implements DurableWrites.Log {
        final ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        int forces;
        int bytesAtLastForce;

        @Override
        public void append(ByteBuffer record) {
            byte[] b = new byte[record.remaining()];
            record.get(b);
            bytes.writeBytes(b);
        }

        @Override
        public void force() {
            forces++;
            bytesAtLastForce = bytes.size();
        }

        @Override
        public void close() {
        }
    }

    private final DurableWrites bench = new DurableWrites(System::nanoTime);

    @Test
    @DisplayName("buffered writes append every record and never force")
    void bufferedNeverForces() throws IOException {
        MemoryLog log = new MemoryLog();

        DurableWrites.Result r = bench.buffered(log, 500);

        assertThat(r.forces()).isZero();
        assertThat(log.forces).isZero();
        assertThat(log.bytes.size()).isEqualTo(500 * DurableWrites.RECORD_BYTES);
    }

    @Test
    @DisplayName("forced writes force once per record, after the record is appended (lab step 5)")
    void forcedEachForcesOncePerRecord() throws IOException {
        MemoryLog log = new MemoryLog();

        DurableWrites.Result r = bench.forcedEach(log, 200);

        assertThat(log.forces).as("a write is durable only after force(), so every record needs one").isEqualTo(200);
        assertThat(r.forces()).isEqualTo(200);
        assertThat(log.bytesAtLastForce).as("the last force comes after the last record").isEqualTo(200 * DurableWrites.RECORD_BYTES);
    }

    @Test
    @DisplayName("a real file gets 100-byte records that end with a newline")
    void recordsReachTheFile(@TempDir Path dir) throws IOException {
        Path file = dir.resolve("log.bin");
        try (DurableWrites.Log log = new DurableWrites.FileLog(file)) {
            bench.forcedEach(log, 20);
        }

        assertThat(Files.size(file)).isEqualTo(20L * DurableWrites.RECORD_BYTES);
        List<String> lines = Files.readAllLines(file, StandardCharsets.US_ASCII);
        assertThat(lines).hasSize(20);
        assertThat(lines.get(7)).startsWith("000000000007 SGM-PAY-2027-000042 debit 124950 paise").hasSize(DurableWrites.RECORD_BYTES - 1);
    }

    @Test
    @DisplayName("latencies come from the injected clock: one tick per clock call")
    void latenciesUseTheInjectedClock() throws IOException {
        long[] now = {0};
        DurableWrites ticking = new DurableWrites(() -> now[0] += 1_000);   // every call moves the clock 1 µs

        DurableWrites.Result r = ticking.buffered(new MemoryLog(), 100);

        assertThat(r.p50Nanos()).isEqualTo(1_000);
        assertThat(r.p99Nanos()).isEqualTo(1_000);
        assertThat(r.elapsedNanos()).isEqualTo(201_000);   // two calls per record and one at the end
        assertThat(r.records()).isEqualTo(100);
    }
}
