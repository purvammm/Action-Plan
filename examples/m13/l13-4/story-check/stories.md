# Five STAR stories from the capstone (model answers)

## Story 1: The Diwali oversell (P2) [ownership]
Situation: In my capstone's inventory service, the Diwali sale scenario has two hundred customers trying to buy the last fifty packs of toned milk at the Baner store at the same moment, across several instances of the service.
Task: I owned the reservation code, and I had to guarantee that stock never goes below zero, whatever the timing.
Action: I started with a test, not a fix. It fires two hundred reservations on virtual threads and asserts the final stock and the number of successes. My first version read the stock in Java and wrote it back, and the test oversold, which proved the test could catch the bug. I replaced the read-modify-write with one conditional update, where units are at least the quantity, and I check the row count, so PostgreSQL decides under its row lock. I kept the old version in the suite as a negative control.
Result: Ten runs of 200 concurrent reservations gave 0 oversells and exactly 50 successes each time, and the version without the condition failed the same test.

## Story 2: The leaked order list (P2) [failure] [learning]
Situation: When I added order tracking to my capstone, the endpoint that returns an order required a valid login, and I thought it was secure.
Task: Before calling it done, I threat-modelled every endpoint against the OWASP API Security Top 10.
Action: I found my own mistake: I had checked authentication but not ownership, so any logged-in customer could read Ananya's order, with her phone number and her Baner address, by changing the order number in the URL. I wrote a failing test in which Rohan's token asks for Ananya's order. Then I moved the owner check into the query itself, so a stranger gets 404, and I repeated that test for every endpoint that takes an ID.
Result: 15 security tests now cover expired tokens, wrong audiences and object-level checks, and the build fails if a new endpoint forgets the owner check.
Afterwards: I ask "who may read this?" for every endpoint before I write it.

## Story 3: The cache stampede (P1) [technical depth]
Situation: In my catalogue service the hottest product, toned milk, is read thousands of times a second at the evening peak and cached in Valkey for ten minutes.
Task: I wanted to know what happens at the moment that key expires, or right after a cache flush.
Action: I measured it with one hundred concurrent requests on a cold cache. With plain cache annotations, all one hundred went to PostgreSQL, and the sync flag did not help with Redis's default cache writer, which surprised me. I added a per-key lock with SET NX PX, so one request loads and the others wait for its result, kept a short Caffeine cache in each pod for the hot key, and added random jitter to the expiry time.
Result: Database loads for the 100 requests fell from 100 to 1, and 200 keys cached together now expire over 97 different seconds instead of 1.

## Story 4: The double charge (P3) [ownership]
Situation: While I load-tested the payment flow with PaySetu's sandbox slowed down, Ananya's test order of ₹60 was charged ₹120.
Task: I had to find how one tap became two charges, and make a repeat impossible rather than unlikely.
Action: The trace showed retries at three layers: the gateway, the order service and the payment service each retried twice, so one request became 27 calls to a provider that was already struggling. I removed the retries from the gateway and the order service, kept one retry layer with back-off and jitter, and made the collect call idempotent: a key created once per order, claimed in PostgreSQL before the work starts, and passed to PaySetu. Events now go out through an outbox, and consumers ignore duplicates by event ID.
Result: One request now makes at most 3 calls, and the chaos script with a relay crash, a duplicate delivery and a payment timeout left 0 double charges over 1,000 orders.
Afterwards: In every review I ask which layer owns a retry, what its budget is, and which idempotency key protects it.

## Story 5: p99 doubled after a release (P4) [q33]
Situation: In my capstone, release 42 of the order service went out, and at 230 checkouts a second the checkout p99 rose from 85 to 163 milliseconds, while nothing failed.
Task: I was the on-call engineer for my own system: restore the latency first, then find the cause and stop it coming back.
Action: I rolled back, then put both releases under the same load. The pool metrics showed that the time a request held a connection had gone from under a millisecond to 42 milliseconds, and the wait for a connection to 35. A thread dump taken while PaySetu was slow showed ten threads holding connections inside the PaySetu client, below the transaction interceptor, and twenty more waiting for one. The diff explained it: a new transactional annotation wrapped the whole checkout, network call included.
Result: Moving the call out of the transaction brought p99 back to 85 milliseconds, as Little's law predicted: 230 a second times 42 milliseconds is 9.7 of 10 connections busy.
Afterwards: I added an alert on connection wait time, a review rule against remote calls inside transactions, and a load test in CI that fails the build if checkout p99 doubles.
