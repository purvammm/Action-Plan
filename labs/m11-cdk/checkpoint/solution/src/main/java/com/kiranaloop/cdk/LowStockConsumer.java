package com.kiranaloop.cdk;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import software.amazon.awscdk.Acknowledgment;
import software.amazon.awscdk.Duration;
import software.amazon.awscdk.Validations;
import software.amazon.awscdk.services.dynamodb.ITable;
import software.amazon.awscdk.services.dynamodb.Table;
import software.amazon.awscdk.services.iam.Role;
import software.amazon.awscdk.services.lambda.Architecture;
import software.amazon.awscdk.services.lambda.Code;
import software.amazon.awscdk.services.lambda.FilterCriteria;
import software.amazon.awscdk.services.lambda.FilterRule;
import software.amazon.awscdk.services.lambda.Function;
import software.amazon.awscdk.services.lambda.Runtime;
import software.amazon.awscdk.services.lambda.StartingPosition;
import software.amazon.awscdk.services.lambda.eventsources.DynamoEventSource;
import software.amazon.awscdk.services.lambda.eventsources.SqsDlq;
import software.amazon.awscdk.services.logs.LogGroup;
import software.amazon.awscdk.services.s3.assets.AssetOptions;
import software.amazon.awscdk.services.sqs.Queue;
import software.amazon.awscdk.services.sqs.QueueEncryption;
import software.constructs.Construct;

/**
 * The low-stock consumer of lesson 7.8, added at the extension point of KlAsync (Phase 4 checkpoint, way B).
 * The function kl-low-stock reads the kl-orders stream, only changes to stock items, and keeps the sparse index GSI2
 * right: an item below its reorder level gets GSI2PK = LOWSTOCK#store and GSI2SK = STOCK#product, so it appears on
 * the distributor's reorder screen; a delivery that lifts it again removes both. The code is assets/low-stock.
 *
 * Why the stream and not OrderPlaced on kl-orders-bus: only the table knows qty and reorderLevel after every change,
 * whoever made it (the saga's ReserveStock and ReleaseStock, a delivery). An OrderPlaced event carries neither, is
 * published before the stock is reserved, and never comes for a delivery, so it could not take an item off GSI2.
 */
public class LowStockConsumer extends Construct {
    static final String FUNCTION_NAME = "kl-low-stock";

    private final Function function;
    private final Queue failures;

    public LowStockConsumer(final Construct scope, final String id, final ITable orders) {
        super(scope, id);
        // Where Lambda reports a batch it gave up on (shard, sequence numbers, error), kept 14 days for a replay.
        failures = Queue.Builder.create(this, "Failures")
                .queueName("kl-low-stock-dlq")
                .retentionPeriod(Duration.days(14))
                .encryption(QueueEncryption.SQS_MANAGED)
                .enforceSsl(true)
                .build();

        LogGroup logs = Lambdas.logGroup(this, "Logs", FUNCTION_NAME);
        Role role = Lambdas.role(this, "Role", logs);
        function = Function.Builder.create(this, "Function")
                .functionName(FUNCTION_NAME)
                .description("Low-stock consumer: keeps the sparse GSI2 of kl-orders in step with qty and reorderLevel")
                .runtime(Runtime.PYTHON_3_15)
                .architecture(Architecture.ARM_64)
                .handler("low_stock.handler")
                .code(Code.fromAsset("assets/low-stock", AssetOptions.builder()
                        .exclude(List.of("test_*.py", "__pycache__")).build()))   // the tests stay out of the package
                .memorySize(128)
                .timeout(Duration.seconds(10))
                .environment(Map.of("TABLE_NAME", orders.getTableName()))
                .role(role)
                .logGroup(logs)
                .build();

        // Only stock items wake the function: the sort key starts with STOCK# and there is a new image with qty, which
        // leaves out REMOVE records. A DynamoDB mapping filters on the dynamodb key only. The LinkedHashMap keeps the
        // pattern text the same on every synth; Map.of with two keys may change its order between JVM runs.
        Map<String, Object> stockChange = new LinkedHashMap<>();
        stockChange.put("Keys", Map.of("SK", Map.of("S", FilterRule.beginsWith("STOCK#"))));
        stockChange.put("NewImage", Map.of("qty", Map.of("N", FilterRule.exists())));
        function.addEventSource(DynamoEventSource.Builder.create(orders)
                .startingPosition(StartingPosition.LATEST)
                .filters(List.of(FilterCriteria.filter(Map.of("dynamodb", stockChange))))
                .batchSize(100)
                .reportBatchItemFailures(true)    // the handler names the first record that failed
                .bisectBatchOnError(true)
                .retryAttempts(3)
                .onFailure(new SqsDlq(failures))
                .build());

        // The one write the function makes; the event source has already granted the stream reads. orders.grant(...)
        // would add <table ARN>/index/* as well, a wildcard cdk-nag reports under a name built from the KlData output,
        // the Region and a hash. A view of the same table imported by its ARN knows no indexes, so its grant names
        // the table alone: UpdateItem on kl-orders and nothing else.
        ITable ordersTableOnly = Table.fromTableArn(this, "OrdersTableOnly", orders.getTableArn());
        ordersTableOnly.grant(function, "dynamodb:UpdateItem");

        Validations.of(role).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-IAM5[Resource::*]")
                .reason("The DynamoDB event source grants dynamodb:ListStreams, which supports no resource-level permissions; "
                        + "the other stream actions name the kl-orders stream only, and UpdateItem names the table only.")
                .build());
        Validations.of(failures).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-SQS3")
                .reason("kl-low-stock-dlq is itself a dead-letter queue: the on-failure destination of the kl-low-stock event "
                        + "source mapping. cdk-nag recognises only queues named in another queue's redrive policy as DLQs.")
                .build());
    }

    public Function getFunction() {
        return function;
    }

    public Queue getFailures() {
        return failures;
    }
}
