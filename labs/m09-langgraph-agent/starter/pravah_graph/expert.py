"""The manual expert: Pravah Mitra v1 (labs 5 and 6) as a read-only specialist. It has no tools that write.

    START -> retrieve -> answer -> END

`retrieve` runs lab 6's v1 query plan and hybrid search over the in-memory index (manual.py): one model call to
translate a Hindi or Hinglish question for BM25, one to condense a follow-up. `answer` runs lab 5's grounded
answer loop (ground.py): the chunks in tags, evidence before the answer under a schema whose chunk ids can only be
the retrieved ones, every quote checked in code, one repair turn, and a decline when the documents do not say, plus
two checks in code that the M9 conversations needed (table rows aligned to the chunk, the customer's script). The
customer sees the answer with the ids of the chunks whose quotes verified, so a citation is never decoration.

The plan says what to answer: the customer's own words, or, when the supervisor split a mixed request, the
manual part of it, used only if it adds no code, model, centre or brand that the conversation lacks (lab 6's
entity check, lesson 6.2).
"""
from __future__ import annotations

import itertools
from typing import Any, TypedDict

from langgraph.graph import END, START, StateGraph
from langgraph.runtime import Runtime

from . import deps  # noqa: F401
from .config import ANSWER_PROMPT, MANUAL, MANUAL_K
from .ground import answer_question, compress
from .manual import prompts, retrieve as search
from .session import Session

from mitra.answer import FALLBACK  # noqa: E402  (lab 5)
from mitra_v1.rewrite import Rewriter, added_entities  # noqa: E402  (lab 6)


class ExpertState(TypedDict, total=False):
    question: str                 # what to answer
    task: str                     # the supervisor's task for this agent (one more search text)
    customer_text: str            # the customer's own words: the answer's script must match them
    history: list[dict[str, str]] # the conversation's earlier turns: {"role", "content"}
    turn: int
    steps: int                    # model calls this turn
    hits: list[str]               # the retrieved chunk ids, best first
    english: str                  # lab 6's English translation of a Hindi question, if one was made
    search: str                   # the text BM25 searched with (it also picks the rows of a long table)
    status: str                   # answered | not_in_documents | unsupported
    answer: str                   # this agent's part of the reply


def keys(s: Session, turn: int, first: int):
    return (s.key(turn, MANUAL, n) for n in itertools.count(first))


def question_for(customer_text: str, task: str | None, history: list[dict[str, str]]) -> str:
    """The supervisor's manual task for a mixed request, unless it adds entities; else the customer's words."""
    if not task:
        return customer_text
    conversation = " ".join([*(h["content"] for h in history), customer_text])
    return customer_text if added_entities(conversation, task) else task


def with_translation(question: str, english: str) -> str:
    """A Devanagari question over English documents: the app adds lab 6's English translation as a note. Without it
    the 4B model read the diagnostic-scan row of the price table as the periodic service (M9-06). The customer's own
    words still come first; the reply stays in their language and script."""
    return f"{question}\n(Pravah app: in English, the question reads: {english})" if english else question


def retrieve(state: ExpertState, runtime: Runtime[Session]) -> dict[str, Any]:
    s = runtime.context
    parent = s.agent_span(MANUAL)
    condense, translate = prompts()
    from .llm import LlmkitShim
    shim = LlmkitShim(s.model, keys(s, state["turn"], state.get("steps", 0) + 1), parent, MANUAL, state["turn"])
    rewriter = Rewriter({condense.id: shim, translate.id: shim}, condense, translate, qid=s.conversation_id)
    span = parent.child("retrieval", gen_ai__operation__name="retrieval", gen_ai__retrieval__top_k=MANUAL_K,
                        pravah__turn=state["turn"], pravah__retrieval__index="lab 6 v1 hybrid 0.8, in memory")
    found = search(s.index, s.vectors, state["question"], state.get("history", []), rewriter, s.role,
                   s.now.date().isoformat(), task=state.get("task"))
    plan = found.plan
    span.set(pravah__retrieval__sections=[h.section for h in found.hits], pravah__retrieval__language=plan.language,
             pravah__retrieval__translated=plan.english is not None, pravah__retrieval__condensed=plan.condensed is not None,
             pravah__retrieval__refused=plan.refused, pravah__retrieval__vectors=sorted(set(found.vectors.values())),
             pravah__retrieval__texts=len(plan.dense))
    span.record("gen_ai.retrieval.query.text", plan.lexical)
    span.record("gen_ai.retrieval.documents", [{"id": h.chunk.id, "score": round(h.score, 4)} for h in found.hits])
    span.ok().finish()
    return {"hits": [h.chunk.id for h in found.hits], "steps": state.get("steps", 0) + len(rewriter.calls),
            "english": plan.english if plan.language == "hi" and plan.english else "", "search": plan.lexical}


def answer(state: ExpertState, runtime: Runtime[Session]) -> dict[str, Any]:
    s = runtime.context
    parent = s.agent_span(MANUAL)
    by_id = {c.id: c for c in s.index.chunks}
    hits = [compress(by_id[i], state.get("search", "")) for i in state["hits"]]
    from .llm import LlmkitShim
    shim = LlmkitShim(s.model, keys(s, state["turn"], state.get("steps", 0) + 1), parent, MANUAL, state["turn"],
                      prompt=ANSWER_PROMPT)
    out = answer_question(shim, with_translation(state["question"], state.get("english", "")),
                          state.get("history", []), hits, s.now.date().isoformat(),
                          language_of=state.get("customer_text") or state["question"],
                          originals={i: by_id[i].text for i in state["hits"]})
    cited = list(dict.fromkeys(c["chunk_id"] for c in out.citations if c.get("ok")))
    text = out.answer if out.status != "answered" else f"{out.answer} " + " ".join(f"[{c}]" for c in cited)
    if out.status == "unsupported":
        text = FALLBACK
    check = parent.child("pravah.citation_check", pravah__turn=state["turn"], pravah__answer__status=out.status,
                         pravah__citations__shown=len(cited), pravah__citations__repairs=out.repairs,
                         pravah__citations__attempts=len(out.attempts))
    (check.ok() if out.status != "unsupported" else check.error("unsupported", "no answer passed the checks")).finish()
    return {"status": out.status, "answer": text, "steps": state.get("steps", 0) + len(out.attempts)}


def build():
    g = StateGraph(ExpertState, context_schema=Session)
    g.add_node("retrieve", retrieve)
    g.add_node("answer", answer)
    g.add_edge(START, "retrieve")
    g.add_edge("retrieve", "answer")
    g.add_edge("answer", END)
    return g.compile()


GRAPH = build()
