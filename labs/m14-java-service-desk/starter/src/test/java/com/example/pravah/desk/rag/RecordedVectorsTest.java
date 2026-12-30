package com.example.pravah.desk.rag;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.pravah.desk.LabPaths;
import java.nio.file.Files;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.ai.document.Document;
import tools.jackson.databind.json.JsonMapper;

/** The desk embeds exactly lab 5's inputs, so every chunk and labelled question finds its recorded vector. */
class RecordedVectorsTest {

    @Test
    void everyChunkAndLabelledQuestionHasARecordedVector() throws Exception {
        RecordedVectors recorded = RecordedVectors.load(LabPaths.lab5Fixtures(), "embeddinggemma:300m");
        var model = new RetrievalPromptEmbeddingModel(null, recorded);
        List<Document> chunks = new CorpusReader(LabPaths.data().resolve("docs")).get();
        long chunkHits = chunks.stream().filter(d -> recorded.find(model.getEmbeddingContent(d)) != null).count();
        JsonMapper json = JsonMapper.builder().build();
        List<String> questions = Files.readAllLines(LabPaths.data().resolve("rag-questions.jsonl")).stream()
                .filter(l -> !l.isBlank()).map(l -> json.readTree(l).path("question").asString()).toList();
        long questionHits = questions.stream()
                .filter(q -> recorded.find(RetrievalPromptEmbeddingModel.QUERY_PROMPT + q) != null).count();
        System.out.printf("embeddings: lab 5 recorded %d vectors; %d of %d chunks and %d of %d labelled questions"
                + " find theirs%n", recorded.size(), chunkHits, chunks.size(), questionHits, questions.size());
        assertThat(chunkHits).isEqualTo(chunks.size());
        assertThat(questionHits).isEqualTo(questions.size());
        float[] v = recorded.find(model.getEmbeddingContent(chunks.getFirst()));
        double norm = 0;
        for (float x : v) {
            norm += x * x;
        }
        assertThat(v).hasSize(768);
        assertThat(norm).isCloseTo(1.0, org.assertj.core.data.Offset.offset(1e-4));
    }
}
