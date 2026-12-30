package com.example.pravah.desk;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.io.Reader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.yaml.snakeyaml.Yaml;

/** The course's prompt library (src/content/prompts/m14.yaml) shows exactly the prompt files this lab sends. */
class PromptLibraryTest {

    @Test
    @SuppressWarnings("unchecked")
    void theLibraryShowsTheLabsPromptFiles() throws Exception {
        Path library = LabPaths.lab().resolve("../../src/content/prompts/m14.yaml").normalize();
        assumeTrue(Files.exists(library), "the prompt library is in the course repository, not in the lab download");
        try (Reader in = Files.newBufferedReader(library)) {
            Map<String, Object> doc = new Yaml().load(in);
            List<Map<String, Object>> prompts = (List<Map<String, Object>>) doc.get("prompts");
            assertThat(prompts).extracting(p -> p.get("id"))
                    .containsExactly("desk-triage.v1", "desk-answer.v1", "desk-booking.v1");
            for (Map<String, Object> p : prompts) {
                assertThat(p.get("template")).as(p.get("id") + " in the library")
                        .isEqualTo(Prompts.load((String) p.get("id")));
            }
        }
    }
}
