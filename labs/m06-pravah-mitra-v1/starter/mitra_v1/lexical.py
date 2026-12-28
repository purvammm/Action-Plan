"""The lexical leg: Okapi BM25 over the chunks a session may read (lessons 4.5 and 6.1).

The tokeniser keeps dashboard codes such as `e-17` and Devanagari words whole and lower-cases everything else.
Scores follow the Okapi formula with the defaults of the `rank-bm25` package that lessons 6.1 and 6.2 measured with
(k1 1.5, b 0.75, and a floor of 0.25 times the mean IDF for terms that appear in more than half of the chunks), so
this leg reproduces the lessons' scores on the same chunks without the dependency.

Which chunks are in the index is decided by the database: the retriever asks PostgreSQL, as the session's role and
with the date filter, which rows it may read, and builds one BM25 index per (role, date) from those rows only. A
staff-only bulletin therefore never contributes a score, or even a document frequency, to a customer's search.
"""
from __future__ import annotations

import math
import re
from collections import Counter

import numpy as np

TOKEN = re.compile(r"[a-z]+-\d+|[\w\u0900-\u0963]+")      # e-17 stays one token; Devanagari letters and signs


def tokenize(text: str) -> list[str]:
    """Lower-case word tokens; a code such as E-17 is one token, `e-17`."""
    return TOKEN.findall(text.lower())


class BM25:
    """Okapi BM25 over a fixed list of tokenised documents (one per chunk, in a fixed order)."""

    def __init__(self, docs: list[list[str]], k1: float = 1.5, b: float = 0.75, epsilon: float = 0.25):
        if not docs:
            raise ValueError("BM25 needs at least one document")
        self.k1, self.b, self.epsilon = k1, b, epsilon
        self.n = len(docs)                                     # number of documents
        self.tf = [Counter(d) for d in docs]                   # term frequencies per document
        self.doc_len = np.array([len(d) for d in docs], dtype=float)
        self.avgdl = float(self.doc_len.mean())
        self.df = Counter(t for counts in self.tf for t in counts)   # documents that contain each term
        self.idf = self.compute_idf()

    # ------------------------------------------------------------------------------------------- step 1

    def compute_idf(self) -> dict[str, float]:
        """Step 1a: {term: idf} for every term in self.df.

        idf = ln(n - df + 0.5) - ln(df + 0.5), with n the number of documents and df the term's document frequency.
        A term in more than half of the documents gets a negative idf; replace every negative idf with
        self.epsilon times the mean of all the idf values computed first (negative ones included in the mean)."""
        # Step 1a: raw = {t: math.log(self.n - df + 0.5) - math.log(df + 0.5) for t, df in self.df.items()}; the
        #   floor is self.epsilon * sum(raw.values()) / len(raw); return the dict with every negative value
        #   replaced by the floor.
        raise NotImplementedError("Step 1a: compute_idf() in lexical.py")

    def scores(self, query: list[str]) -> np.ndarray:
        """Step 1b: one BM25 score per document, in document order (a float array of length self.n).

        For every query token q (a repeated token counts each time), add to each document
        idf[q] * tf * (k1 + 1) / (tf + k1 * (1 - b + b * doc_len / avgdl)), where tf is q's count in that document.
        A token that is in no document adds nothing."""
        # Step 1b: start from np.zeros(self.n); precompute norm = k1 * (1 - b + b * self.doc_len / self.avgdl)
        #   once; for each query token that is in self.idf, build tf = np.array([counts.get(q, 0) for counts in
        #   self.tf]) and add self.idf[q] * tf * (k1 + 1) / (tf + norm).
        raise NotImplementedError("Step 1b: scores() in lexical.py")
