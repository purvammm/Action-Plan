package example.sangam.loadtest;

import example.sangam.loadtest.ResultsTable.Row;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** results.csv and results.md, and the four checks that end results.md. */
class ResultsTableTest {

    static Row kill(Object down, int errorsAfter, int after) {
        return Row.of("kill").with("requests", 4000).with("errors", 0).with("killed_at_s", 5.0).with("down_at_s", down)
                .with("errors_after_down", errorsAfter).with("requests_after_down", after);
    }

    @Test
    void recordingReplacesOneScenarioAndKeepsTheRest(@TempDir Path dir) throws Exception {
        ResultsTable.record(dir, List.of(Row.of("cached").with("p95_ms", 2.04).with("errors", 0),
                Row.of("nocache").with("p95_ms", 23.2).with("errors", 0)));
        ResultsTable.record(dir, List.of(Row.of("cached").with("p95_ms", 1.96).with("errors", 0).with("description", "a, b")));

        Map<String, Row> rows = ResultsTable.read(dir.resolve("results.csv"));
        assertThat(rows).containsOnlyKeys("cached", "nocache");
        assertThat(rows.get("cached").get("p95_ms")).isEqualTo("2.0");
        assertThat(rows.get("cached").get("description")).as("commas never reach the CSV").isEqualTo("a; b");
        List<String> lines = Files.readAllLines(dir.resolve("results.csv"));
        assertThat(lines.getFirst()).isEqualTo(String.join(",", ResultsTable.COLUMNS));
        assertThat(lines.get(1)).as("rows in the order of the lab's steps").startsWith("nocache,");
        assertThat(lines).allMatch(l -> l.split(",", -1).length == ResultsTable.COLUMNS.size());
        assertThat(Files.readString(dir.resolve("results.md"))).contains("| cached |").contains("## Done when");
    }

    @Test
    void doneWhenChecks() {
        Map<String, Row> rows = Map.of(
                "lb-roundrobin", Row.of("lb-roundrobin").with("algorithm", "roundrobin").with("p95_ms", 523.3),
                "lb-leastconn", Row.of("lb-leastconn").with("algorithm", "leastconn").with("p95_ms", 23.7),
                "kill", kill(6.5, 0, 2692),
                "nocache", Row.of("nocache").with("p95_ms", 23.2).with("errors", 0),
                "cached", Row.of("cached").with("p95_ms", 2.0).with("errors", 0),
                "stampede", Row.of("stampede").with("requests", 1000).with("db_calls", 1).with("errors", 0).with("stale", 0));
        assertThat(DoneWhen.checks(rows)).allMatch(DoneWhen.Check::met);

        assertThat(DoneWhen.survivedKill(kill(null, 1333, 2000)).met()).as("no DOWN seen").isFalse();
        assertThat(DoneWhen.survivedKill(kill(6.5, 1, 2692)).met()).as("one failure after DOWN").isFalse();
        assertThat(DoneWhen.survivedKill(kill(19.0, 0, 200)).met()).as("too few requests after DOWN").isFalse();
        assertThat(DoneWhen.cachedFaster(rows.get("nocache"), Row.of("cached").with("p95_ms", 5.0).with("errors", 0)).met())
                .as("4.6 times is not 5").isFalse();
        assertThat(DoneWhen.oneCall(Row.of("stampede").with("db_calls", 3).with("errors", 0).with("stale", 0)).met()).isFalse();
        assertThat(DoneWhen.oneCall(Row.of("stampede").with("db_calls", 1).with("errors", 0).with("stale", 1000)).met())
                .as("one call but every menu stale: the price change was not invalidated").isFalse();
        assertThat(DoneWhen.compared(rows.get("lb-roundrobin"), Row.of("lb-leastconn").with("algorithm", "roundrobin")).met()).isFalse();
    }
}
