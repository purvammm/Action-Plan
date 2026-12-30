package com.example.pravah.desk.rag;

import com.example.pravah.desk.DeskSettings;
import java.util.List;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Extract, transform, load: the corpus into pgvector. The table comes from schema.sql (the desk's migration), not
 * from {@code initialize-schema}, so the application never needs CREATE EXTENSION rights. Chunk ids are stable, so
 * ingesting again replaces rows instead of duplicating them.
 */
@Component
public class CorpusIngestor {

    private final DeskSettings settings;
    private final VectorStore store;
    private final JdbcTemplate jdbc;

    public CorpusIngestor(DeskSettings settings, VectorStore store, JdbcTemplate jdbc) {
        this.settings = settings;
        this.store = store;
        this.jdbc = jdbc;
    }

    /** Rows in the vector table. */
    public long rows() {
        Long n = jdbc.queryForObject("SELECT count(*) FROM vector_store", Long.class);
        return n == null ? 0 : n;
    }

    /** Ingests the corpus unless the table already holds it; returns the number of chunks in the corpus. */
    public int ingestIfEmpty() {
        List<Document> chunks = new CorpusReader(settings.dataPath().resolve("docs")).get();
        if (rows() != chunks.size()) {
            long t0 = System.nanoTime();
            store.add(chunks);       // PgVectorStore embeds in token-sized batches and upserts by id
            log.info("corpus: {} chunks embedded into pgvector in {} s", chunks.size(),
                    Math.round((System.nanoTime() - t0) / 1e8) / 10.0);
        }
        return chunks.size();
    }

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(CorpusIngestor.class);
}
