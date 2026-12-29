import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import jdk.jfr.consumer.RecordedEvent;
import jdk.jfr.consumer.RecordedFrame;
import jdk.jfr.consumer.RecordingFile;

/**
 * A flame graph in numbers: which methods were on the stack in how many JFR execution samples.
 *
 *   java tools/JfrHotspots.java search.jfr                      your frames (in.rasoirush) and where their time goes
 *   java tools/JfrHotspots.java search.jfr java.text.Normalizer the same for another package or class
 *   java tools/JfrHotspots.java search.jfr --share a.B.m,c.D.n    one number for scripts: % of samples with any of them
 */
public class JfrHotspots {

    public static void main(String[] args) throws IOException {
        Path file = Path.of(args[0]);
        List<List<String>> stacks = new ArrayList<>();
        try (RecordingFile recording = new RecordingFile(file)) {
            while (recording.hasMoreEvents()) {
                RecordedEvent event = recording.readEvent();
                if (event.getEventType().getName().equals("jdk.ExecutionSample") && event.getStackTrace() != null) {
                    List<String> frames = new ArrayList<>();
                    for (RecordedFrame frame : event.getStackTrace().getFrames()) {
                        frames.add(frame.getMethod().getType().getName() + "." + frame.getMethod().getName());
                    }
                    stacks.add(frames);                                // frames.get(0) is the running method
                }
            }
        }
        if (args.length > 2 && args[1].equals("--share")) {
            System.out.printf(Locale.ROOT, "%.1f%n", share(stacks, args[2]));
            return;
        }
        String prefix = args.length > 1 ? args[1] : "in.rasoirush";
        System.out.printf(Locale.ROOT, "%s: %,d execution samples (jdk.ExecutionSample)%n", file.getFileName(), stacks.size());
        if (stacks.isEmpty()) {
            return;
        }
        Map<String, Integer> onStack = new HashMap<>();
        Map<String, Integer> innermost = new HashMap<>();
        for (List<String> stack : stacks) {
            Set<String> seen = new LinkedHashSet<>();
            for (String frame : stack) {
                if (frame.startsWith(prefix)) {
                    seen.add(frame);
                }
            }
            seen.forEach(frame -> onStack.merge(frame, 1, Integer::sum));
            if (!seen.isEmpty()) {
                innermost.merge(seen.iterator().next(), 1, Integer::sum);
            }
        }
        System.out.printf("%nSamples with the method anywhere on the stack (%s):%n", prefix);
        print(onStack, stacks.size(), 8);
        System.out.printf("%nSamples by the innermost %s method, the one closest to the CPU:%n", prefix);
        print(innermost, stacks.size(), 5);
        String hottest = innermost.entrySet().stream().max(Map.Entry.comparingByValue()).map(Map.Entry::getKey).orElse(null);
        if (hottest != null) {
            Map<String, Integer> running = new HashMap<>();
            int under = 0;
            for (List<String> stack : stacks) {
                if (stack.contains(hottest)) {
                    running.merge(stack.getFirst(), 1, Integer::sum);
                    under++;
                }
            }
            System.out.printf(Locale.ROOT, "%nWhat was running in the %,d samples that went through %s:%n", under, hottest);
            print(running, under, 5);
        }
    }

    static double share(List<List<String>> stacks, String frames) {
        if (stacks.isEmpty()) {
            return 0;
        }
        List<String> wanted = List.of(frames.split(","));
        long hits = stacks.stream()
                .filter(stack -> stack.stream().anyMatch(f -> wanted.stream().anyMatch(f::startsWith)))
                .count();
        return 100.0 * hits / stacks.size();
    }

    private static void print(Map<String, Integer> counts, int total, int limit) {
        counts.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .limit(limit)
                .forEach(e -> System.out.printf(Locale.ROOT, "  %5.1f%%  %s%n", 100.0 * e.getValue() / total, e.getKey()));
    }
}
