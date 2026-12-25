# Recorded embeddings

`embeddings.npz` holds the 679 unique vectors Lab 4 needs: the 440 documents (400 FAQ entries and 40 error codes)
and the 240 queries (one code-lookup template, "What does E-11 mean?", is also RAG question RQ-006, so 239 query
texts). They were recorded in the course build sandbox on 25 December 2026 from a real run of the local embedding
model. `embeddings.json` is the label; the essentials:

| Field | Value |
|---|---|
| Model | `embeddinggemma:300m` through Ollama 0.40.25 (`/api/embed`, `truncate: false`) |
| Model digest | `85462619ee721b466c5927d109d4cb765861907d5417b9109caebc4e614679f1` |
| Dimensions | 768, unit length |
| Prompts | `title: none \| text: ` before documents, `task: search result \| query: ` before queries (the model card's retrieval prompts) |
| Storage | `keys` (SHA-256 of model, digest, dimensions, prompt and text) and `vectors` as float16, about 1 MB |
| Machine | Intel Xeon Platinum 8488C, 8 logical CPUs, Linux, CPU only |

**How `search_bench.py` uses it.** The file is a pre-filled cache. Every vector is looked up by a key that covers
everything that changes it (lesson 4.2), including the model digest your Ollama reports. If your digest matches, the
recorded vectors are reused and nothing is embedded; if it differs (a re-published model, another quantisation),
every text is embedded again with your model and stored in `.cache/embeddings.npz`. Without Ollama running, the
script falls back to these vectors and says so. `--reembed` ignores this file and `.cache/` and embeds everything.

**Why float16 is safe here.** The float32 vectors from the same run, compared with this file after casting back and
re-normalising: no query's exact top-10 set changes (0 of 240) and no cosine moves by more than 4.8 × 10⁻⁵. All three
engines read the same vectors, so recall against exact search is unaffected.

**Re-recording** (maintainers, after a change to the corpus, the queries or the model):

```console
$ uv run python solution/search_bench.py --reembed --record-fixture
```

It needs Ollama with the model pulled, PostgreSQL and Qdrant. In the build sandbox, shared with other jobs at a load
average of 10 to 13 on 8 CPUs, embedding the 679 texts took 312 s (2.2 texts per second); lesson 4.2 measured 12 to
14 texts per second on the same 8 cores with less competition, which makes it about a minute. Then update the run
numbers in `../expected-output.txt`.
