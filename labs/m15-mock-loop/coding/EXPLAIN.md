# The choices to say aloud in the citation-verifier round

Read this after your round. Each section is a decision the reference solution (`solution/citecheck.py`) makes, the
sentence that earns credit for it, and the reason behind it. In an interview the sentence matters as much as the
code: it shows the interviewer that the choice was deliberate.

## 1. The contract before the code

> "Before I write anything: are IDs compared exactly, what does a decline that cites return, and which roles may read
> staff chunks? Then two examples: a copied quote is shown, a changed number is withheld."

The order of the checks is part of the contract. The first failing check names the reason, so the reason codes in a
log mean the same thing every time, and lab 5's repair turn can tell the model exactly which quote failed and why.
Checking the cheap structural things first (shape, ID, retrieval, access, date) also means no text is compared for a
chunk the customer may not read.

## 2. One normaliser, applied to both sides

> "I normalise the quote and the chunk with the same function, so formatting can never decide a match."

- **NFKC first.** It turns no-break spaces into spaces, full-width digits into ASCII and "…" into "...", and it
  makes Devanagari with a nukta compare equal whether it was typed as one code point (U+095E, फ़) or as a letter plus
  the nukta sign, which is how the course's Hindi warranty stores it. NFKC does not do everything: it maps the
  non-breaking hyphen (U+2011) to U+2010, not to "-", and leaves curly quotes, en and em dashes and the minus sign
  alone. Those need the explicit fold. (Both facts were checked with Python 3.13's `unicodedata` in the build
  sandbox.)
- **Casefold, not lower.** `str.casefold()` is the Unicode case-insensitive comparison; `lower()` misses cases
  such as the German ß.
- **Drop only the formatting that carries no meaning.** Emphasis, table pipes, backticks and list markers go;
  digits, commas and full stops stay. A normaliser that strips all punctuation would let "₹8,99" match "₹899" and
  "E17" match "E-17". Lab 5's recorded quotes really do span list items with their "- **" markers, and all
  eight of its price-table quotes carry the table's pipes, so neither markers nor pipes may decide a match.

## 3. Check again what retrieval already filtered

> "Retrieval already filtered by role and date. I check both again, because this is the last step before a customer
> sees the text, and it costs microseconds."

The filters live in a different component, and they have failed before: in lab 5, removing the date condition left
recall@5 at 0.879 while 18 superseded warranty chunks reached customers, and the Phase 2 checkpoint's weekend
re-index stored the old warranty as current. A cache, a second route or a bug in the filter can each put a chunk in
front of the model that this request should never show. Checking `not_retrieved` separately from `unknown_chunk`
also tells you which failure you have: an ID that exists nowhere means the model invented it; an ID that exists but
was not given to the model means it came from somewhere else, such as an earlier turn or injected text.

## 4. Fail closed, and never raise

> "Anything unexpected is withheld. This runs in the streaming path, so a crash would be an outage, and a partial
> answer would be an unverified one."

A model can send `null`, a string, a citation with a number for an ID, or no `citations` key at all. Each of those
is a verdict or a withheld reply, never an exception. Least privilege works the same way: only the role `staff`
reads staff chunks, so a role nobody planned for (`adviser`, an empty string) reads public chunks only.

## 5. Exact IDs

> "IDs come from a schema enum, so I compare them exactly. Trimming or folding them would hide a model that invents
> near-miss IDs."

Lab 5's schema allows only the retrieved IDs, so a well-behaved model cannot get them wrong. A verifier that
"helpfully" repairs `Warranty-v2#summary` would turn a symptom worth logging into a silent pass.

## 6. What a verified citation proves

> "A verified citation proves provenance, not correctness: the quote is really in the chunk, but the answer may
> still say something the chunk does not."

Lab 5 found three examples among answers whose quotes all verified: RQ-015 quoted the rear brake-pad row and said
front pads were not listed, although the same chunk lists them; RQ-027 quoted "included at no extra charge for 3
years" and said the features cost nothing after three years; RQ-017 called a seat assembly a wear part. The next
step is cheap and deterministic: every amount, error code and date in the answer must appear in a verified quote,
otherwise the reply is withheld. Meaning still needs the calibrated judge of lessons 6.3 and 10.4.

## 7. The extension, and its limits

> "An ellipsis splits the quote into segments that must appear in order without overlapping; each segment must
> start and end on a word or number boundary."

- **E1, the ellipsis.** Models do shorten quotes with "...". Without the rule, honest quotes fail; with a careless
  version, a quote can splice text into a new meaning, so the segments must appear in order and must not overlap.
  "Covered ... submerged" from a sentence about what is *not* covered still passes: an ellipsis rule cannot judge
  meaning, which is one more reason for the key-fact check in section 6. Treat a run of three or more full stops as
  one ellipsis, so "charge.… switch it off" (a full stop, then "…") splits cleanly.
- **E2, boundaries.** Plain substring matching lets "₹29" verify inside "₹299" and "SRV-0" inside "SRV-01". The
  boundary test must treat a combining mark as part of its word: Hindi vowel signs are Unicode marks (category Mn
  or Mc), so `str.isalnum()` alone would call "कर" a whole word inside "करें". One limit remains: a comma counts as a
  boundary, so "000 km" still verifies inside "50,000 km". A check that reads amounts as numbers would close it.
- **What the reference does not do.** It has no limit on quote length or on citations per reply, and no key-fact
  check on the answer. Say so when asked what you would add next.

## 8. Cost and complexity

> "Normalising is linear in the text, and I do it once per chunk per reply. With five chunks of a few hundred words,
> this takes well under a millisecond, against seconds of generation."

On the build machine (a shared 8-core CPU, Python 3.13), the reference took about 0.14 ms for one reply with four
citations over four chunks of 189 words each, the size of the warranty's water-damage section: median of five runs
of 2,000 calls. A local model's answer took 56 seconds at the median in lab 5 on the same kind of machine. One
search costs at most the chunk's length times the quote's, which does not matter at these sizes; if quotes were ever
checked against whole documents, an index of the normalised text would. Because the schema puts the evidence before
the answer, the check can run before the first answer token streams (lab 13).

## 9. Tests that carry the answer

> "One test per reason code, one for the order of the checks, one that the input is unchanged, and one that nothing
> the model sends makes it raise."

Tests cannot prove that a verified quote supports the claim; say so. The reference's own tests are in
`solution/test_mine.py`, and the interviewer's in `tests/test_citecheck.py`: the 18 core tests cover the contract and
the 4 extension tests cover E1 and E2. A plain substring implementation of the contract passes all 18 core tests and
fails all 4 extension tests; one that uses `str.isalnum()` for E2 fails only the Hindi test.

## 10. The production twist

> "In production I would count verdicts by reason, alert when the withheld share rises after a prompt or model
> change, and log chunk IDs and reason codes, never quote text."

The reason codes are a monitor that needs no labels: a jump in `quote_not_found` after a model upgrade, or any
`not_readable` at all, is worth a page. Quote text and answers stay out of logs and traces, as in lab 13's exporter.
