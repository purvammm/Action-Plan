/* Extra verified prices for lessons 9.1 and 9.2 and the messaging cheat sheet (task m09a): the EventBridge Custom
   Event Bus (launched 24 Sep 2026, priced per GB), Custom Event Bus - Classic archives, Pipes and Scheduler, SNS FIFO
   topics and payload-based filtering, and SQS fair queues. On-demand USD for Asia Pacific (Mumbai), ap-south-1, read on
   26 Dec 2026 from the AWS Price List Bulk API offer files named in "src" (AWSEvents and AWSQueueService published
   10 Dec 2026, AmazonSNS 15 Dec 2026), each with its human pricing page in "url". */
(function () {
  var D = '2026-12-26';
  var API = 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/';
  function p(label, usd, unit, url, offer, notes) {
    return { label: label, usd: usd, unit: unit, region: 'ap-south-1', checked: D, url: url,
      src: API + offer + '/current/ap-south-1/index.json', notes: notes || '' };
  }
  var EB = 'https://aws.amazon.com/eventbridge/pricing/';
  var SNS = 'https://aws.amazon.com/sns/pricing/';
  var SQS = 'https://aws.amazon.com/sqs/pricing/';

  COURSE.setFacts({
    prices: {
      'eventbridge.custom.ingress.gb': p('EventBridge Custom Event Bus ingress (PutEvents and PutRawEvents, first 5 TB a month)', 0.1918967, 'per GB published', EB, 'AWSEvents',
        'The enhanced Custom Event Bus of September 2026 bills data, not events: each event is rounded up to 1 KB. Cheaper tiers start at 5 TB, 25 TB and 125 TB a month. AWS service events forwarded from a default or partner bus are billed at the source. Price List usage type EventsV2-Ingress-Bytes.'),
      'eventbridge.custom.egress.gb': p('EventBridge Custom Event Bus egress (data delivered to subscribers)', 0.0592663, 'per GB delivered', EB, 'AWSEvents',
        'Charged for every subscriber that receives the event, retries included, with events rounded up to 1 KB. Price List usage type EventsV2-Egress-Bytes.'),
      'eventbridge.custom.retention.gbmonth': p('EventBridge Custom Event Bus retention beyond the included 24 hours', 0.0870744, 'per GB-month', EB, 'AWSEvents',
        'The first 24 hours of retention are included; a bus keeps events for 1 to 365 days. Price List usage type EventsV2-BusRetention-ByteHrs.'),
      'eventbridge.archive.gb': p('EventBridge archive processing (Custom Event Bus - Classic)', 0.12, 'per GB archived', EB, 'AWSEvents',
        'Charged as events are written to an archive. Replayed events are billed again as custom events (eventbridge.events.million). Price List usage type ArchivedEvents-Bytes.'),
      'eventbridge.archive.gbmonth': p('EventBridge archive storage (Custom Event Bus - Classic)', 0.025, 'per GB-month', EB, 'AWSEvents',
        'An archive keeps events for the retention days you set, or indefinitely by default. Price List usage type TimedStorage-ByteHrs.'),
      'eventbridge.pipes.million': p('EventBridge Pipes requests (after filtering)', 0.42, 'per million requests', EB, 'AWSEvents',
        'Only events that pass the pipe filter are charged; each 64 KB chunk of a request (one event or a batch) counts as one request. Price List usage type Request-64K-Chunks.'),
      'eventbridge.scheduler.million': p('EventBridge Scheduler invocations (beyond the free 14 million a month)', 1.05, 'per million invocations', EB, 'AWSEvents',
        'The first 14 million scheduled invocations each month are free, counted across all Regions. Price List usage type ScheduledInvocation.'),
      'sns.fifo.publish.million': p('SNS FIFO topic publish requests', 0.33, 'per million requests', SNS, 'AmazonSNS',
        'Plus 0.0187 per GB of payload published, and for each subscription 0.011 per million messages plus 0.0011 per GB; filtered messages count as subscription messages. Price List usage types F-Request-Tier1, F-Ingress-Tier1, F-DA-SQS and F-Egress-SQS.'),
      'sns.filter.payload.gb': p('SNS payload-based message filtering', 0.11, 'per GB of payload scanned', SNS, 'AmazonSNS',
        'Charged for every subscription with a MessageBody filter policy, for delivered and filtered-out messages alike, with a minimum of 1 KB per message. Attribute-based filtering is free. Price List usage types PL-Filter-Matched and PL-Filtered-Out.'),
      'sqs.fair.million': p('SQS fair queue requests', 0.1, 'per million requests', SQS, 'AWSQueueService',
        'Added to the standard queue rate for send, receive, delete and change-visibility requests on a standard queue that involve at least one message with a message group ID. Price List usage type Requests-Fair-Tier1.')
    },
    sources: [
      { id: 'm09a-price-list', title: 'AWS Price List Bulk API, ap-south-1 offer files for AWSEvents, AmazonSNS, AWSQueueService, AmazonKinesis and AmazonKinesisFirehose', url: 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSEvents/current/ap-south-1/index.json', date: 'published 10 Dec 2026 (AWSEvents, AWSQueueService, AmazonKinesis, AmazonKinesisFirehose), 15 Dec 2026 (AmazonSNS)', checked: D, used: 'The 10 prices added for Module 9 lessons 9.1 and 9.2; confirmed sqs.standard.million, sqs.fifo.million, sns.publish.million, eventbridge.events.million, kinesis.shard.hour, kinesis.ondemand.stream.hour, kinesis.ondemand.gb.in and firehose.gb unchanged.' },
      { id: 'm09a-eventbridge-pricing', title: 'Amazon EventBridge pricing', url: EB, date: 'n.d.', checked: D, used: 'Four bus types: the Custom event bus of September 2026 (per GB ingress and egress, events rounded up to 1 KB, 24 hours of storage included) and the Custom event bus - classic (per million events in 64 KB chunks, free delivery to targets in the same account); archive, Pipes, Scheduler (14 million free invocations a month) and API destinations.' },
      { id: 'm09a-sns-pricing', title: 'Amazon SNS pricing', url: SNS, date: 'n.d.', checked: D, used: 'Each 64 KB chunk of a publish is one request (a 1 MiB payload is 16); no per-message charge for deliveries to SQS and Lambda, but data transfer is charged; payload-based filtering is charged per GB scanned; FIFO topic, archive and replay pricing.' },
      { id: 'm09a-sqs-pricing', title: 'Amazon SQS pricing', url: SQS, date: 'n.d.', checked: D, used: '1 million free requests a month; a request carries 1 to 10 messages and at most 1 MiB; each 64 KB chunk is billed as one request (a 1 MiB payload is 16); FIFO rates for send, receive, delete and visibility changes; fair queue requests are charged on top of standard rates.' },
      { id: 'm09a-eventbridge-relaunch', title: 'Amazon EventBridge relaunches event buses for enterprise scale (What’s New)', url: 'https://aws.amazon.com/about-aws/whats-new/2026/09/eventbridge-relaunches-custom-event-buses/', date: 'Sep 2026 (AWS News Blog post 24 Sep 2026)', checked: D, used: 'The enhanced Custom event bus is generally available in 14 Regions including Mumbai; the existing bus is renamed Custom event bus - classic and all its APIs are unchanged.' }
    ]
  });
})();
