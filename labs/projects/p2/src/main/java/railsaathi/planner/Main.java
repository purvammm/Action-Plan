package railsaathi.planner;

import java.io.IOException;
import java.io.PrintStream;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;

import railsaathi.planner.data.Generator;
import railsaathi.planner.data.NetworkFiles;
import railsaathi.planner.model.Network;
import railsaathi.planner.model.Station;
import railsaathi.planner.model.Stop;
import railsaathi.planner.model.Train;
import railsaathi.planner.query.DirectTrains;

/**
 * The command line. Exit status 0 means success, 1 bad input or a missing dataset, and 2 a usage
 * error or a command that is not built yet. Add a case to {@link #run} for each query you build.
 */
public final class Main {

    static final String USAGE = """
            Rail Saathi route planner

            Usage: java -jar target/rail-saathi-planner.jar COMMAND [OPTIONS]

            Ready:
              generate [--seed 2027] [--stations 3000] [--trains 2000] [--out data]
                                        write a generated network as CSV files
              info [--data data]        sizes, the fingerprint and station codes to try
              direct FROM TO [--data data]
                                        the trains from FROM to TO without a change
              time [--data data] [--queries 1000] [--seed 7]
                                        time the direct query on the whole network

            To build (see the README):
              waitlist TRAIN            the confirmation order of a train's waitlist (M12)
              platforms STATION         a platform plan for the station's timetable (M13)
              complete PREFIX           station names that start with PREFIX (M16)
              closure FROM TO           connectivity after closing the track FROM-TO (M19)
              route FROM TO [--by time|fare] [--max-changes K]
                                        the fastest or cheapest route (M20)
            """;

    private Main() { }

    public static void main(String[] args) {
        int status = run(args, System.out, System.err);
        if (status != 0) System.exit(status);
    }

    /** Runs one command, printing to out and err, and returns the exit status. */
    static int run(String[] args, PrintStream out, PrintStream err) {
        if (args.length == 0) {
            err.print(USAGE);
            return 2;
        }
        String command = args[0];
        if (List.of("help", "--help", "-h").contains(command)) {
            out.print(USAGE);
            return 0;
        }
        try {
            Args a = Args.parse(Arrays.copyOfRange(args, 1, args.length));
            return switch (command) {
                case "generate" -> generate(a, out);
                case "info" -> info(a, out);
                case "direct" -> direct(a, out);
                case "time" -> time(a, out);
                case "waitlist", "platforms", "complete", "closure", "route" -> {
                    err.println(command + " is not built yet: it is a milestone of the project (see the README).");
                    yield 2;
                }
                default -> {
                    err.println("unknown command " + command);
                    err.print(USAGE);
                    yield 2;
                }
            };
        } catch (NoSuchFileException e) {
            err.println("error: " + e.getFile() + " is missing. Run the generate command first, or pass --data with the folder it wrote.");
            return 1;
        } catch (IOException | IllegalArgumentException e) {
            err.println("error: " + e.getMessage());
            return 1;
        }
    }

    // ------------------------------------------------------------------ commands

    private static int generate(Args a, PrintStream out) throws IOException {
        a.expect(0, "seed", "stations", "trains", "out");
        long seed = a.number("seed", Generator.DEFAULT_SEED);
        int stations = (int) a.number("stations", Generator.DEFAULT_STATIONS, Generator.MIN_STATIONS, Generator.MAX_STATIONS);
        int trains = (int) a.number("trains", Generator.DEFAULT_TRAINS, Generator.MIN_TRAINS, Generator.MAX_TRAINS);
        Path dir = Path.of(a.text("out", "data"));
        long start = System.nanoTime();
        Network n = Generator.generate(seed, stations, trains);
        NetworkFiles.write(n, dir);
        out.printf(Locale.ROOT, "Wrote %s to %s in %.0f ms%n", describe(n), dir, millis(start));
        out.printf(Locale.ROOT, "Seed %d, fingerprint %s%n", seed, NetworkFiles.fingerprint(n));
        return 0;
    }

    private static int info(Args a, PrintStream out) throws IOException {
        a.expect(0, "data");
        Path dir = Path.of(a.text("data", "data"));
        Network n = NetworkFiles.read(dir);
        out.println("Rail Saathi network in " + dir + ": " + describe(n));
        out.println("Fingerprint " + NetworkFiles.fingerprint(n));
        Map<String, Integer> calls = new HashMap<>();
        for (Train t : n.trains()) for (Stop s : t.stops()) calls.merge(s.station(), 1, Integer::sum);
        out.println("The busiest stations, by trains calling each day:");
        n.stations().stream()
                .sorted(Comparator.comparingInt((Station s) -> -calls.getOrDefault(s.code(), 0)).thenComparing(Station::code))
                .limit(5)
                .forEach(s -> out.printf(Locale.ROOT, "  %-4s  %-26s %4d%n", s.code(), s.name(), calls.getOrDefault(s.code(), 0)));
        Train first = n.trains().getFirst();
        out.println("Try: direct " + first.stops().getFirst().station() + " " + first.stops().getLast().station());
        return 0;
    }

    private static int direct(Args a, PrintStream out) throws IOException {
        a.expect(2, "data");
        Network n = NetworkFiles.read(Path.of(a.text("data", "data")));
        String from = a.positional().get(0).toUpperCase(Locale.ROOT), to = a.positional().get(1).toUpperCase(Locale.ROOT);
        List<DirectTrains.Option> options = new DirectTrains(n).between(from, to);
        String route = "from " + from + " " + n.station(from).orElseThrow().name() + " to " + to + " " + n.station(to).orElseThrow().name();
        if (options.isEmpty()) {
            out.println("No direct train " + route + ".");
            return 0;
        }
        out.println(options.size() + (options.size() == 1 ? " direct train " : " direct trains ") + route + ", by departure time:");
        out.printf(Locale.ROOT, "%5s  %-7s  %-8s  %7s  %5s  %-11s  %s%n", "Train", "Departs", "Arrives", "Time", "Km", "Fare", "Name");
        for (DirectTrains.Option o : options) {
            out.printf(Locale.ROOT, "%5d  %-7s  %-8s  %7s  %5d  %-11s  %s%n", o.train().number(), Format.time(o.departsAt()),
                    Format.time(o.arrivesAt()), Format.duration(o.minutes()), o.km(), Format.rupees(o.farePaise()), o.train().name());
        }
        return 0;
    }

    private static int time(Args a, PrintStream out) throws IOException {
        a.expect(0, "data", "queries", "seed");
        int queries = (int) a.number("queries", 1_000, 1, 1_000_000);
        Random rnd = new Random(a.number("seed", 7));
        long start = System.nanoTime();
        Network n = NetworkFiles.read(Path.of(a.text("data", "data")));
        double loadMs = millis(start);
        start = System.nanoTime();
        DirectTrains direct = new DirectTrains(n);
        double indexMs = millis(start);
        String[][] pairs = new String[queries][];
        for (int q = 0; q < queries; q++) {                     // two stops of a random train, so most answers are not empty
            List<Stop> stops = n.trains().get(rnd.nextInt(n.trains().size())).stops();
            int i = rnd.nextInt(stops.size() - 1), j = i + 1 + rnd.nextInt(stops.size() - 1 - i);
            pairs[q] = new String[] {stops.get(i).station(), stops.get(j).station()};
        }
        long sink = 0;
        for (String[] p : pairs) sink += direct.between(p[0], p[1]).size();   // warm-up pass
        double[] ms = new double[queries];
        long answers = 0;
        for (int q = 0; q < queries; q++) {
            long t = System.nanoTime();
            answers += direct.between(pairs[q][0], pairs[q][1]).size();
            ms[q] = (System.nanoTime() - t) / 1e6;
        }
        Arrays.sort(ms);
        out.println("Network: " + describe(n));
        out.printf(Locale.ROOT, "Load the CSV files: %.0f ms. Build the direct-trains index: %.1f ms.%n", loadMs, indexMs);
        out.printf(Locale.ROOT, "direct: %s queries between two stops of a random train, after one warm-up pass%n", Format.count(queries));
        out.printf(Locale.ROOT, "  median %.4f ms, 95th percentile %.4f ms, slowest %.4f ms, %.1f trains per answer%n",
                ms[queries / 2], ms[(int) Math.ceil(queries * 0.95) - 1], ms[queries - 1], answers / (double) queries);
        out.printf(Locale.ROOT, "Java %s, %d processors (checksum %d)%n", System.getProperty("java.version"),
                Runtime.getRuntime().availableProcessors(), sink + answers);
        return 0;
    }

    // ------------------------------------------------------------------ helpers

    private static String describe(Network n) {
        return Format.count(n.stations().size()) + " stations, " + Format.count(n.trains().size()) + " trains, "
                + Format.count(n.stopCount()) + " stops, " + Format.count(n.tracks().size()) + " track segments, "
                + Format.count(n.waitlist().size()) + " waitlisted passengers and " + Format.count(n.cancellations().size()) + " cancellations";
    }

    private static double millis(long startNanos) {
        return (System.nanoTime() - startNanos) / 1e6;
    }

    /** The positional arguments and the --name value options of a command. */
    private record Args(List<String> positional, Map<String, String> options) {

        static Args parse(String[] args) {
            List<String> positional = new ArrayList<>();
            Map<String, String> options = new LinkedHashMap<>();
            for (int i = 0; i < args.length; i++) {
                if (args[i].startsWith("--")) {
                    if (i + 1 == args.length) throw new IllegalArgumentException(args[i] + " needs a value");
                    options.put(args[i].substring(2), args[++i]);
                } else {
                    positional.add(args[i]);
                }
            }
            return new Args(positional, options);
        }

        void expect(int count, String... allowed) {
            if (positional.size() != count) {
                throw new IllegalArgumentException("expected " + count + " argument" + (count == 1 ? "" : "s") + " before the options, found "
                        + positional.size() + " (run help)");
            }
            for (String name : options.keySet()) {
                if (!List.of(allowed).contains(name)) throw new IllegalArgumentException("unknown option --" + name + " (run help)");
            }
        }

        String text(String name, String fallback) {
            return options.getOrDefault(name, fallback);
        }

        long number(String name, long fallback) {
            return number(name, fallback, Long.MIN_VALUE, Long.MAX_VALUE);
        }

        long number(String name, long fallback, long min, long max) {
            String v = options.get(name);
            if (v == null) return fallback;
            long x;
            try {
                x = Long.parseLong(v);
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("--" + name + " needs a whole number, not " + v);
            }
            if (x < min || x > max) throw new IllegalArgumentException("--" + name + " must be from " + min + " to " + max + ": " + x);
            return x;
        }
    }
}
