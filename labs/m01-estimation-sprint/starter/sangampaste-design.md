# SangamPaste: your 35-minute design round

> "SangamOne's developers keep pasting code and logs into chat, so the platform team wants **SangamPaste** on `p.sangam.example`: paste text or code, get a short link and share it. Anyone with the link can read the paste. A paste can expire after 10 minutes, a day, a week or never, and can be marked *burn after reading*. Plan for **1 million new pastes a day**, each read about **10 times**, about **10 KB** each. Design it."

<!--
How to use this file. Text inside comment markers like these does not count as an answer.

- Start the 35-minute timer on the design canvas (the lab page, under "Check yourself"). Draw the boxes and
  arrows there, and write your answers here, under each heading, as you go. The minutes are a guide.
- Keep every heading exactly as it is. Write sentences, lists or tables under it.
- verify.sh checks that all ten headings are still here and that each has an answer of at least 8 words.
- After the commit on the canvas, compare your answers with the model answer. Add anything you missed on a
  new line that starts with "Missed:", so this file stays an honest record of what you knew in time.
-->

## 1. Requirements and targets

<!-- 4 minutes. Scope and explicit non-goals; who uses it and how (journeys); numeric targets: read and create availability, read p99, durability, the size limit and the expiry options. -->

## 2. Estimates

<!-- 4 minutes. Peak create and read QPS, storage after five years, egress, cache memory and servers. Say which number drives the design and why. -->

## 3. API

<!-- 3 minutes. Create with an Idempotency-Key, read as a page and as raw text, delete, and a cursor-paged list of my pastes, with status codes. -->

## 4. Data model

<!-- 4 minutes. The metadata table keyed by the paste code, its indexes and the access pattern behind each one, and where the paste text itself is kept. -->

## 5. High-level design and one traced read

<!-- 6 minutes. The boxes you drew on the canvas, in words, and one read traced from the browser to the paste text and back, with a latency for each hop. -->

## 6. Deep dive: where the paste text lives

<!-- 4 minutes. Database rows or object storage for the text: decide with the five-year numbers and the monthly cost, and say what the choice costs you. -->

## 7. Deep dive: codes, expiry and burn after reading

<!-- 4 minutes. Codes that cannot be guessed, expiry without scanning the whole table, and a burn-after-reading paste that is shown exactly once even when two people open it together. -->

## 8. Failures

<!-- 2 minutes. What users see when the cache, the database primary or object storage fails, and how the design degrades. -->

## 9. Security and abuse

<!-- 2 minutes. Size and rate limits, text served so that it can never run as a page, leaked secrets, takedowns, and personal data under India's DPDP Act. -->

## 10. Wrap-up

<!-- 2 minutes. A one-minute spoken summary: the design, the number that drove it, the main trade-off and what you would build next. -->
