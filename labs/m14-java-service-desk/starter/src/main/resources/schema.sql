-- The table PgVectorStore reads and writes, as a migration (Flyway or Liquibase in a real service) instead of
-- spring.ai.vectorstore.pgvector.initialize-schema, which would also need the uuid-ossp extension.
-- gen_random_uuid() is built into PostgreSQL 13 and later; the desk sets its own stable ids anyway.
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE IF NOT EXISTS vector_store (
    id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    content   text,
    metadata  json,
    embedding vector(768)
);
CREATE INDEX IF NOT EXISTS vector_store_embedding_hnsw ON vector_store USING hnsw (embedding vector_cosine_ops);
