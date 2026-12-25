package example.sangam.machine;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Optional;

/**
 * The machine half of the M2 lab: prints rows 17 to 21 of results.md.
 *
 * <pre>
 *   java -cp target/classes example.sangam.machine.Main               10,000 tasks, 100,000 + 1,000 writes (about 15 s)
 *   java -cp target/classes example.sangam.machine.Main --quick       1,000 tasks, 20,000 + 200 writes (about 3 s)
 *   java -cp target/classes example.sangam.machine.Main --dir ~/sangam  write the log file in that folder
 * </pre>
 *
 * The log file is written in the current folder unless --dir says otherwise, and deleted at the end. Run it on the
 * disk you care about: in WSL 2 that is the Linux file system (~/sangam), not /mnt/c.
 */
public final class Main {

    public static void main(String[] args) throws Exception {
        boolean quick = false;
        Path dir = Path.of(".");
        for (int i = 0; i < args.length; i++) {
            switch (args[i]) {
                case "--quick" -> quick = true;
                case "--dir" -> {
                    if (i + 1 == args.length) usage();
                    dir = Path.of(args[++i]);
                }
                default -> usage();
            }
        }
        int tasks = quick ? 1_000 : 10_000;
        Duration block = Duration.ofMillis(100);
        int bufferedWrites = quick ? 20_000 : 100_000;
        int forcedWrites = quick ? 200 : 1_000;

        System.out.printf("The machine, measured with Java %s on %d cores (%s %s)%s%n", Runtime.version(),
                Runtime.getRuntime().availableProcessors(), System.getProperty("os.name"), System.getProperty("os.arch"),
                quick ? ", quick run with fewer tasks and writes" : "");
        System.out.println();
        threads(tasks, block);
        System.out.println();
        writes(dir, bufferedWrites, forcedWrites);
        peakMemory().ifPresent(mb -> System.out.printf("%nPeak resident memory of this JVM: %,d MB%n", mb));
    }

    static void threads(int tasks, Duration block) {
        double blockSeconds = block.toMillis() / 1000.0;
        double floor = Math.ceil((double) tasks / ThreadMode.POOL_SIZE) * blockSeconds;
        System.out.printf("%,d tasks that each block for %d ms%n", tasks, block.toMillis());
        System.out.printf("     Little's law: a pool of %d finishes at most %d / %.1f s = %,.0f tasks a second, so at least %.1f s%n",
                ThreadMode.POOL_SIZE, ThreadMode.POOL_SIZE, blockSeconds, ThreadMode.POOL_SIZE / blockSeconds, floor);
        BlockingTasks bench = new BlockingTasks(System::nanoTime);
        BlockingTasks.Result pool = bench.run(ThreadMode.POOL_OF_200, tasks, block);
        BlockingTasks.Result perTask = bench.run(ThreadMode.PLATFORM_PER_TASK, tasks, block);
        BlockingTasks.Result virtual = bench.run(ThreadMode.VIRTUAL_PER_TASK, tasks, block);
        for (BlockingTasks.Result r : new BlockingTasks.Result[] {pool, perTask, virtual}) {
            if (r.completed() != r.tasks()) throw new IllegalStateException(r.mode() + " finished " + r.completed() + " of " + r.tasks() + " tasks");
        }
        System.out.printf("[17] %s: %.2f s (%,.0f tasks/s, at most %,d tasks at once, peak %,d OS threads)%n",
                pool.mode().label(), pool.seconds(), pool.tasksPerSecond(), pool.peakConcurrent(), pool.peakOsThreads());
        System.out.printf("     %s: %.2f s (%,.0f tasks/s, at most %,d tasks at once, peak %,d OS threads)%n",
                perTask.mode().label(), perTask.seconds(), perTask.tasksPerSecond(), perTask.peakConcurrent(), perTask.peakOsThreads());
        System.out.printf("[18] %s: %.2f s (%,.0f tasks/s, at most %,d tasks at once, %,d of them on virtual threads)%n",
                virtual.mode().label(), virtual.seconds(), virtual.tasksPerSecond(), virtual.peakConcurrent(), virtual.virtualTasks());
        System.out.printf("[19] peak OS threads during the virtual-thread run: %d%n", virtual.peakOsThreads());
    }

    static void writes(Path dir, int bufferedWrites, int forcedWrites) throws IOException {
        Path file = dir.resolve("sangam-commit-log.bin").toAbsolutePath().normalize();
        DurableWrites bench = new DurableWrites(System::nanoTime);
        System.out.printf("%d-byte commit records appended to %s%n", DurableWrites.RECORD_BYTES, file);
        try {
            try (DurableWrites.Log warm = new DurableWrites.FileLog(file)) {   // let the JIT compile the write path first
                bench.buffered(warm, 10_000);
                bench.forcedEach(warm, 20);
            }
            DurableWrites.Result buffered;
            try (DurableWrites.Log log = new DurableWrites.FileLog(file)) {
                buffered = bench.buffered(log, bufferedWrites);
            }
            DurableWrites.Result forced;
            try (DurableWrites.Log log = new DurableWrites.FileLog(file)) {
                forced = bench.forcedEach(log, forcedWrites);
            }
            System.out.printf("[20] without force: %.2f us per write (%,.0f writes a second); the records sit in the page cache, not yet on the device%n",
                    buffered.microsPerRecord(), buffered.recordsPerSecond());
            System.out.printf("[21] with a force after each: median %.2f ms per write, p99 %.2f ms (%,.0f writes a second, %,d forces)%n",
                    forced.p50Nanos() / 1e6, forced.p99Nanos() / 1e6, forced.recordsPerSecond(), forced.forces());
            System.out.printf("     a forced write cost about %,.0f times a buffered one%n",
                    forced.p50Nanos() / 1e3 / buffered.microsPerRecord());
        } finally {
            Files.deleteIfExists(file);
        }
    }

    /** VmHWM from /proc/self/status on Linux and WSL; empty elsewhere. */
    static Optional<Long> peakMemory() {
        try {
            for (String line : Files.readAllLines(Path.of("/proc/self/status"))) {
                if (line.startsWith("VmHWM:")) return Optional.of(Long.parseLong(line.replaceAll("[^0-9]", "")) / 1024);
            }
        } catch (IOException | RuntimeException e) {
            // not Linux: nothing to report
        }
        return Optional.empty();
    }

    private static void usage() {
        System.err.println("usage: java -cp target/classes example.sangam.machine.Main [--quick] [--dir <folder for the log file>]");
        System.exit(2);
    }
}
