/* Module 9 registration. Lessons in m09-l1.js … m09-l5.js; the messaging cheat sheet in m09-x-messaging.js; lab in
   m09-y-lab.js; quiz, summary, references and the weekly review of Modules 6 to 9 in m09-z-wrap.js. */
COURSE.addModule({
  id: 'm09',
  num: 9,
  phase: 4,
  title: 'Integration and event-driven architecture',
  sessions: 6,
  intro: `Module 8 gave KiranaLoop an order API that answers in milliseconds. Placing an order is only the start: stock must be adjusted, the store owner and the distributor told, and the analytics team fed, and none of that should make the checkout slower or fail when one of those systems is down. The answer is to publish an event, \`OrderPlaced\`, and let each consumer pick it up through its own queue, at its own pace, with its own retries.

This module teaches the AWS services that carry those messages and the guarantees each one really gives, which interviewers probe more than anything else in integration: SQS queues with visibility timeouts, dead-letter queues and FIFO ordering; SNS topics and EventBridge buses for fan-out, filtering, archive and replay, with Pipes and Scheduler; Kinesis Data Streams for ordered, replayable streams; Data Firehose for delivery to S3, and where Amazon MSK fits. The last lesson turns this into design patterns (choreography or orchestration, the transactional outbox, event versioning, back-pressure) and explains why "exactly once" in practice means at-least-once delivery plus idempotent consumers. In the lab, one \`OrderPlaced\` event on \`kl-orders-bus\` reaches three queues, a malformed event ends up in a dead-letter queue, and a replay from the archive delivers a chosen event again.`,
  objectives: [
    'Configure SQS standard and FIFO queues with the right visibility timeout, long polling, delay, retention, dead-letter queue and redrive, and write a consumer that stays correct when a message arrives twice.',
    'Fan out events with SNS subscriptions and filter policies and with EventBridge rules, event patterns, archives and replays, and say when the newer EventBridge Custom Event Bus, Pipes or Scheduler is the better tool.',
    'Choose between SQS, SNS, EventBridge, Kinesis Data Streams, Data Firehose and Amazon MSK from the delivery guarantee, ordering, retention, fan-out, throughput and cost a workload needs.',
    'Size a Kinesis data stream in on-demand or provisioned mode, choose partition keys that keep per-key order without hot shards, and decide when consumers need enhanced fan-out.',
    'Deliver streaming data to S3 with Data Firehose buffering and format conversion, and recognise when a team needs Apache Kafka on Amazon MSK instead.',
    'Design event-driven flows with choreography or orchestration, the transactional outbox, versioned events, ordering and deduplication rules and back-pressure, and explain why exactly-once processing means at-least-once delivery plus idempotency.'
  ],
  lessons: []
});
