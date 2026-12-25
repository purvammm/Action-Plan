// Lesson 11.6 · Sagas and compensations
export default {
  id: 'l11-6',
  num: '11.6',
  title: 'Sagas and compensations',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l11-5', 'l5-4'],
  widget: 'outbox-saga',
  simple:
    'Placing an order touches three services: inventory reserves the stock, payment collects the money and order confirms it. No single transaction can cover all three, so a saga runs them as a chain of small local steps, and when a later step fails it runs *compensations* that undo the earlier ones, such as releasing the stock or refunding the payment. A saga is not all-or-nothing at every moment, but it always finishes in a state that makes sense.',
  analogy: {
    text:
      'Think of the eldest cousin organising a family function in Pune. She books the hall, then the caterer, then the band, ticking each booking in her notebook. When the caterer says no, nobody can make the hall booking "never have happened", so she works back up her notebook and cancels what she booked, the newest first, accepting the cancellation receipts. If a vendor never calls back, she does not wait for ever: by Friday evening she phones them to ask, and cancels if the answer is still "not sure".',
    limit:
      'The cousin hears each answer once; in a saga a reply can be lost or arrive twice and late, so every step and every compensation must be safe to repeat.',
  },
  how: `#### Why not two-phase commit

*Two-phase commit* (2PC) makes several databases commit together. A coordinator asks every participant to *prepare*: do the work, keep its locks and promise to commit. When all have voted yes, it tells them to commit. PostgreSQL implements the participant side with \`PREPARE TRANSACTION\` and \`COMMIT PREPARED\`, and Java with XA through JTA. It fails microservices in three ways:

- **It blocks.** Between the vote and the decision, a participant holds its row locks, and if the coordinator dies the transaction stays *in doubt*. In the recorded run, the prepared transaction outlived its session, still held a \`RowExclusiveLock\` with no process behind it, and the next order for \`RR-SKU-0042\` at Baner timed out after 2 s. Only an operator's \`COMMIT PREPARED\` released it.
- **It couples availability.** Every participant must be up for any order to commit, so three services at 99.9 % each give about 99.7 %.
- **The important participants cannot join.** Kafka does not take part in XA, and PaySetu's HTTP API cannot "prepare" a UPI debit.

PostgreSQL ships with \`max_prepared_transactions = 0\`, so 2PC is off until someone turns it on, as the second recording shows. Microservices accept that the services agree *eventually*, within a bounded time, and make that safe with a saga.

#### What a saga is

A *saga* is a sequence of local transactions T1 … Tn, each committed in one service's database. Each step that can be undone has a *compensating transaction* C1 … Cn−1. When step k fails, the saga runs Ck−1 … C1 in reverse order. A compensation is a new business action, not a rollback: a refund is a second money movement that appears on Ananya's bank statement.

Steps fall into three kinds. *Compensatable* steps come first (reserve stock). The *pivot* is the step after which the saga only moves forward (PaySetu captured the money). *Retriable* steps follow it and must eventually succeed (confirm the order, send the SMS). A step that cannot be undone, like an SMS saying "confirmed", must come after the pivot.

Sagas give up isolation: other requests see intermediate states, such as stock reserved for an order that will be cancelled. The usual countermeasures are a *semantic lock* (a \`PENDING\` status that other operations respect), commutative updates (\`units = units - 2\` instead of overwriting a value), and re-reading data before acting on it.

#### Choreography or orchestration

| | Choreography | Orchestration |
|---|---|---|
| Flow lives in | each service's subscriptions | one orchestrator, here \`PlaceOrderSaga\` in order-service |
| Coupling | services know each other's events | participants know only commands and replies |
| "Where is order 124?" | ask three services and correlate | one row in the \`saga\` table |
| Timeouts and compensation order | spread over services, easy to miss | in one state machine |
| Adding a step | new subscriptions, risk of event cycles | change one class |
| Fits | 2 or 3 reactions to one event (SMS, loyalty) | multi-step flows with deadlines, such as place-order |

Rasoi Rush choreographs the reactions to \`OrderPlaced\` (lesson 11.2) and orchestrates place-order, which the lab *The place-order saga* builds.

#### The orchestrator as a state machine

{{diagram:l11-6-states}}

The orchestrator keeps one \`saga\` row per order in order-service's database: the state, a \`deadline\` and \`updated_at\`. Every transition is a conditional update, \`update saga set state = ? where order_id = ? and state = ?\`, and the row count says whether this message moved the saga. A duplicate or stale message moves nothing: PaySetu's redelivered webhook was logged as "ignored, saga is already COMPLETED". It is optimistic locking (lesson 6.6) applied to a workflow, and it also stops two orchestrator instances from acting on one saga.

In production, commands and replies travel through the outbox (lesson 11.5), so a crash between saving a state and sending a command loses nothing, and participants deduplicate by order ID. The recorded \`reserve\` inserts the reservation with \`on conflict do nothing\` before it touches the stock. Simplified: the recorded run calls in-process stand-ins that keep their own tables; production participants are separate services.

#### Timeouts and stuck sagas

A saga waiting for a reply that never comes is *stuck*, and a stuck place-order saga holds stock that other customers cannot buy. UPI is the classic case: PaySetu may answer a collect request minutes later, or never.

{{diagram:l11-6-timeout}}

So every waiting state gets a deadline. A *sweeper* runs every minute, finds sagas past their deadline through the partial index \`saga_stuck\`, asks the participant for the truth (PaySetu's status API), and then completes or compensates. Late replies still need handling. Meera's saga was cancelled at 19:11, PaySetu captured at 19:14, and the conditional update from \`CANCELLED\` to \`REFUNDED\` triggered a refund. Compensations themselves must be retried until they succeed, with the order ID as PaySetu's idempotency key, and a human is paged when one keeps failing.

#### When a workflow engine pays off

A hand-written orchestrator is a table, a state machine and a sweeper: a good fit for one or two sagas. *Temporal* runs workflows as ordinary code whose progress the Temporal server records, with durable timers, retries and signals for callbacks. *Camunda* runs BPMN process models with compensation events that analysts can read. An engine pays off when you have many long-running flows, timers measured in days, human approval steps, or running workflows that must survive a new code version. It is also one more critical cluster, with its own database, to operate.`,
  diagrams: [
    {
      id: 'l11-6-states',
      type: 'raw',
      title: 'The place-order saga as a state machine',
      desc:
        'Seven saga states. STARTED moves to STOCK_RESERVED when inventory reserves the stock. From STOCK_RESERVED, a capture by PaySetu moves the saga to COMPLETED; no answer moves it to PAYMENT_PENDING; a decline moves it to COMPENSATING. From PAYMENT_PENDING, a capture callback moves it to COMPLETED, and a passed deadline moves it to COMPENSATING. COMPENSATING releases the stock and moves to CANCELLED. If PaySetu captures after the saga was cancelled, CANCELLED moves to REFUNDED and the money is refunded. Red arrows mark the compensation path; grey arrows are forward steps.',
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
<path class="dg-edge dg-call" d="M115,49 L213,49" fill="none" marker-end="url(#ah-l11-6-states)"/>
<g class="dg-elabel"><rect x="131.6" y="24" width="64.8" height="19" rx="5"/><text class="dg-small" x="164" y="34" text-anchor="middle" dominant-baseline="middle">reserved</text></g>
<path class="dg-edge dg-call" d="M365,49 L503,49" fill="none" marker-end="url(#ah-l11-6-states)"/>
<g class="dg-elabel"><rect x="401.6" y="24" width="64.8" height="19" rx="5"/><text class="dg-small" x="434" y="34" text-anchor="middle" dominant-baseline="middle">captured</text></g>
<path class="dg-edge dg-call" d="M345,74 L470,132" fill="none" marker-end="url(#ah-l11-6-states)"/>
<g class="dg-elabel"><rect x="438.3" y="82" width="71.4" height="19" rx="5"/><text class="dg-small" x="474" y="92" text-anchor="middle" dominant-baseline="middle">no answer</text></g>
<path class="dg-edge dg-call" d="M560,134 L560,76" fill="none" marker-end="url(#ah-l11-6-states)"/>
<g class="dg-elabel"><rect x="567.6" y="94" width="64.8" height="19" rx="5"/><text class="dg-small" x="600" y="104" text-anchor="middle" dominant-baseline="middle">callback</text></g>
<path class="dg-edge dg-bad" d="M290,74 L290,132" fill="none" marker-end="url(#ah-l11-6-states)"/>
<g class="dg-elabel"><rect x="213.6" y="93" width="64.8" height="19" rx="5"/><text class="dg-small" x="246" y="103" text-anchor="middle" dominant-baseline="middle">declined</text></g>
<path class="dg-edge dg-bad" d="M435,165 L367,165" fill="none" marker-end="url(#ah-l11-6-states)"/>
<g class="dg-elabel"><rect x="368.6" y="139" width="64.8" height="19" rx="5"/><text class="dg-small" x="401" y="149" text-anchor="middle" dominant-baseline="middle">deadline</text></g>
<path class="dg-edge dg-bad" d="M290,184 L290,238" fill="none" marker-end="url(#ah-l11-6-states)"/>
<g class="dg-elabel"><rect x="213.6" y="201" width="64.8" height="19" rx="5"/><text class="dg-small" x="246" y="211" text-anchor="middle" dominant-baseline="middle">released</text></g>
<path class="dg-edge dg-bad" d="M215,265 L117,265" fill="none" marker-end="url(#ah-l11-6-states)"/>
<g class="dg-elabel"><rect x="120.4" y="240" width="91.2" height="19" rx="5"/><text class="dg-small" x="166" y="250" text-anchor="middle" dominant-baseline="middle">late capture</text></g>
<g class="dg-node dg-state"><rect class="dg-shape" x="10" y="24" width="105" height="50" rx="25"/><text class="dg-text dg-strong" x="62.5" y="41.0" text-anchor="middle" dominant-baseline="middle">STARTED</text><text class="dg-sub" x="62.5" y="57.0" text-anchor="middle" dominant-baseline="middle">order PENDING</text></g>
<g class="dg-node dg-state"><rect class="dg-shape" x="215" y="24" width="150" height="50" rx="25"/><text class="dg-text dg-strong" x="290" y="41.0" text-anchor="middle" dominant-baseline="middle">STOCK_RESERVED</text><text class="dg-sub" x="290" y="57.0" text-anchor="middle" dominant-baseline="middle">stock held</text></g>
<g class="dg-node dg-state"><rect class="dg-shape" x="505" y="24" width="125" height="50" rx="25"/><text class="dg-text dg-strong" x="567.5" y="41.0" text-anchor="middle" dominant-baseline="middle">COMPLETED</text><text class="dg-sub" x="567.5" y="57.0" text-anchor="middle" dominant-baseline="middle">order CONFIRMED</text></g>
<g class="dg-node dg-state"><rect class="dg-shape" x="435" y="134" width="170" height="50" rx="25"/><text class="dg-text dg-strong" x="520" y="151.0" text-anchor="middle" dominant-baseline="middle">PAYMENT_PENDING</text><text class="dg-sub" x="520" y="167.0" text-anchor="middle" dominant-baseline="middle">deadline 10 min</text></g>
<g class="dg-node dg-danger"><rect class="dg-shape" x="215" y="134" width="150" height="50" rx="14"/><text class="dg-text dg-strong" x="290" y="151.0" text-anchor="middle" dominant-baseline="middle">COMPENSATING</text><text class="dg-sub" x="290" y="167.0" text-anchor="middle" dominant-baseline="middle">release stock</text></g>
<g class="dg-node dg-state"><rect class="dg-shape" x="215" y="240" width="150" height="50" rx="25"/><text class="dg-text dg-strong" x="290" y="257.0" text-anchor="middle" dominant-baseline="middle">CANCELLED</text><text class="dg-sub" x="290" y="273.0" text-anchor="middle" dominant-baseline="middle">order CANCELLED</text></g>
<g class="dg-node dg-state"><rect class="dg-shape" x="10" y="240" width="105" height="50" rx="25"/><text class="dg-text dg-strong" x="62.5" y="257.0" text-anchor="middle" dominant-baseline="middle">REFUNDED</text><text class="dg-sub" x="62.5" y="273.0" text-anchor="middle" dominant-baseline="middle">money returned</text></g>
<text class="dg-small dg-muted" x="510" y="256" text-anchor="middle">grey arrows: forward steps</text>
<text class="dg-small dg-muted" x="510" y="276" text-anchor="middle">red arrows: compensation path</text>
</svg>`,
    },
    {
      id: 'l11-6-timeout',
      type: 'sequence',
      title: 'Meera\'s order: no answer, a sweeper and a late capture',
      desc:
        'order-service asks inventory-service to reserve 1 unit of RR-SKU-0042 at HYD-GACHI and gets a confirmation. It asks payment-service to charge 30 rupees, and payment-service sends a UPI collect request to PaySetu, which does not answer. order-service records PAYMENT_PENDING with a deadline 10 minutes ahead. At 19:11 the sweeper finds the saga past its deadline, asks payment-service for the status, hears PENDING, sends the release command to inventory-service and records CANCELLED. At 19:14 PaySetu captures the payment and sends its signed webhook to payment-service, which tells order-service. The saga moves from CANCELLED to REFUNDED and order-service sends a refund command; stock and money end consistent.',
      actors: [
        { id: 'o', label: 'order-service', kind: 'service' },
        { id: 'i', label: 'inventory-service', kind: 'service' },
        { id: 'p', label: 'payment-service', kind: 'service' },
        { id: 'ps', label: 'PaySetu', kind: 'external' },
      ],
      steps: [
        { from: 'o', to: 'i', label: 'reserve 1 x RR-SKU-0042' },
        { from: 'i', to: 'o', label: 'reserved', style: 'reply' },
        { from: 'o', to: 'p', label: 'charge ₹30.00' },
        { from: 'p', to: 'ps', label: 'UPI collect request' },
        { note: 'no answer: saga PAYMENT_PENDING, deadline 19:10', over: ['o', 'p'] },
        { divider: '19:11 the sweeper runs' },
        { from: 'o', to: 'p', label: 'status?' },
        { from: 'p', to: 'o', label: 'PENDING', style: 'reply' },
        { from: 'o', to: 'i', label: 'release (compensation)', style: 'bad' },
        { note: 'saga CANCELLED, order CANCELLED', over: ['o'] },
        { divider: '19:14 PaySetu captures late' },
        { from: 'ps', to: 'p', label: 'signed webhook: CAPTURED', style: 'event' },
        { from: 'p', to: 'o', label: 'PaymentCaptured', style: 'event' },
        { from: 'o', to: 'p', label: 'refund (compensation)', style: 'bad' },
        { note: 'saga REFUNDED: stock released, money returned', over: ['o', 'p'] },
      ],
    },
  ],
  example: {
    intro:
      'Three recorded runs on PostgreSQL 19. The first is Rasoi Rush\'s place-order saga as an orchestrator in order-service on Boot 4.2.1, with inventory and payment stand-ins that keep their own tables. Three orders take the three paths: Ananya\'s payment is captured, Rohan\'s is declined, and Meera\'s gets no answer, is compensated by the sweeper and refunded when PaySetu captures it late. An injected `Clock` (lesson 1.5) moves time forward instead of sleeping. The second and third runs try two-phase commit instead: once with prepared transactions enabled (`max_prepared_transactions = 10`) and a coordinator that crashes after phase 1, and once with the server defaults.',
    tabs: [
      { label: 'Orchestrated saga: capture, decline, timeout', example: 'm11/l11-6/orchestrated-saga' },
      { label: '2PC: the coordinator crashes', example: 'm11/l11-6/in-doubt-lock' },
      { label: '2PC with default settings', example: 'm11/l11-6/two-phase-commit' },
      {
        label: 'The same saga as choreography',
        illustrative: true,
        code: {
          lang: 'java',
          title: 'three services, no orchestrator',
          code: `// inventory-service: reserves on OrderPlaced, compensates on PaymentDeclined
@Component
class InventoryChoreography {
    private final Inventory inventory;
    private final Outbox outbox;                  // lesson 11.5: a row in the same transaction

    InventoryChoreography(Inventory inventory, Outbox outbox) {
        this.inventory = inventory;
        this.outbox = outbox;
    }

    @Transactional
    @KafkaListener(topics = "order-placed", groupId = "inventory-service")
    void reserve(OrderPlaced e) {
        boolean ok = inventory.reserve(e.orderId(), e.store(), e.sku(), e.quantity());
        outbox.publish(ok ? "stock-reserved" : "stock-rejected", e.orderId(), e);
    }

    @Transactional
    @KafkaListener(topics = "payment-declined", groupId = "inventory-service")
    void release(OrderPlaced e) {                 // the compensation lives in a listener
        inventory.release(e.orderId());
        outbox.publish("stock-released", e.orderId(), e);
    }
}

// payment-service: charges on StockReserved
@Component
class PaymentChoreography {
    private final PaySetuGateway paySetu;
    private final Outbox outbox;

    PaymentChoreography(PaySetuGateway paySetu, Outbox outbox) {
        this.paySetu = paySetu;
        this.outbox = outbox;
    }

    @Transactional
    @KafkaListener(topics = "stock-reserved", groupId = "payment-service")
    void charge(OrderPlaced e) {
        switch (paySetu.charge(e.orderId(), e.vpa(), e.total())) {
            case CAPTURED -> outbox.publish("payment-captured", e.orderId(), e);
            case DECLINED -> outbox.publish("payment-declined", e.orderId(), e);
            case NO_ANSWER -> { }                 // who owns the deadline, and who asks PaySetu later?
        }
    }
}

// order-service: only learns the outcome
@Component
class OrderChoreography {
    private final Orders orders;

    OrderChoreography(Orders orders) {
        this.orders = orders;
    }

    @KafkaListener(topics = {"payment-captured", "stock-rejected", "stock-released"}, groupId = "order-service")
    void finish(ConsumerRecord<String, String> record) {
        orders.setStatus(record.key(), record.topic().equals("payment-captured") ? "CONFIRMED" : "CANCELLED");
    }
}`,
        },
        why: 'Shown for comparison with the recorded orchestrator, not run: a three-service Kafka deployment of the same flow adds nothing that the orchestrated run and lesson 11.5\'s outbox run do not already show. The NO_ANSWER branch is the point: choreography has no natural home for the deadline.',
      },
      {
        label: 'The same saga on Temporal',
        illustrative: true,
        code: {
          lang: 'java',
          title: 'PlaceOrderWorkflowImpl.java (Temporal Java SDK)',
          code: `@WorkflowInterface
public interface PlaceOrderWorkflow {
    @WorkflowMethod
    String place(Order order);

    @SignalMethod                                 // payment-service forwards PaySetu's webhook
    void paymentCaptured();
}

public class PlaceOrderWorkflowImpl implements PlaceOrderWorkflow {
    private final InventoryActivities inventory = Workflow.newActivityStub(InventoryActivities.class,
            ActivityOptions.newBuilder().setStartToCloseTimeout(Duration.ofSeconds(5)).build());
    private final PaymentActivities payments = Workflow.newActivityStub(PaymentActivities.class,
            ActivityOptions.newBuilder().setStartToCloseTimeout(Duration.ofSeconds(30))
                    .setRetryOptions(RetryOptions.newBuilder().setMaximumAttempts(3).build()).build());
    private boolean captured;

    @Override
    public String place(Order order) {
        Saga saga = new Saga(new Saga.Options.Builder().build());
        try {
            inventory.reserve(order.orderId(), order.store(), order.sku(), order.quantity());
            saga.addCompensation(inventory::release, order.orderId());
            saga.addCompensation(payments::refundIfCaptured, order.orderId());
            payments.requestCollect(order.orderId(), order.vpa(), order.total());
            // a durable timer: it survives restarts of the worker and of the Temporal server
            if (!Workflow.await(Duration.ofMinutes(10), () -> captured)) {
                throw ApplicationFailure.newFailure("no capture within 10 minutes", "PaymentTimeout");
            }
            return "CONFIRMED";
        } catch (ActivityFailure | ApplicationFailure e) {
            saga.compensate();                    // refundIfCaptured, then release: newest first
            return "CANCELLED";
        }
    }

    @Override
    public void paymentCaptured() {
        captured = true;
    }
}`,
        },
        why: 'Needs a running Temporal server and the Temporal Java SDK, which the build sandbox does not run. The state table, deadline column and sweeper of the recorded orchestrator become the workflow\'s event history, a durable timer and a signal.',
      },
    ],
    after:
      'Read the saga log by order. Ananya\'s order went `STARTED`, `STOCK_RESERVED`, `COMPLETED`, and at 19:01 PaySetu\'s redelivered callback changed nothing: the conditional update found the saga already `COMPLETED`. Rohan\'s decline moved the saga through `COMPENSATING` to `CANCELLED`, and the release put his 3 units back at HSR Layout. Meera\'s order waited in `PAYMENT_PENDING`; at 19:11 the sweeper asked PaySetu, heard `PENDING` and compensated; at 19:14 PaySetu captured anyway, and the saga moved from `CANCELLED` to `REFUNDED`. The consistency check agrees row by row: Baner has 8 units left because only the confirmed order holds stock. In the 2PC run, look at the `pid` column: the lock belonged to no session, the next order waited on the prepared transaction until its 2 s `lock_timeout`, and only `commit prepared` let it through. With default settings, `prepare transaction` is refused outright.',
  },
  tryIt: [
    {
      id: 'l11-6-t1',
      type: 'design',
      prompt:
        'Place-order must reserve stock, collect a UPI payment through PaySetu (answers can take minutes or never come), confirm the order and send an SMS. Support wants to answer "where is my order?" from one screen. Which design do you choose?',
      options: [
        { text: 'Choreography: each service reacts to the previous service\'s event and publishes its own', correct: false, why: 'It works for the happy path, but the payment deadline, the compensation order and the support question have no single home; the illustrative tab shows the `NO_ANSWER` branch with nowhere to go.' },
        { text: 'Orchestration in order-service: a saga table with a state and deadline per order, conditional transitions, commands through the outbox, a sweeper for stuck sagas, and the SMS after the pivot', correct: true, why: 'One state machine owns deadlines and compensations, the table answers support, the outbox makes every command durable, and the recorded run shows each path ending consistent.' },
        { text: 'XA two-phase commit across the inventory and payment databases and Kafka', correct: false, why: 'Kafka and PaySetu cannot take part, and the recorded in-doubt transaction held a lock that blocked the next order until an operator stepped in.' },
        { text: 'A Temporal cluster for this one flow', correct: false, why: 'It would work, but one saga does not repay operating a new critical cluster; an engine pays off with many long-running flows, long timers or human steps.' },
      ],
    },
    {
      id: 'l11-6-t2',
      type: 'order',
      prompt: 'PaySetu declines Rohan\'s payment after his stock was reserved. Put the orchestrator\'s actions in order.',
      items: [
        'Move the saga STARTED → STOCK_RESERVED once inventory confirms the reservation',
        'Send the charge command to payment-service through the outbox',
        'Receive DECLINED from payment-service',
        'Move the saga STOCK_RESERVED → COMPENSATING with a conditional update',
        'Send the release command to inventory-service',
        'Move the saga COMPENSATING → CANCELLED and cancel the order',
      ],
      why: 'Each transition is recorded before the next command goes out, so a restarted orchestrator knows where it stopped. Compensation starts with a conditional move into `COMPENSATING`, which also stops a duplicate decline from releasing the stock twice; the order is cancelled only after the stock is back.',
    },
    {
      id: 'l11-6-t3',
      type: 'self',
      prompt:
        'Design the compensations for the place-order saga: for each step say whether it is compensatable, the pivot or retriable, what undoes it, how the undo is made idempotent, and what happens on a timeout. Then use the simulator below to inject a crash after commit, a duplicate and a payment timeout, with idempotency on and off, and compare your design with the model.',
      checklist: [
        'Steps are ordered compensatable, pivot, retriable: reserve stock, capture payment, confirm the order, send the SMS.',
        'Release stock undoes the reservation once (a status check or conditional update) and is retried until it succeeds.',
        'A refund undoes a capture, keyed by the order ID as PaySetu\'s idempotency key, so a retried refund cannot pay twice.',
        'Every waiting state has a deadline, and a sweeper asks the participant for the truth before compensating.',
        'Late replies are handled from terminal states (a capture after cancellation leads to a refund).',
        'Duplicate replies are absorbed by conditional transitions.',
        'Failing compensations raise an alert and a daily reconciliation with PaySetu catches what remains.',
      ],
      model:
        'The order matters most. **Reserve stock** (inventory-service) is compensatable: its undo is **release**, which only acts on a reservation still `RESERVED` and marks it `RELEASED` in the same transaction, so repeating it changes nothing. **Capture payment** (payment-service through PaySetu) is the pivot: once money is captured, the saga moves forward. Before the pivot, a decline or a passed deadline triggers release and cancels the order. If PaySetu captures after the saga gave up, the undo is a **refund** with the order ID as PaySetu\'s idempotency key, so a retried refund cannot pay out twice. **Confirm the order** and **send the SMS** come after the pivot and are retried until they succeed, because they cannot be undone. Waiting for PaySetu has a 10-minute deadline; the sweeper asks PaySetu\'s status API and completes or compensates. Every transition is a conditional update, which absorbs duplicate replies and races between orchestrator instances. Compensations run from an outbox and are retried with back-off; after five failures someone is paged. A nightly reconciliation compares PaySetu captures with confirmed orders and refunds anything left over.',
    },
  ],
  mistakes: [
    {
      mistake: 'Reaching for XA or a chained transaction manager to make order, inventory and payment commit together.',
      fix: 'Distributed transactions block on a lost coordinator, multiply downtime and cannot include Kafka or PaySetu. Use local transactions, an outbox and a saga with compensations.',
    },
    {
      mistake: 'Writing compensations that are not idempotent, so a retried "release" puts the stock back twice or a retried refund pays out twice.',
      fix: 'Guard every compensation with a state check or conditional update (`where status = \'RESERVED\'`), and pass the order ID as the idempotency key to PaySetu.',
    },
    {
      mistake: 'Leaving a waiting state without a deadline, so a saga sits in `PAYMENT_PENDING` for ever and its stock is never sold.',
      fix: 'Store a deadline with every waiting state, run a sweeper that asks the participant before compensating, and alert on the age of the oldest unfinished saga.',
    },
    {
      mistake: 'Ignoring replies that arrive after the saga has finished, so a late capture keeps the money for a cancelled order.',
      fix: 'Handle late replies explicitly from terminal states: a capture in `CANCELLED` moves the saga to `REFUNDED` and refunds, as Meera\'s recorded order shows.',
    },
    {
      mistake: 'Sending the "order confirmed" SMS or handing the order to a rider before the payment is captured.',
      fix: 'Put steps that cannot be undone after the pivot, and retry them until they succeed.',
    },
    {
      mistake: 'Letting a choreographed flow grow to five services and a dozen events, until nobody can say where an order is or which listener compensates what.',
      fix: 'Orchestrate flows with deadlines and several compensations; keep choreography for a few independent reactions to one event.',
    },
  ],
  production:
    'The saga table is operational data, so give it dashboards: sagas per state, the age of the oldest unfinished saga, and compensations per hour. Alert when any saga stays in `COMPENSATING` for more than five minutes, because a failing compensation means stock or money is stuck. Write a runbook for resolving a saga by hand; it will be needed. The payment deadline is a business trade-off: a short one cancels orders that PaySetu would have captured, and a long one keeps stock away from other customers during the IPL-final rush. Show the customer the semantic lock ("payment pending") rather than "confirmed". Every money movement is keyed by order ID with PaySetu, and a daily reconciliation compares PaySetu\'s captures with confirmed orders; after the double charge, Rasoi Rush also alerts on any order with two captures. Deployments need care: running sagas written by the old version must still be readable, so add states rather than renaming them. Test the failure paths, not only the happy path: the lab\'s chaos script kills the relay, duplicates a reply and times out PaySetu, then checks that nobody is charged twice and that stock adds up.',
  deeper:
    'PostgreSQL\'s own documentation calls `PREPARE TRANSACTION` a tool for external transaction managers, not for applications: a forgotten prepared transaction keeps its locks, stops VACUUM from reclaiming storage and, in the extreme, forces a shutdown to prevent transaction ID wraparound. The term saga comes from Hector Garcia-Molina and Kenneth Salem\'s 1987 paper on long-lived transactions, which split a long transaction into steps with compensations so that it would not hold locks for its whole duration. Microservices reuse the idea across databases. Two recovery directions exist: backward recovery compensates the completed steps, and forward recovery retries the remaining steps until they succeed, which is the only option after the pivot. The isolation countermeasures (semantic lock, commutative updates, pessimistic ordering of steps, re-reading values, version files) come from research on multidatabase transactions in the 1990s. An orchestrator is a *process manager* in Enterprise Integration Patterns terms. Temporal persists each workflow as an event history and rebuilds its state by replaying the code, so workflow code must be deterministic: no `Instant.now()`, random numbers or direct I/O, only activities, `Workflow.currentTimeMillis()` and durable timers. Camunda models the same compensations as BPMN compensation events in a process diagram, which helps when business owners must read and change the flow.',
  interview: {
    answer:
      'For place-order the steps are: reserve stock in inventory-service, capture the UPI payment through payment-service, then confirm the order and send the SMS. Each step is a local transaction, and the payment capture is the pivot. If PaySetu declines or the deadline passes, I compensate in reverse: release the reservation and cancel the order. If PaySetu captures after we gave up, I refund with the order ID as the idempotency key. Confirmation and SMS come after the pivot and are retried until they succeed. I would orchestrate this one: a saga table in order-service, conditional updates for every transition so duplicates do nothing, a deadline with a sweeper, and commands through the outbox. Choreography suits two or three reactions to one event, not a flow with timeouts.',
    followUps: [
      {
        q: 'Why not use two-phase commit?',
        a: 'Prepared participants hold their locks until the coordinator decides, so a crashed coordinator blocks other orders, as the recorded in-doubt transaction did. Every participant must also be up at once, and Kafka and PaySetu cannot take part. PostgreSQL even ships with prepared transactions switched off.',
      },
      {
        q: 'What if PaySetu\'s callback arrives twice, or after you cancelled?',
        a: 'Every transition is a conditional update, so a duplicate moves nothing. A capture that finds the saga `CANCELLED` moves it to `REFUNDED` and triggers an idempotent refund, and a daily reconciliation with PaySetu catches anything the saga missed.',
      },
    ],
  },
  recall: {
    line: 'No 2PC across services: a saga of local steps with compensations in reverse; compensatable steps, then the pivot, then retriable steps; orchestrate flows with deadlines; conditional transitions absorb duplicates; a sweeper ends stuck sagas.',
    cards: [
      { front: 'What is a compensating transaction?', back: 'A new local transaction that semantically undoes an earlier saga step, such as releasing a reservation or refunding a capture. It is a business action, not a database rollback, and it must be idempotent.' },
      { front: 'What is the pivot step of a saga?', back: 'The step after which the saga can only move forward. Steps before it are compensatable, steps after it are retried until they succeed. In place-order it is the payment capture.' },
      { front: 'Why does two-phase commit block, as the recorded PostgreSQL run showed?', back: 'A prepared transaction keeps its locks until the coordinator commits or rolls it back. When the coordinator dies, the transaction stays in doubt, holding a row lock that belongs to no session.' },
      { front: 'Choreography or orchestration: when does each fit?', back: 'Choreography for a few independent reactions to one event. Orchestration for multi-step flows with deadlines, ordered compensations and a need to see each instance\'s state in one place.' },
    ],
  },
  quick: [
    {
      id: 'l11-6-q1',
      type: 'single',
      prompt: 'In the recorded saga, PaySetu redelivered Ananya\'s `CAPTURED` callback at 19:01. Why did nothing change?',
      options: [
        { text: 'The transition is `update saga ... where state = \'PAYMENT_PENDING\'`, and the saga was already `COMPLETED`, so zero rows moved', correct: true, why: 'Conditional transitions make duplicates and stale messages harmless; the log recorded "ignored, saga is already COMPLETED".' },
        { text: 'Kafka discarded the duplicate before it reached order-service', correct: false, why: 'Brokers and HTTP endpoints deliver duplicates; only the receiver can recognise them.' },
        { text: 'PaySetu marks redelivered webhooks so that receivers can drop them', correct: false, why: 'Even if it did, the saga must not depend on it; the state check works for any duplicate.' },
      ],
    },
    {
      id: 'l11-6-q2',
      type: 'multi',
      prompt: 'What did the recorded two-phase-commit run on PostgreSQL 19 show? Select all that apply.',
      options: [
        { text: 'The prepared transaction survived the end of its session.', correct: true, why: '`pg_prepared_xacts` still listed it after `\\connect`.' },
        { text: 'Its row lock had no process behind it.', correct: true, why: 'The `pid` column of `pg_locks` was empty: no session can be killed to free it.' },
        { text: 'The next order for the same SKU waited until its `lock_timeout`.', correct: true, why: 'It waited on the in-doubt transaction for 2 s and was cancelled.' },
        { text: 'PostgreSQL rolled the prepared transaction back after a minute.', correct: false, why: 'Nothing resolves it automatically; an operator ran `commit prepared`.' },
      ],
    },
    {
      id: 'l11-6-q3',
      type: 'short',
      prompt: 'Which PostgreSQL setting must be greater than zero before `PREPARE TRANSACTION` works?',
      accept: ['max_prepared_transactions', '/^max_prepared_transactions(\\s*=.*)?$/i'],
      answer: '`max_prepared_transactions`; it defaults to 0, so two-phase commit is disabled out of the box.',
      why: 'The recording with default settings failed with "prepared transactions are disabled"; changing the setting needs a server restart.',
    },
  ],
  refs: [
    { title: 'PostgreSQL documentation: PREPARE TRANSACTION', url: 'https://www.postgresql.org/docs/current/sql-prepare-transaction.html' },
    { title: 'Garcia-Molina and Salem: Sagas (SIGMOD 1987)', url: 'https://www.cs.cornell.edu/andru/cs711/2002fa/reading/sagas.pdf' },
    { title: 'Temporal documentation: workflows', url: 'https://docs.temporal.io/workflows' },
  ],
};
