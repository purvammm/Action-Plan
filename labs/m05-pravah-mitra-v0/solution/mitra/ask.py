"""Ask Pravah Mitra v0 one question, live: retrieval from pgvector, then an answer from the model in LIVE_MODEL.

  python -m mitra.ask "My Swift Pro shows E-17 after rain. What should I do?"
  python -m mitra.ask --role staff "Which bulletin covers intermittent E-22 on a Swift Pro, and what is the repair?"
  python -m mitra.ask --show-prompt "How much is a floor mat for the Swift Pro?"
  python -m mitra.ask --prompt-only "Kitne din mein warranty claim karna hota hai?"     retrieval and prompt, no model

On a laptop CPU an answer takes about half a minute to two minutes, almost all of it reading the prompt. A new
question needs Ollama for its embedding, even with --prompt-only.
"""
from __future__ import annotations

import argparse
import sys
import time

from llmkit import LLMError

from . import answer as A
from . import config as C
from . import corpus, embed, store
from .recording import live_client, route_for


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("question")
    ap.add_argument("--role", choices=sorted(store.ROLES), default="customer", help="the session's role (default customer)")
    ap.add_argument("--model", default=C.LIVE_MODEL, help=f"llmkit route (default {C.LIVE_MODEL})")
    ap.add_argument("--show-prompt", action="store_true", help="print the user turn sent to the model")
    ap.add_argument("--prompt-only", action="store_true", help="print the retrieval and the user turn; no model call")
    a = ap.parse_args()

    chunks = corpus.build_chunks(corpus.load_documents())
    emb = embed.Embedder()
    # One call for the chunks and the question, so that both come from the same build of the embedding model.
    vectors, info = embed.embed_texts([emb.document(c.title, c.embed_text) for c in chunks] + [emb.query(a.question)])
    if info.get("note"):
        print(f"note: {info['note']}")
    by_id = {c.id: c for c in chunks}
    conn = store.connect()
    store.setup(conn, chunks, vectors[:-1])
    found = store.search(conn, vectors[-1], store.Session(a.role), C.K)
    conn.close()
    hits = [by_id[i] for i, _ in found]
    print(f"{a.role}, {C.TODAY}: retrieved " + ", ".join(f"{i} ({1 - d:.2f})" for i, d in found))
    if a.show_prompt or a.prompt_only:
        print("\n" + A.user_turn(a.question, hits, C.TODAY) + "\n")
    if a.prompt_only:
        return
    client = live_client(a.model)
    start = time.perf_counter()
    try:
        out = A.answer_question(client, a.question, [], hits, C.TODAY,
                                strict=route_for(a.model).partition(":")[0] != "ollama")
    except LLMError as e:
        raise SystemExit(f"{a.model}: {e}. For the local model, start Ollama and run `ollama pull {C.CHAT_MODEL}`.") \
            from None
    tokens = sum(x.tokens_in for x in out.attempts), sum(x.tokens_out for x in out.attempts)
    print(f"{out.status} after {len(out.attempts)} call(s), {time.perf_counter() - start:.0f} s, "
          f"{tokens[0]:,} input and {tokens[1]:,} output tokens")
    print(out.answer)
    for c in out.citations:
        print(f"  [{c['chunk_id']}] \"{' '.join(c['quote'].split())}\"")
    for x in out.attempts:
        if x.problem:
            print(f"  (call {out.attempts.index(x) + 1} was sent back: {' '.join(x.problem.split())[:160]})")


if __name__ == "__main__":
    main()
