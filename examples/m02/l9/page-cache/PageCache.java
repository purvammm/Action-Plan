import java.io.IOException;
import java.lang.foreign.Arena;
import java.lang.foreign.MemorySegment;
import java.lang.foreign.ValueLayout;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.SplittableRandom;

import static java.nio.file.StandardOpenOption.CREATE;
import static java.nio.file.StandardOpenOption.READ;
import static java.nio.file.StandardOpenOption.TRUNCATE_EXISTING;
import static java.nio.file.StandardOpenOption.WRITE;

/**
 * The page cache seen from Java, with one 512 MB file in the current folder:
 *   1. write() returns as soon as the bytes are in the page cache ("dirty" pages in memory);
 *   2. force() waits until the device has them: the disk's real speed;
 *   3. random 4 KB reads of the cached file with read(): a system call and a copy each;
 *   4. the same reads through a memory map (mmap): the file's pages are the process's memory.
 * The Dirty line of /proc/meminfo exists on Linux and WSL 2 only. Run with: java PageCache.java
 */
public class PageCache {

    static final Path FILE = Path.of("bench-data.bin");
    static final long SIZE = 512L << 20;
    static final int PAGE = 4096, READS = 200_000;
    static volatile long sink;                                      // keeps the JIT from skipping the reads

    public static void main(String[] args) throws Exception {
        System.out.printf("One %d MB file in the current folder%n", SIZE >> 20);
        try (FileChannel ch = FileChannel.open(FILE, CREATE, WRITE, READ, TRUNCATE_EXISTING)) {
            long dirtyBefore = dirtyMb();
            ByteBuffer chunk = ByteBuffer.allocateDirect(1 << 20);
            long t0 = System.nanoTime();
            for (long pos = 0; pos < SIZE; pos += chunk.capacity()) { chunk.clear(); ch.write(chunk); }
            double writeS = (System.nanoTime() - t0) / 1e9;
            long dirtyAfter = dirtyMb();
            System.out.printf("  1. write() 512 MB                     %.2f s (%.0f MB/s): memory speed%n", writeS, 512 / writeS);
            if (dirtyAfter >= 0) System.out.printf("     dirty pages waiting for write-back: %d MB before, %d MB after%n", dirtyBefore, dirtyAfter);

            t0 = System.nanoTime();
            ch.force(true);                                         // flush the dirty pages and wait for the device
            double forceS = (System.nanoTime() - t0) / 1e9;
            System.out.printf("  2. force() after the writes           %.2f s (%.0f MB/s): the device's speed%n", forceS, 512 / forceS);

            SplittableRandom rnd = new SplittableRandom(42);
            ByteBuffer page = ByteBuffer.allocateDirect(PAGE);
            t0 = System.nanoTime();
            for (int i = 0; i < READS; i++) { page.clear(); ch.read(page, rnd.nextLong(SIZE / PAGE) * PAGE); }
            System.out.printf("  3. random 4 KB read(), cached file    %.2f us per read%n", (System.nanoTime() - t0) / 1e3 / READS);

            try (Arena arena = Arena.ofConfined()) {
                MemorySegment map = ch.map(FileChannel.MapMode.READ_ONLY, 0, SIZE, arena);
                rnd = new SplittableRandom(42);
                long sum = 0;
                t0 = System.nanoTime();
                for (int i = 0; i < READS; i++) {
                    long base = rnd.nextLong(SIZE / PAGE) * PAGE;
                    for (int off = 0; off < PAGE; off += 8) sum += map.get(ValueLayout.JAVA_LONG_UNALIGNED, base + off);
                }
                sink = sum;
                System.out.printf("  4. random 4 KB through a memory map   %.2f us per read%n", (System.nanoTime() - t0) / 1e3 / READS);
            }
        } finally {
            Files.deleteIfExists(FILE);
        }
    }

    /** The kernel's count of modified file pages not yet written to disk, in MB; -1 when unavailable. */
    static long dirtyMb() {
        try {
            for (String line : Files.readAllLines(Path.of("/proc/meminfo"))) {
                if (line.startsWith("Dirty:")) return Long.parseLong(line.replaceAll("\\D", "")) / 1024;
            }
        } catch (IOException | NumberFormatException ignored) { }
        return -1;
    }
}
