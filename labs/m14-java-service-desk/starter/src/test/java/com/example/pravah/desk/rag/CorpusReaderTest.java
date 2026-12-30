package com.example.pravah.desk.rag;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.pravah.desk.LabPaths;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.ai.document.Document;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The Java ETL makes exactly lab 5's chunks, so its citations name the sections lab 5 and lab 8 use. */
class CorpusReaderTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Test
    void makesLab5sChunksWithTheirMetadata() throws Exception {
        List<Document> docs = new CorpusReader(LabPaths.data().resolve("docs")).get();
        JsonNode lab5 = JSON.readTree(LabPaths.lab5Fixtures().resolve("chunks.json").toFile());
        Map<String, String> ours = new LinkedHashMap<>();
        for (Document d : docs) {
            String text = d.getText();
            String heading = text.substring(text.indexOf("] ") + 2, text.indexOf('\n'));
            String body = text.substring(text.indexOf('\n') + 1);
            ours.put((String) d.getMetadata().get("chunk_id"), fingerprint(heading, body));
        }
        Map<String, String> theirs = new LinkedHashMap<>();
        lab5.path("chunks").properties().forEach(e -> theirs.put(e.getKey(), e.getValue().asString()));
        assertThat(ours).as("chunk ids and fingerprints against labs/m05-pravah-mitra-v0/fixtures/chunks.json")
                .containsExactlyInAnyOrderEntriesOf(theirs);

        long superseded = docs.stream().filter(d -> "superseded".equals(d.getMetadata().get("status"))).count();
        long staff = docs.stream().filter(d -> "staff".equals(d.getMetadata().get("access"))).count();
        assertThat(docs.stream().filter(d -> d.getMetadata().get("doc_id").equals("warranty-v1"))
                .allMatch(d -> d.getMetadata().get("status").equals("superseded"))).isTrue();
        System.out.printf("corpus: %d chunks from 17 documents, all %d fingerprints equal lab 5's; %d superseded"
                + " (warranty-v1), %d staff-only%n", docs.size(), theirs.size(), superseded, staff);
    }

    /** Lab 5's fingerprint: sha256 of json.dumps([title, text], ensure_ascii=False), first 16 hex digits. */
    private static String fingerprint(String title, String text) throws Exception {
        String dumped = "[" + JSON.writeValueAsString(title) + ", " + JSON.writeValueAsString(text) + "]";
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(dumped.getBytes(StandardCharsets.UTF_8));
        return HexFormat.of().formatHex(digest).substring(0, 16);
    }
}
