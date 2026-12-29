package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;

/**
 * Safe migrations: each one must run while the previous release still serves checkouts. The
 * Flyway run of every other test proves that the migrations work; this one proves they do not block.
 */
class MigrationLintTest {

    @Test
    void everyMigrationIsSafeWhileTheOldReleaseServesTraffic() throws Exception {
        List<String> problems = new ArrayList<>();
        List<Path> files;
        try (Stream<Path> list = Files.list(Path.of("src/main/resources/db/migration"))) {
            files = list.filter(f -> f.toString().endsWith(".sql")).sorted().toList();
        }
        for (Path file : files) {
            String name = file.getFileName().toString();
            String sql = Files.readString(file).toLowerCase(Locale.ROOT).replaceAll("--[^\n]*", "");
            boolean newTables = sql.contains("create table");
            if (!newTables && sql.matches("(?s).*create\\s+(unique\\s+)?index\\s+(?!concurrently).*")) {
                problems.add(name + ": CREATE INDEX without CONCURRENTLY blocks writes while it builds");
            }
            if (sql.contains("concurrently") && sql.split(";").length > 1 && !sql.split(";")[1].isBlank()) {
                problems.add(name + ": CONCURRENTLY must be alone in its file, outside a transaction");
            }
            if (sql.contains("alter table") && !sql.contains("lock_timeout")) {
                problems.add(name + ": ALTER TABLE without SET lock_timeout queues every query behind it");
            }
            if (sql.matches("(?s).*add\\s+column[^;]*not\\s+null(?![^;]*default).*")) {
                problems.add(name + ": a NOT NULL column without a default fails on a table with rows");
            }
            if (sql.matches("(?s).*(rename\\s+column|drop\\s+column).*")) {
                problems.add(name + ": renaming or dropping a column breaks the release still running (expand first)");
            }
        }
        System.out.printf(">> %d migrations checked: %s%n", files.size(), problems.isEmpty() ? "all safe" : problems);
        assertThat(problems).as("unsafe migrations").isEmpty();
    }
}
