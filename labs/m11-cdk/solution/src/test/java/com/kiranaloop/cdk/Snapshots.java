package com.kiranaloop.cdk;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;
import software.amazon.awscdk.assertions.Template;

/**
 * Compares a template with a reviewed copy in src/test/resources/snapshots (lesson 11.4). Jackson comes with
 * aws-cdk-lib. A missing snapshot is written on a laptop; in CI (GitHub Actions sets CI=true) it fails, so that a
 * deleted snapshot cannot pass unnoticed.
 */
final class Snapshots {
    private static final ObjectMapper JSON = new ObjectMapper()
            .enable(SerializationFeature.INDENT_OUTPUT).enable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS);

    static void assertMatches(final String name, final Template template) throws Exception {
        Path file = Path.of("src/test/resources/snapshots", name + ".json");
        String actual = JSON.writeValueAsString(template.toJSON());
        boolean update = Boolean.getBoolean("snapshot.update");
        if (!Files.exists(file) && "true".equals(System.getenv("CI")) && !update) {
            fail("No snapshot " + file + " in CI: run mvn test on your laptop, review the new file and commit it.");
        }
        if (update || !Files.exists(file)) {
            Files.createDirectories(file.getParent());
            Files.writeString(file, actual + "\n");
            System.out.println("Snapshot written: " + file + " (review it and commit it)");
            return;
        }
        List<String> changes = new ArrayList<>();
        compare("", JSON.readTree(file.toFile()), JSON.readTree(actual), changes);
        assertTrue(changes.isEmpty(), "The template no longer matches " + file + ":\n  " + String.join("\n  ", changes)
                + "\nIf the change is intended, run mvn test -Dsnapshot.update=true and commit the new snapshot.");
    }

    private static void compare(final String path, final JsonNode before, final JsonNode after, final List<String> out) {
        if (before.equals(after)) {
            return;
        }
        if (before.isObject() && after.isObject()) {
            TreeSet<String> keys = new TreeSet<>();
            before.fieldNames().forEachRemaining(keys::add);
            after.fieldNames().forEachRemaining(keys::add);
            keys.forEach(k -> compare(path + "/" + k, before.path(k), after.path(k), out));
        } else {
            out.add(path + ": " + (before.isMissingNode() ? "(absent)" : before) + " -> " + (after.isMissingNode() ? "(absent)" : after));
        }
    }

    private Snapshots() { }
}
