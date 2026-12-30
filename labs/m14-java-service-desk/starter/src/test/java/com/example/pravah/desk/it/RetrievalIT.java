package com.example.pravah.desk.it;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.pravah.desk.LabPaths;
import com.example.pravah.desk.rag.CorpusIngestor;
import com.example.pravah.desk.rag.PolicyAnswers;
import com.example.pravah.desk.rag.RetrievalPromptEmbeddingModel;
import java.nio.file.Files;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Retrieval is deterministic once the embedding model is fixed, so it gets an exact measurement: recall@5 over the
 * answerable labelled questions of labs/data/pravah/rag-questions.jsonl, with lab 5's definition (the share of
 * must-cite sections among the sections of the top five chunks), and no superseded chunk in any result.
 */
class RetrievalIT extends DeskIT {

    /** Lab 5 measured 0.879 on the same chunks with the same embedding prompts; the bar leaves room for that. */
    static final double RECALL_BAR = 0.85;
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired
    VectorStore store;
    @Autowired
    CorpusIngestor ingestor;
    @Autowired
    RetrievalPromptEmbeddingModel embeddings;

    @Test
    void recallAtFiveOnTheLabelledQuestions() throws Exception {
        int chunks = ingestor.ingestIfEmpty();
        assertThat(ingestor.rows()).isEqualTo(chunks);
        List<JsonNode> questions = Files.readAllLines(LabPaths.data().resolve("rag-questions.jsonl")).stream()
                .filter(l -> !l.isBlank()).map(JSON::readTree).filter(q -> !q.path("must_cite").isEmpty()).toList();
        double recall = 0;
        int hits = 0;
        int superseded = 0;
        long t0 = System.nanoTime();
        for (JsonNode q : questions) {
            Set<String> must = new HashSet<>();
            q.path("must_cite").forEach(m -> must.add(m.path("doc_id").asString() + "#" + m.path("section_id").asString()));
            List<Document> top = store.similaritySearch(SearchRequest.builder().query(q.path("question").asString())
                    .topK(5).filterExpression(PolicyAnswers.CURRENT).build());
            Set<String> sections = new HashSet<>();
            for (Document d : top) {
                sections.add(String.valueOf(d.getMetadata().get("section")));
                superseded += "superseded".equals(d.getMetadata().get("status")) ? 1 : 0;
            }
            long found = must.stream().filter(sections::contains).count();
            recall += (double) found / must.size();
            hits += found > 0 ? 1 : 0;
        }
        double seconds = (System.nanoTime() - t0) / 1e9;
        recall /= questions.size();
        List<Document> unfiltered = store.similaritySearch(SearchRequest.builder()
                .query("How long is the battery of a Swift Pro covered?").topK(5).build());
        long v1 = unfiltered.stream().filter(d -> "superseded".equals(d.getMetadata().get("status"))).count();
        System.out.printf("retrieval: %d chunks in pgvector; %d labelled questions, recall@5 %.3f, hit@5 %.3f,"
                + " superseded chunks returned 0 of %d (%.1f s)%n", chunks, questions.size(), recall,
                (double) hits / questions.size(), questions.size() * 5, seconds);
        System.out.printf("retrieval without the status filter: %d of the top 5 for the Swift Pro battery question"
                + " come from the superseded warranty v1%n", v1);
        System.out.printf("embeddings so far: %d from lab 5's recorded vectors, %d sent to the model endpoint%n", embeddings.recordedCount(),
                embeddings.liveCount());
        assertThat(superseded).isZero();
        assertThat(recall).as("recall@5").isGreaterThanOrEqualTo(RECALL_BAR);
    }
}
