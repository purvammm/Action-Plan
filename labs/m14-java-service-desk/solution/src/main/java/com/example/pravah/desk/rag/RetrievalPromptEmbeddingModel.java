package com.example.pravah.desk.rag;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.ai.document.Document;
import org.springframework.ai.embedding.Embedding;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.embedding.EmbeddingOptions;
import org.springframework.ai.embedding.EmbeddingRequest;
import org.springframework.ai.embedding.EmbeddingResponse;

/**
 * The embedding model as the desk uses it, wrapped around Spring AI's Ollama embedding model:
 *
 * <ul>
 *   <li>Task prompts. The local embedding model was trained with them (its model card): queries as
 *       {@code task: search result | query: ...}, documents as {@code title: ... | text: ...}. Spring AI sends the bare
 *       text, so this decorator adds them, with lab 5's exact inputs: {@link #getEmbeddingContent} for what the vector
 *       store ingests, {@link #embed(String)} for the queries it searches with.</li>
 *   <li>Recorded vectors. An input that lab 5 recorded is answered from {@link RecordedVectors} without a model call;
 *       anything else goes to Ollama. Set {@code desk.embeddings.recorded=false} to embed everything live.</li>
 * </ul>
 */
public final class RetrievalPromptEmbeddingModel implements EmbeddingModel {

    static final String QUERY_PROMPT = "task: search result | query: ";
    static final String DOCUMENT_PROMPT = "title: %s | text: ";

    private final EmbeddingModel delegate;
    private final RecordedVectors recorded;
    private final AtomicInteger fromRecording = new AtomicInteger();
    private final AtomicInteger live = new AtomicInteger();

    public RetrievalPromptEmbeddingModel(EmbeddingModel delegate, RecordedVectors recorded) {
        this.delegate = delegate;
        this.recorded = recorded;
    }

    /** Inputs answered from the recording so far. */
    public int recordedCount() {
        return fromRecording.get();
    }

    /** Inputs embedded live so far. */
    public int liveCount() {
        return live.get();
    }

    @Override
    public EmbeddingResponse call(EmbeddingRequest request) {
        List<String> texts = request.getInstructions();
        float[][] out = new float[texts.size()][];
        List<String> missing = new ArrayList<>();
        List<Integer> where = new ArrayList<>();
        for (int i = 0; i < texts.size(); i++) {
            out[i] = recorded.find(texts.get(i));
            if (out[i] == null) {
                missing.add(texts.get(i));
                where.add(i);
            }
        }
        fromRecording.addAndGet(texts.size() - missing.size());
        if (!missing.isEmpty()) {
            live.addAndGet(missing.size());
            List<Embedding> fresh = delegate.call(new EmbeddingRequest(missing, request.getOptions())).getResults();
            for (int j = 0; j < fresh.size(); j++) {
                out[where.get(j)] = fresh.get(j).getOutput();
            }
        }
        List<Embedding> results = new ArrayList<>();
        for (int i = 0; i < out.length; i++) {
            results.add(new Embedding(out[i], i));
        }
        return new EmbeddingResponse(results);
    }

    /** What a chunk is embedded as, exactly as lab 5 embedded it: heading, document title, heading, text. */
    @Override
    public String getEmbeddingContent(Document document) {
        String heading = String.valueOf(document.getMetadata().get("heading"));
        String docTitle = String.valueOf(document.getMetadata().get("doc_title"));
        String text = document.getText() == null ? "" : document.getText();
        String body = text.substring(text.indexOf('\n') + 1);           // without the "[chunk id] heading" line
        return DOCUMENT_PROMPT.formatted(heading) + docTitle + " > " + heading + "\n" + body;
    }

    @Override
    public float[] embed(Document document) {
        return call(new EmbeddingRequest(List.of(getEmbeddingContent(document)), EmbeddingOptions.builder().build())).getResults().getFirst().getOutput();
    }

    /** PgVectorStore embeds the search text through this method: it is a query. */
    @Override
    public float[] embed(String query) {
        return call(new EmbeddingRequest(List.of(QUERY_PROMPT + query), EmbeddingOptions.builder().build())).getResults().getFirst().getOutput();
    }

    @Override
    public int dimensions() {
        return delegate.dimensions();
    }
}
