package com.kiranaloop.cdk;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import software.amazon.awscdk.assertions.Match;
import software.amazon.awscdk.assertions.Template;

/**
 * The low-stock consumer (Phase 4 checkpoint): it reads only stock changes from the kl-orders stream, may write
 * nothing but UpdateItem on kl-orders, parks what it cannot process, and reads KlData without locking it.
 */
class LowStockConsumerTest {
    private final KlStacks stacks = TestApps.stacks(false);
    private final Template async = Template.fromStack(stacks.async());

    @Test
    void readsOnlyStockChangesFromTheOrdersStreamAndParksFailures() {
        async.hasResourceProperties("AWS::Lambda::EventSourceMapping", Map.of(
                "FunctionName", Map.of("Ref", Match.stringLikeRegexp("LowStockStreamFunction.*")),
                "EventSourceArn", Map.of("Fn::GetStackOutput", Match.objectLike(Map.of("StackName", "KlData"))),
                "StartingPosition", "LATEST",
                "FilterCriteria", Map.of("Filters", List.of(Map.of("Pattern", Match.serializedJson(Map.of("dynamodb", Map.of(
                        "Keys", Map.of("SK", Map.of("S", List.of(Map.of("prefix", "STOCK#")))),
                        "NewImage", Map.of("qty", Map.of("N", List.of(Map.of("exists", true)))))))))),
                "FunctionResponseTypes", List.of("ReportBatchItemFailures"),
                "BisectBatchOnFunctionError", true,
                "MaximumRetryAttempts", 3,
                "DestinationConfig", Map.of("OnFailure", Map.of("Destination",
                        Map.of("Fn::GetAtt", List.of(Match.stringLikeRegexp("LowStockStreamFailures.*"), "Arn"))))));
        async.hasResourceProperties("AWS::SQS::Queue", Map.of(
                "QueueName", "kl-low-stock-dlq", "MessageRetentionPeriod", 1209600, "SqsManagedSseEnabled", true));
    }

    @Test
    void mayUpdateKlOrdersAndReadItsStreamButDoNothingElseInDynamoDb() {
        Map<String, Set<String>> dynamo = new TreeMap<>();
        statements("LowStockStreamRole").forEach(s -> actions(s).stream().filter(a -> a.startsWith("dynamodb:"))
                .forEach(a -> dynamo.computeIfAbsent(a, k -> new TreeSet<>()).add(String.valueOf(s.get("Resource")))));
        assertEquals(Set.of("dynamodb:DescribeStream", "dynamodb:GetRecords", "dynamodb:GetShardIterator",
                "dynamodb:ListStreams", "dynamodb:UpdateItem"), dynamo.keySet());
        // UpdateItem on the table itself: no /index/* and no other table
        assertEquals(1, dynamo.get("dynamodb:UpdateItem").size());
        assertFalse(dynamo.get("dynamodb:UpdateItem").iterator().next().contains("index"), dynamo.toString());
    }

    @Test
    void theFunctionIsSmallKnowsTheTableAndKeepsLogsSevenDays() {
        async.hasResourceProperties("AWS::Lambda::Function", Map.of(
                "FunctionName", "kl-low-stock",
                "Runtime", "python3.15",
                "Architectures", List.of("arm64"),
                "Handler", "low_stock.handler",
                "Timeout", 10,
                "Environment", Map.of("Variables", Map.of("TABLE_NAME",
                        Map.of("Fn::GetStackOutput", Match.objectLike(Map.of("StackName", "KlData")))))));
        async.hasResourceProperties("AWS::Logs::LogGroup", Map.of("LogGroupName", "/aws/lambda/kl-low-stock", "RetentionInDays", 7));
    }

    @Test
    void klDataGainsPlainOutputsButNoExport() {
        assertFalse(async.toJSON().toString().contains("Fn::ImportValue"), "KlAsync must not import anything from KlData");
        Map<String, Map<String, Object>> outputs = Template.fromStack(stacks.data()).findOutputs("*");
        // The values KlAsync reads (table name, ARN and stream ARN) are published without an export ...
        List<Map<String, Object>> published = outputs.entrySet().stream()
                .filter(e -> e.getKey().startsWith("PublishOutput")).map(Map.Entry::getValue).toList();
        assertEquals(3, published.size());
        published.forEach(o -> assertFalse(o.containsKey("Export"), o.toString()));
        // ... and the exports are still exactly the four that KlApi imports.
        assertEquals(4, outputs.values().stream().filter(o -> o.containsKey("Export")).count());
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> statements(final String rolePrefix) {
        return async.findResources("AWS::IAM::Policy", Map.of("Properties", Map.of(
                        "Roles", List.of(Map.of("Ref", Match.stringLikeRegexp(rolePrefix + ".*"))))))
                .values().stream()
                .map(p -> (Map<String, Object>) ((Map<String, Object>) p.get("Properties")).get("PolicyDocument"))
                .flatMap(d -> ((List<Map<String, Object>>) d.get("Statement")).stream())
                .toList();
    }

    @SuppressWarnings("unchecked")
    private static List<String> actions(final Map<String, Object> statement) {
        Object action = statement.get("Action");
        return action instanceof String one ? List.of(one) : (List<String>) action;
    }
}
