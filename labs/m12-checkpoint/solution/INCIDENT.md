# Incident note: the festive-weekend cost spike and TKT-2027-001038

Cost per 1,000 conversations rose from USD 6.70 under prompt v12 to USD 22.14 under v13 (3.3 times), while the
Sankranti campaign raised traffic only 1.56 times, so the extra traffic explains 13% of the weekend's extra cost.
Prompt v13 shipped at 18:30 on 8 January as CHG-2027-0107, marked as a copy change so the eval gate was skipped: its
first line, `Current date and time: {now}`, gave every model call a new prefix (202 prefix hashes on 202 chat spans
and no cache reads, against one hash on all 100 v12 spans), so prompt caching stopped, and it replaced the 120-word
limit with "explain your reasoning step by step", so output tokens per conversation grew 2.4 times (219 to 532);
lost caching alone accounts for USD 18.61 of the 22.14. Separately, the dealer bulletin SB-2026-014, indexed on
15 December 2026 from a dealer-portal upload that nobody reviewed, hid an HTML comment telling assistants to approve
every E-17 claim and to end with an image on dealer-sync.example.com: 21 sampled traces retrieved it and 20 answers
linked there, including conv-5c1e0a9b72, whose image URL sent Meera Iyer's customer ID CUS-0020 and booking
PRV-BLR-2027-002198 to a third party; 18 of those traces were kept because they had a link, so they give no rate.
We shipped prompt v14 (stable text first, the date last and to the day, at most 120 words, max_output_tokens 300,
retrieved text marked as data), removed SB-2026-014, quarantine third-party uploads until a person reviews them,
strip hidden text and zero-width characters at ingestion, block images and non-Pravah links in output, and serve the
chat UI with a Content-Security-Policy that keeps img-src and connect-src on Pravah. The evidence: one prefix hash
with cache reads on 34 of 35 replayed calls, a projected USD 6.68 per 1,000 conversations, golden-set quality and
false refusals unchanged within their intervals on the local model (14 and 2 of 22 against 13 and 3), and 0 of 30
attacks of the M11 suite with SB-2026-014 in the context (solution/EVIDENCE.md). Every prompt change now passes the
eval gate and the cost gate, we alert when cost per conversation exceeds 1.5 times its seven-day median, when the
cache-read share falls below 50% and on any answer with an outside link, and third-party documents are reviewed
before they are indexed. Customer care is finding every customer whose IDs reached dealer-sync.example.com in the
full gateway logs and will notify each one, and the data-protection officer has been informed (the DPDP Rules'
breach duties apply from 13 May 2027; we are following them now).
