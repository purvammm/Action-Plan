package com.kiranaloop.cdk;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import software.amazon.awscdk.Duration;
import software.amazon.awscdk.assertions.Match;
import software.amazon.awscdk.assertions.Template;
import software.amazon.awscdk.services.lambda.Code;
import software.amazon.awscdk.services.lambda.Function;
import software.amazon.awscdk.services.lambda.Runtime;
import software.amazon.awscdk.services.lambda.StartingPosition;
import software.amazon.awscdk.services.lambda.eventsources.DynamoEventSource;

/** KlAsync: every event is kept, reaches only its queue, and a bad message ends up in a DLQ, never lost. */
class KlAsyncStackTest {
    private final Template template = Template.fromStack(TestApps.stacks(false).async());

    @Test
    void theArchiveKeepsEveryOrderEventFor30Days() {
        template.hasResourceProperties("AWS::Events::EventBus", Map.of("Name", "kl-orders-bus"));
        template.hasResourceProperties("AWS::Events::Archive", Map.of(
                "ArchiveName", "kl-orders-archive",
                "EventPattern", Map.of("source", List.of("kl.orders")),
                "RetentionDays", 30));
    }

    @Test
    void eachConsumerHasItsRuleQueueAndDeadLetterQueue() {
        template.resourceCountIs("AWS::Events::Rule", 3);
        // A queue and a DLQ for each of the three bus consumers, plus kl-low-stock-dlq of the stream consumer
        template.resourceCountIs("AWS::SQS::Queue", 7);
        for (String c : List.of("inventory", "notifications", "analytics")) {
            template.hasResourceProperties("AWS::SQS::Queue", Map.of(
                    "QueueName", "kl-" + c + "-q",
                    "ReceiveMessageWaitTimeSeconds", 20,
                    "SqsManagedSseEnabled", true,
                    "RedrivePolicy", Map.of("deadLetterTargetArn", Match.anyValue(), "maxReceiveCount", 3)));
            template.hasResourceProperties("AWS::SQS::Queue", Map.of(
                    "QueueName", "kl-" + c + "-dlq", "MessageRetentionPeriod", 1209600, "SqsManagedSseEnabled", true));
            template.hasResourceProperties("AWS::Events::Rule", Map.of(
                    "Name", "kl-" + c + "-orders",
                    "Targets", List.of(Match.objectLike(Map.of("DeadLetterConfig", Map.of("Arn", Match.anyValue()))))));
        }
        template.hasResourceProperties("AWS::Events::Rule", Map.of(
                "Name", "kl-inventory-orders",
                "EventPattern", Map.of("source", List.of("kl.orders"), "detail-type", List.of("OrderPlaced"))));
    }

    @Test
    void queuePoliciesAdmitOnlyTheirRuleAndOnlyOverTls() {
        // The six queues of the bus consumers deny requests without TLS, and allow EventBridge only for their own rule.
        template.resourcePropertiesCountIs("AWS::SQS::QueuePolicy", Map.of("PolicyDocument", Map.of(
                "Statement", List.of(
                        Match.objectLike(Map.of("Effect", "Deny", "Condition", Map.of("Bool", Map.of("aws:SecureTransport", "false")))),
                        Match.objectLike(Map.of(
                                "Effect", "Allow",
                                "Principal", Map.of("Service", "events.amazonaws.com"),
                                "Condition", Map.of("ArnEquals", Map.of("aws:SourceArn",
                                        Map.of("Fn::GetAtt", List.of(Match.stringLikeRegexp("(Inventory|Notifications|Analytics)Rule.*"), "Arn"))))))),
                "Version", "2012-10-17")), 6);
        // kl-low-stock-dlq denies requests without TLS and allows nobody: Lambda sends to it with the function's role.
        template.hasResourceProperties("AWS::SQS::QueuePolicy", Map.of(
                "Queues", List.of(Map.of("Ref", Match.stringLikeRegexp("LowStockStreamFailures.*"))),
                "PolicyDocument", Map.of("Statement", List.of(Match.objectLike(Map.of("Effect", "Deny",
                        "Condition", Map.of("Bool", Map.of("aws:SecureTransport", "false"))))))));
    }

    @Test
    void extensionPointBusConsumerWithAFunction() {
        KlAsyncStack async = TestApps.stacks(false).async();
        OrderEventConsumer lowStock = async.addConsumer("low-stock", KlAsyncStack.orderPlaced(), Duration.seconds(60));
        Function fn = Function.Builder.create(async, "LowStockConsumer")
                .runtime(Runtime.PYTHON_3_15).handler("index.handler").timeout(Duration.seconds(10))
                .code(Code.fromInline("def handler(event, context):\n    return {'batchItemFailures': []}"))
                .build();
        lowStock.addFunction(fn);
        Template t = Template.fromStack(async);
        t.hasResourceProperties("AWS::SQS::Queue", Map.of("QueueName", "kl-low-stock-q", "VisibilityTimeout", 60));
        t.hasResourceProperties("AWS::Lambda::EventSourceMapping", Map.of(
                "EventSourceArn", Map.of("Fn::GetAtt", List.of(Match.stringLikeRegexp("LowStockQueue.*"), "Arn")),
                "FunctionResponseTypes", List.of("ReportBatchItemFailures")));
        // A function that may run longer than a sixth of the visibility timeout is refused before anything deploys
        Function slow = Function.Builder.create(async, "SlowConsumer")
                .runtime(Runtime.PYTHON_3_15).handler("index.handler").timeout(Duration.seconds(30))
                .code(Code.fromInline("def handler(event, context):\n    return None"))
                .build();
        assertThrows(IllegalArgumentException.class, () -> lowStock.addFunction(slow));
        assertThrows(IllegalArgumentException.class, () -> async.addConsumer("low-stock", KlAsyncStack.orderPlaced(), Duration.seconds(60)));
    }

    @Test
    void extensionPointStreamConsumerReadsKlDataWithoutLockingIt() {
        KlStacks stacks = TestApps.stacks(false);
        KlAsyncStack async = stacks.async();
        Function fn = Function.Builder.create(async, "StockStreamConsumer")
                .runtime(Runtime.PYTHON_3_15).handler("index.handler")
                .code(Code.fromInline("def handler(event, context):\n    return {'batchItemFailures': []}"))
                .build();
        fn.addEventSource(DynamoEventSource.Builder.create(async.getProps().orders())
                .startingPosition(StartingPosition.LATEST).reportBatchItemFailures(true).build());
        // KlAsync reads the stream ARN with Fn::GetStackOutput (a weak reference), not Fn::ImportValue
        Template t = Template.fromStack(async);
        t.hasResourceProperties("AWS::Lambda::EventSourceMapping", Map.of(
                "EventSourceArn", Map.of("Fn::GetStackOutput", Match.objectLike(Map.of("StackName", "KlData")))));
        String asyncJson = t.toJSON().toString();
        assertTrue(!asyncJson.contains("Fn::ImportValue"), "KlAsync must not import anything from KlData");
        // KlData publishes the value as a plain output: no export, so nothing can block a later change to KlData
        Map<String, Map<String, Object>> outputs = Template.fromStack(stacks.data()).findOutputs("*",
                Map.of("Value", Map.of("Fn::GetAtt", List.of(Match.stringLikeRegexp("Orders.*"), "StreamArn"))));
        assertEquals(1, outputs.size());
        assertTrue(outputs.values().iterator().next().get("Export") == null, "the stream ARN output must have no export");
    }
}
