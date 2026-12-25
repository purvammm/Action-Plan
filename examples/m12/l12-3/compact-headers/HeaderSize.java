import java.lang.management.ManagementFactory;
import java.util.concurrent.TimeUnit;

/** One million price values and one million basket lines, as a catalogue cache might hold them. */
public class HeaderSize {
    record Paise(long value) {}
    record BasketLine(String sku, int quantity, long paise) {}

    static Object[] keep;

    public static void main(String[] args) throws Exception {
        int n = 1_000_000;
        var prices = new Paise[n];
        var lines = new BasketLine[n];
        for (int i = 0; i < n; i++) {
            prices[i] = new Paise(3_000 + i);
            lines[i] = new BasketLine("RR-SKU-0042", 1 + i % 5, 3_000L * (1 + i % 5));
        }
        keep = new Object[] { prices, lines };
        System.gc();
        long used = ManagementFactory.getMemoryMXBean().getHeapMemoryUsage().getUsed();
        boolean compact = ManagementFactory.getRuntimeMXBean().getInputArguments().contains("-XX:+UseCompactObjectHeaders");
        System.out.printf("compact object headers %-5s heap used after GC: %d MB%n", compact, used >> 20);

        // Ask the JVM for its own class histogram, as you would with jcmd <pid> GC.class_histogram
        var jcmd = new ProcessBuilder("jcmd", Long.toString(ProcessHandle.current().pid()), "GC.class_histogram")
                .redirectErrorStream(true).start();
        try (var out = jcmd.inputReader()) {
            out.lines()
               .filter(l -> l.matches(".*HeaderSize\\$(Paise|BasketLine)$"))
               .map(l -> l.trim().split("\\s+"))
               .forEach(c -> System.out.printf("  %-24s %,10d instances %,12d bytes = %d bytes each%n",
                       c[3].replace("HeaderSize$", ""), Long.parseLong(c[1]), Long.parseLong(c[2]),
                       Long.parseLong(c[2]) / Long.parseLong(c[1])));
        }
        jcmd.waitFor(30, TimeUnit.SECONDS);
    }
}
