package com.kiranaloop.cdk;

import java.util.List;
import software.amazon.awscdk.Duration;
import software.amazon.awscdk.services.events.EventPattern;
import software.amazon.awscdk.services.events.IEventBus;
import software.amazon.awscdk.services.events.Rule;
import software.amazon.awscdk.services.events.targets.SqsQueue;
import software.amazon.awscdk.services.events.targets.SqsQueueProps;
import software.amazon.awscdk.services.lambda.Function;
import software.amazon.awscdk.services.lambda.eventsources.SqsEventSource;
import software.amazon.awscdk.services.sqs.DeadLetterQueue;
import software.amazon.awscdk.services.sqs.Queue;
import software.amazon.awscdk.services.sqs.QueueEncryption;
import software.constructs.Construct;

/**
 * One consumer of kl-orders-bus, the Module 9 way: the rule kl-NAME-orders sends matching events to the queue
 * kl-NAME-q, whose dead-letter queue kl-NAME-dlq takes a message after three failed receives. The same DLQ takes the
 * events that EventBridge itself cannot deliver. Both queues are encrypted (SSE-SQS) and refuse requests without TLS.
 * The queue policy that admits only this rule is written by the SqsQueue target (with an aws:SourceArn condition).
 */
public class OrderEventConsumer extends Construct {
    private final Queue queue;
    private final Queue deadLetterQueue;
    private final Rule rule;
    private final Duration visibilityTimeout;

    /**
     * @param visibilityTimeout how long a received message stays hidden; above the slowest processing time, and at
     *                          least six times the function timeout if a Lambda function consumes the queue
     */
    public OrderEventConsumer(final Construct scope, final String name, final IEventBus bus, final EventPattern pattern,
                              final Duration visibilityTimeout) {
        super(scope, constructId(name));
        this.visibilityTimeout = visibilityTimeout;
        deadLetterQueue = Queue.Builder.create(this, "Dlq")
                .queueName("kl-" + name + "-dlq")
                .retentionPeriod(Duration.days(14))                 // longer than the source queue's 4 days
                .encryption(QueueEncryption.SQS_MANAGED)
                .enforceSsl(true)
                .build();
        queue = Queue.Builder.create(this, "Queue")
                .queueName("kl-" + name + "-q")
                .visibilityTimeout(visibilityTimeout)
                .receiveMessageWaitTime(Duration.seconds(20))      // long polling
                .retentionPeriod(Duration.days(4))
                .encryption(QueueEncryption.SQS_MANAGED)
                .enforceSsl(true)
                .deadLetterQueue(DeadLetterQueue.builder().queue(deadLetterQueue).maxReceiveCount(3).build())
                .build();
        rule = Rule.Builder.create(this, "Rule")
                .ruleName("kl-" + name + "-orders")
                .eventBus(bus)
                .eventPattern(pattern)
                .targets(List.of(new SqsQueue(queue, SqsQueueProps.builder().deadLetterQueue(deadLetterQueue).build())))
                .build();
    }

    /**
     * Lets a Lambda function consume the queue: an event source mapping with partial batch responses, so that one bad
     * message does not return the whole batch. The SqsEventSource grants the function the SQS actions it needs.
     */
    public void addFunction(final Function consumer) {
        double functionSeconds = consumer.getTimeout() != null ? consumer.getTimeout().toSeconds().doubleValue() : 3;
        if (visibilityTimeout.toSeconds().doubleValue() < 6 * functionSeconds) {
            throw new IllegalArgumentException(queue.getNode().getPath() + ": the visibility timeout ("
                    + visibilityTimeout.toSeconds() + " s) must be at least six times the function timeout ("
                    + (long) functionSeconds + " s), or a message comes back while it is still being processed");
        }
        consumer.addEventSource(SqsEventSource.Builder.create(queue).batchSize(10).reportBatchItemFailures(true).build());
    }

    /** "low-stock" becomes the construct id "LowStock": stable ids keep the logical IDs, and so the queues, stable. */
    static String constructId(final String name) {
        StringBuilder id = new StringBuilder();
        for (String part : name.split("-")) {
            if (!part.isEmpty()) {
                id.append(Character.toUpperCase(part.charAt(0))).append(part.substring(1));
            }
        }
        return id.toString();
    }

    public Queue getQueue() {
        return queue;
    }

    public Queue getDeadLetterQueue() {
        return deadLetterQueue;
    }

    public Rule getRule() {
        return rule;
    }
}
