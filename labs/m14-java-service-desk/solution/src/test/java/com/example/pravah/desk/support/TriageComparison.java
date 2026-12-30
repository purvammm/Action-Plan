package com.example.pravah.desk.support;

import com.example.pravah.desk.triage.DeskServiceRequest;
import com.example.pravah.desk.triage.Ticket;
import com.example.pravah.desk.triage.Triager;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import tools.jackson.databind.json.JsonMapper;

/** Both desks on the same tickets: their JSON side by side, and how each agrees with the human labels. */
public final class TriageComparison {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    public record Row(Ticket ticket, String springAi, String langChain4j, boolean same,
                      Map<String, Boolean> springAiLabels, Map<String, Boolean> langChain4jLabels, double seconds) {
    }

    private TriageComparison() {
    }

    /** Triages every ticket with both engines, Spring AI first, and prints one line per ticket. */
    public static List<Row> run(Triager springAi, Triager langChain4j, List<Ticket> tickets) {
        List<Row> rows = new ArrayList<>();
        for (Ticket t : tickets) {
            long t0 = System.nanoTime();
            DeskServiceRequest a = springAi.triage(t);
            DeskServiceRequest b = langChain4j.triage(t);
            double seconds = (System.nanoTime() - t0) / 1e9;
            String ja = JSON.writeValueAsString(a);
            String jb = JSON.writeValueAsString(b);
            Row row = new Row(t, ja, jb, ja.equals(jb), RecordedTickets.agreement(a, t.label()),
                    RecordedTickets.agreement(b, t.label()), seconds);
            rows.add(row);
            System.out.printf("%s %-8s %s %s%n", t.id(), t.language(), row.same() ? "same     " : "DIFFERENT", ja);
            if (!row.same()) {
                System.out.printf("%s langchain4j        %s%n", " ".repeat(t.id().length()), jb);
            }
        }
        return rows;
    }

    /** The summary lines: identical JSON, and agreement with the labels per field. */
    public static void summarise(List<Row> rows) {
        long same = rows.stream().filter(Row::same).count();
        System.out.printf("same JSON from both desks: %d of %d tickets%n", same, rows.size());
        System.out.println("agreement with the labels, spring-ai: " + fields(rows, true));
        if (same != rows.size()) {
            System.out.println("agreement with the labels, langchain4j: " + fields(rows, false));
        }
    }

    private static String fields(List<Row> rows, boolean springAi) {
        Map<String, Integer> ok = new LinkedHashMap<>();
        for (Row r : rows) {
            (springAi ? r.springAiLabels() : r.langChain4jLabels()).forEach((k, v) -> ok.merge(k, v ? 1 : 0, Integer::sum));
        }
        StringBuilder out = new StringBuilder();
        ok.forEach((k, v) -> out.append(out.isEmpty() ? "" : ", ").append(k).append(' ').append(v).append('/').append(rows.size()));
        return out.toString();
    }

    /** Writes the rows and the run's settings to a JSON report under target/. */
    public static void write(Path file, List<Row> rows, Map<String, Object> meta) {
        Map<String, Object> report = new LinkedHashMap<>(meta);
        List<Map<String, Object>> out = new ArrayList<>();
        for (Row r : rows) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("ticket_id", r.ticket().id());
            m.put("language", r.ticket().language());
            m.put("label_intent", r.ticket().intent());
            m.put("same", r.same());
            m.put("spring_ai", JSON.readTree(r.springAi()));
            m.put("langchain4j", JSON.readTree(r.langChain4j()));
            m.put("labels_spring_ai", r.springAiLabels());
            m.put("labels_langchain4j", r.langChain4jLabels());
            m.put("seconds_both", Math.round(r.seconds() * 10) / 10.0);
            out.add(m);
        }
        report.put("same", rows.stream().filter(Row::same).count());
        report.put("tickets", out);
        try {
            Files.createDirectories(file.getParent());
            Files.writeString(file, JSON.writerWithDefaultPrettyPrinter().writeValueAsString(report) + "\n");
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
