package com.kiranaloop.cdk;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import software.amazon.awscdk.CfnOutput;
import software.amazon.awscdk.CrossStackReferences;
import software.amazon.awscdk.Duration;
import software.amazon.awscdk.ReferenceStrength;
import software.amazon.awscdk.RemovalPolicy;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.services.events.Archive;
import software.amazon.awscdk.services.events.BaseArchiveProps;
import software.amazon.awscdk.services.events.EventBus;
import software.amazon.awscdk.services.events.EventPattern;
import software.constructs.Construct;

/*
 * KlAsync: the OrderPlaced fan-out of the Module 9 lab as code. The bus kl-orders-bus, the archive kl-orders-archive
 * (every kl.orders event for 30 days) and one OrderEventConsumer per consumer: rule kl-NAME-orders -> queue kl-NAME-q
 * -> dead-letter queue kl-NAME-dlq. In Module 9 the three consumers were programs on your laptop
 * (labs/m09-events), so this stack has their queues but no functions yet.
 *
 * EXTENSION POINT: adding a consumer (for example the "low stock" consumer of the Phase 4 checkpoint) needs no
 * change to any other stack. Add it in the constructor, below the line "EXTENSION POINT", in one of two ways:
 *
 *   A. A consumer of kl-orders-bus. addConsumer("low-stock", pattern, Duration.seconds(60)) creates its rule, queue
 *      and DLQ and returns the OrderEventConsumer. Create the function with Lambdas.logGroup(...) and
 *      Lambdas.role(...) as KlApiStack does, then consumer.addFunction(fn): an SQS event source with partial batch
 *      responses, which refuses a visibility timeout below six times the function timeout.
 *   B. A consumer of the kl-orders stream (KlData turns it on with NEW_AND_OLD_IMAGES). Use props.orders():
 *      fn.addEventSource(DynamoEventSource.Builder.create(props.orders()).startingPosition(StartingPosition.LATEST)
 *      .filters(...).onFailure(new SqsDlq(dlq)).retryAttempts(3).reportBatchItemFailures(true).build()); a filter on
 *      the sort key (SK begins with STOCK#) keeps order items away from a stock consumer. The event source grants
 *      the stream reads; grant table access with props.orders().grant...(fn). cdk-nag then reports
 *      AwsSolutions-IAM5[Resource::*] on the function's role, because the event source also grants
 *      dynamodb:ListStreams on *: acknowledge exactly that finding on the role, with that reason.
 *
 * Either way, give the function the permissions it needs with grants only, and add a test to KlAsyncStackTest
 * (its extension-point tests show both shapes). Values from KlData are consumed as weak references (Fn::GetStackOutput,
 * set below), so a consumer can later be removed without the "Cannot delete export" lock of lesson 11.3. Deploy it
 * like every change: a pull request (tests, cdk-nag, cdk diff), then the merge and the approval in deploy.yml.
 */

/** KlAsync: kl-orders-bus, kl-orders-archive and one queue with a dead-letter queue per consumer. */
public class KlAsyncStack extends Stack {
    private final EventBus bus;
    private final Archive archive;
    private final KlAsyncProps props;
    private final Map<String, OrderEventConsumer> consumers = new LinkedHashMap<>();

    public KlAsyncStack(final Construct scope, final String id, final KlAsyncProps props) {
        super(scope, id, props.stack());
        this.props = props;
        // Consumers come and go, so this stack reads KlData's values without exports: nothing here can lock KlData.
        CrossStackReferences.of(this).consume(ReferenceStrength.WEAK);

        bus = EventBus.Builder.create(this, "OrdersBus").eventBusName("kl-orders-bus").build();
        archive = bus.archive("OrdersArchive", BaseArchiveProps.builder()
                .archiveName("kl-orders-archive")
                .description("Every kl.orders event on kl-orders-bus, kept 30 days for replays")
                .eventPattern(everyOrderEvent())
                .retention(Duration.days(30))
                .build());
        archive.applyRemovalPolicy(props.keepData() ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY);

        // The three consumers of Module 9, with its 10-second visibility timeout (its programs take milliseconds).
        addConsumer("inventory", orderPlaced(), Duration.seconds(10));
        addConsumer("notifications", orderPlaced(), Duration.seconds(10));
        addConsumer("analytics", everyOrderEvent(), Duration.seconds(10));
        // EXTENSION POINT: new consumers go here (see the comment at the top of this file).

        CfnOutput.Builder.create(this, "BusArn").value(bus.getEventBusArn()).build();
    }

    /** Rule, queue and DLQ for one consumer, named kl-NAME-orders, kl-NAME-q and kl-NAME-dlq. */
    public OrderEventConsumer addConsumer(final String name, final EventPattern pattern, final Duration visibilityTimeout) {
        if (consumers.containsKey(name)) {
            throw new IllegalArgumentException("KlAsync already has a consumer named " + name);
        }
        OrderEventConsumer consumer = new OrderEventConsumer(this, name, bus, pattern, visibilityTimeout);
        consumers.put(name, consumer);
        return consumer;
    }

    /** OrderPlaced from the order service (source kl.orders). */
    static EventPattern orderPlaced() {
        return EventPattern.builder().source(List.of("kl.orders")).detailType(List.of("OrderPlaced")).build();
    }

    /** Every event from the order service. */
    static EventPattern everyOrderEvent() {
        return EventPattern.builder().source(List.of("kl.orders")).build();
    }

    public EventBus getBus() {
        return bus;
    }

    public Archive getArchive() {
        return archive;
    }

    public KlAsyncProps getProps() {
        return props;
    }

    public Map<String, OrderEventConsumer> getConsumers() {
        return Collections.unmodifiableMap(consumers);
    }
}
