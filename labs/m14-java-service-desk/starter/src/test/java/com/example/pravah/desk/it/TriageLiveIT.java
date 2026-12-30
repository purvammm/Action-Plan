package com.example.pravah.desk.it;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.pravah.desk.LabPaths;
import com.example.pravah.desk.ModelClients;
import com.example.pravah.desk.support.OllamaReplayServer;
import com.example.pravah.desk.support.RecordedTickets;
import com.example.pravah.desk.support.TriageComparison;
import com.example.pravah.desk.triage.DeskServiceRequest;
import com.example.pravah.desk.triage.LangChain4jTriager;
import com.example.pravah.desk.triage.SpringAiTriager;
import com.example.pravah.desk.triage.Ticket;
import com.example.pravah.desk.triage.Triager;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Triage against the real local model, three ways:
 *
 * <ul>
 *   <li>default (every verify): one ticket through both desks, live;</li>
 *   <li>{@code -Ddesk.record=true} (./verify.sh --record): the ten tickets recorded once through the Spring AI desk
 *       (fixtures/triage-recorded.jsonl; tickets already recorded are skipped), then replayed into the LangChain4j
 *       desk;</li>
 *   <li>{@code -Ddesk.live=true} (./verify.sh --live): the ten tickets through both desks live, each ticket's result
 *       saved in out/triage-live.jsonl as it finishes (a stopped run resumes), and the agreement reported as it is.</li>
 * </ul>
 */
class TriageLiveIT {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Test
    void triageAgainstTheLocalModel() throws Exception {
        String ollama = DeskServices.ollamaUrl();
        if (Boolean.getBoolean("desk.record")) {
            record(ollama);
        } else if (Boolean.getBoolean("desk.live")) {
            liveTen(ollama);
        } else {
            List<Ticket> one = RecordedTickets.load().stream().filter(t -> t.id().equals("TK-1371")).toList();
            var settings = RecordedTickets.settings(ollama);
            System.out.printf("live triage: TK-1371 through both desks, %s at temperature %s, seed %d%n",
                    settings.model(), settings.temperature(), settings.seed());
            List<TriageComparison.Row> rows = TriageComparison.run(springAi(ollama), langChain4j(ollama), one);
            TriageComparison.summarise(rows);
            System.out.printf("live triage took %.0f s for 2 model calls%n", rows.getFirst().seconds());
            assertThat(rows.getFirst().springAi()).contains("\"prompt_version\":\"desk-triage.v1\"");
            assertThat(rows.getFirst().langChain4j()).contains("\"prompt_version\":\"desk-triage.v1\"");
        }
    }

    private static Triager springAi(String ollama) {
        return new SpringAiTriager(ChatClient.builder(ModelClients.ollamaChatModel(RecordedTickets.settings(ollama))));
    }

    private static Triager langChain4j(String ollama) {
        return new LangChain4jTriager(RecordedTickets.settings(ollama));
    }

    /** The ten tickets live through both desks; finished tickets are kept in out/triage-live.jsonl. */
    private static void liveTen(String ollama) throws Exception {
        Path done = LabPaths.lab().resolve("out/triage-live.jsonl");
        Files.createDirectories(done.getParent());
        Map<String, JsonNode> finished = new LinkedHashMap<>();
        for (JsonNode line : OllamaReplayServer.readLines(done)) {
            finished.put(line.path("ticket_id").asString(), line);
        }
        Triager a = springAi(ollama);
        Triager b = langChain4j(ollama);
        System.out.printf("live triage: the ten tickets through both desks (%d already done in %s)%n", finished.size(), done);
        for (Ticket t : RecordedTickets.load()) {
            if (finished.containsKey(t.id())) {
                continue;
            }
            TriageComparison.Row r = TriageComparison.run(a, b, List.of(t)).getFirst();
            Map<String, Object> line = new LinkedHashMap<>();
            line.put("ticket_id", t.id());
            line.put("spring_ai", JSON.readTree(r.springAi()));
            line.put("langchain4j", JSON.readTree(r.langChain4j()));
            line.put("seconds", Math.round(r.seconds() * 10) / 10.0);
            Files.writeString(done, JSON.writeValueAsString(line) + "\n", StandardCharsets.UTF_8,
                    StandardOpenOption.CREATE, StandardOpenOption.APPEND);
            finished.put(t.id(), JSON.valueToTree(line));
        }
        List<TriageComparison.Row> rows = new ArrayList<>();
        double seconds = 0;
        for (Ticket t : RecordedTickets.load()) {
            JsonNode line = finished.get(t.id());
            String sa = JSON.writeValueAsString(line.get("spring_ai"));
            String lc = JSON.writeValueAsString(line.get("langchain4j"));
            DeskServiceRequest ra = JSON.treeToValue(line.get("spring_ai"), DeskServiceRequest.class);
            DeskServiceRequest rb = JSON.treeToValue(line.get("langchain4j"), DeskServiceRequest.class);
            rows.add(new TriageComparison.Row(t, sa, lc, sa.equals(lc), RecordedTickets.agreement(ra, t.label()),
                    RecordedTickets.agreement(rb, t.label()), line.path("seconds").asDouble()));
            seconds += line.path("seconds").asDouble();
            System.out.printf("%s %-8s %s %s%n", t.id(), t.language(), sa.equals(lc) ? "same     " : "DIFFERENT", sa);
            if (!sa.equals(lc)) {
                System.out.printf("%s langchain4j        %s%n", " ".repeat(t.id().length()), lc);
            }
        }
        TriageComparison.summarise(rows);
        System.out.printf("live triage: %d model calls, %.0f s in all%n", 2 * rows.size(), seconds);
        TriageComparison.write(Path.of("target/parity/triage-live.json"), rows, Map.of("mode", "live",
                "model", RecordedTickets.settings(ollama).model()));
    }

    private static void record(String ollama) throws Exception {
        Path file = LabPaths.triageRecordings();
        List<Ticket> tickets = RecordedTickets.load();
        try (OllamaReplayServer recorder = OllamaReplayServer.record(file, ollama, "spring-ai")) {
            Triager springAi = springAi(recorder.url());
            for (Ticket t : tickets) {
                long t0 = System.nanoTime();
                DeskServiceRequest r = springAi.triage(t);
                System.out.printf("recorded %s in %.1f s: %s %s%n", t.id(), (System.nanoTime() - t0) / 1e9,
                        r.issueCategory(), r.urgency());
            }
        }
        System.out.println("recordings in " + file + ": " + OllamaReplayServer.readLines(file).size());
        try (OllamaReplayServer replay = OllamaReplayServer.replay(file)) {
            List<TriageComparison.Row> rows = TriageComparison.run(springAi(replay.url()), langChain4j(replay.url()), tickets);
            TriageComparison.summarise(rows);
            assertThat(replay.misses()).isEmpty();
            assertThat(rows).allSatisfy(r -> assertThat(r.langChain4j()).isEqualTo(r.springAi()));
        }
    }
}
