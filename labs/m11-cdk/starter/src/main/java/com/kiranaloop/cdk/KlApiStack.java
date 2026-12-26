package com.kiranaloop.cdk;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import software.amazon.awscdk.Acknowledgment;
import software.amazon.awscdk.Annotations;
import software.amazon.awscdk.BundlingOptions;
import software.amazon.awscdk.CfnOutput;
import software.amazon.awscdk.Duration;
import software.amazon.awscdk.RemovalPolicy;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.Validations;
import software.amazon.awscdk.aws_apigatewayv2_authorizers.HttpUserPoolAuthorizer;
import software.amazon.awscdk.aws_apigatewayv2_integrations.HttpLambdaIntegration;
import software.amazon.awscdk.services.apigateway.AccessLogFormat;
import software.amazon.awscdk.services.apigatewayv2.AddRoutesOptions;
import software.amazon.awscdk.services.apigatewayv2.HttpApi;
import software.amazon.awscdk.services.apigatewayv2.HttpMethod;
import software.amazon.awscdk.services.apigatewayv2.HttpStage;
import software.amazon.awscdk.services.apigatewayv2.IAccessLogDestination;
import software.amazon.awscdk.services.apigatewayv2.IAccessLogSettings;
import software.amazon.awscdk.services.apigatewayv2.LogGroupLogDestination;
import software.amazon.awscdk.services.apigatewayv2.PayloadFormatVersion;
import software.amazon.awscdk.services.apigatewayv2.ThrottleSettings;
import software.amazon.awscdk.services.dynamodb.ITable;
import software.amazon.awscdk.services.iam.Role;
import software.amazon.awscdk.services.lambda.Alias;
import software.amazon.awscdk.services.lambda.Architecture;
import software.amazon.awscdk.services.lambda.Code;
import software.amazon.awscdk.services.lambda.Function;
import software.amazon.awscdk.services.lambda.Runtime;
import software.amazon.awscdk.services.lambda.SnapStartConf;
import software.amazon.awscdk.services.logs.LogGroup;
import software.amazon.awscdk.services.logs.RetentionDays;
import software.amazon.awscdk.services.s3.assets.AssetOptions;
import software.amazon.awscdk.services.stepfunctions.DefinitionBody;
import software.amazon.awscdk.services.stepfunctions.LogLevel;
import software.amazon.awscdk.services.stepfunctions.LogOptions;
import software.amazon.awscdk.services.stepfunctions.StateMachine;
import software.amazon.awscdk.services.stepfunctions.StateMachineType;
import software.constructs.Construct;

/**
 * KlApi: the order path of the Module 8 lab, now as code. The HTTP API kl-orders-api checks every request with a JWT
 * authorizer on kl-store-users, then calls kl-place-order (Java 25, arm64) through its alias live, a published version
 * with SnapStart. The function writes the order and its Idempotency-Key record and starts the Standard workflow
 * kl-order-saga, which reserves stock, calls the mock UPI gateway and confirms or compensates.
 * Every permission comes from a grant: no IAM policy in this file is written by hand.
 */
public class KlApiStack extends Stack {
    static final String PLACE_ORDER_PROJECT = "assets/place-order";

    private final HttpApi api;
    private final Function placeOrder;
    private final Role placeOrderRole;
    private final StateMachine saga;

    public KlApiStack(final Construct scope, final String id, final KlApiProps props) {
        super(scope, id, props.stack());
        ITable orders = props.orders();

        // 1. The mock UPI gateway: a small Python function, so that a test can force each outcome (Module 8).
        LogGroup upiLogs = Lambdas.logGroup(this, "MockUpiLogs", "kl-mock-upi-payment");
        Function upi = Function.Builder.create(this, "MockUpiPayment")
                .functionName("kl-mock-upi-payment")
                .description("Mock UPI gateway for kl-order-saga: @okdecline declines, @oktimeout times out once")
                .runtime(Runtime.PYTHON_3_15)
                .architecture(Architecture.ARM_64)
                .handler("upi.handler")
                .code(Code.fromAsset("assets/mock-upi"))
                .memorySize(128)
                .timeout(Duration.seconds(5))
                .role(Lambdas.role(this, "MockUpiRole", upiLogs))
                .logGroup(upiLogs)
                .build();

        // 2. The saga, from the Module 8 definition; CloudFormation fills in the table name and the function ARN.
        LogGroup sagaLogs = LogGroup.Builder.create(this, "SagaLogs")
                .logGroupName("/aws/vendedlogs/states/kl-order-saga")
                .retention(RetentionDays.ONE_WEEK)
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();
        saga = StateMachine.Builder.create(this, "OrderSaga")
                .stateMachineName("kl-order-saga")
                .stateMachineType(StateMachineType.STANDARD)
                .definitionBody(DefinitionBody.fromString(readFile("assets/order-saga/saga.json")))
                .definitionSubstitutions(Map.of(
                        "OrdersTable", orders.getTableName(),
                        "PaymentFunction", upi.getFunctionArn()))
                .logs(LogOptions.builder().destination(sagaLogs).level(LogLevel.ALL).includeExecutionData(false).build())
                .tracingEnabled(true)
                .build();
        // The actions inside ReserveStock and ReleaseStock (transactions) and the two status updates; nothing else.
        orders.grant(saga, "dynamodb:UpdateItem", "dynamodb:PutItem", "dynamodb:DeleteItem");
        // EXERCISE 2: the saga calls kl-mock-upi-payment in its MockUpiPayment state. Give it permission with one grant
        // method of the function (no hand-written policy). Without it, every order fails at the payment step.

        // 3. kl-place-order: the Module 8 handler, built by Maven during cdk synth.
        LogGroup placeOrderLogs = Lambdas.logGroup(this, "PlaceOrderLogs", "kl-place-order");
        placeOrderRole = Lambdas.role(this, "PlaceOrderRole", placeOrderLogs);
        placeOrder = Function.Builder.create(this, "PlaceOrder")
                .functionName("kl-place-order")
                .description("KiranaLoop POST /orders and GET /orders/{id}: validates, prices, writes, starts kl-order-saga")
                .runtime(Runtime.JAVA_25)
                .architecture(Architecture.ARM_64)
                .handler("com.kiranaloop.orders.PlaceOrderHandler")
                .code(Code.fromAsset(PLACE_ORDER_PROJECT, AssetOptions.builder()
                        .exclude(List.of("target"))                // the hash follows the sources, not the build output
                        .bundling(BundlingOptions.builder()
                                .local(new MavenBundling(PLACE_ORDER_PROJECT))
                                // Only when Maven is missing: the same build in the Lambda Java build image (Docker)
                                .image(Runtime.JAVA_25.getBundlingImage())
                                .user("root")
                                .command(List.of("bash", "-c", "mvn -q -B -DskipTests package && cp -r target/classes/. /asset-output/"
                                        + " && mkdir -p /asset-output/lib && cp target/lib/*.jar /asset-output/lib/"))
                                .build())
                        .build()))
                .memorySize(1024)
                .timeout(Duration.seconds(10))
                .snapStart(SnapStartConf.ON_PUBLISHED_VERSIONS)
                .environment(Map.of(
                        "TABLE_NAME", orders.getTableName(),
                        "SAGA_ARN", saga.getStateMachineArn()))
                .role(placeOrderRole)
                .logGroup(placeOrderLogs)
                .build();
        // PutItem for the order and the key record (one transaction), GetItem and BatchGetItem for prices,
        // Query for GSI1 (GET /orders/{id}).
        orders.grant(placeOrder, "dynamodb:PutItem", "dynamodb:GetItem", "dynamodb:BatchGetItem", "dynamodb:Query");
        saga.grantStartExecution(placeOrder);
        saga.grant(placeOrder, "states:DescribeStateMachine");      // the read that warms the client before the snapshot
        // SnapStart applies to published versions only: the API calls the alias, never $LATEST.
        Alias live = Alias.Builder.create(this, "Live")
                .aliasName("live")
                .version(placeOrder.getCurrentVersion())
                .build();
        Annotations.of(placeOrder).acknowledgeWarning("@aws-cdk/aws-lambda:snapStartRequirePublish",
                "The alias live points at placeOrder.getCurrentVersion(), a version this stack publishes on every code change.");

        // 4. The HTTP API: the authorizer answers 401 itself, before any code runs.
        HttpUserPoolAuthorizer storeUsers = HttpUserPoolAuthorizer.Builder.create("StoreUsersAuthorizer", props.storeUsers())
                .authorizerName("kl-store-users")
                .userPoolClients(List.of(props.storeApp()))
                .identitySource(List.of("$request.header.Authorization"))
                .build();
        api = HttpApi.Builder.create(this, "OrdersApi")
                .apiName("kl-orders-api")
                .description("KiranaLoop order API: POST /orders, GET /orders/{id}")
                // EXERCISE 3: protect every route with the authorizer above, so that API Gateway answers 401 before any
                // code runs. Without it, anyone on the internet can place orders (and cdk-nag reports AwsSolutions-APIG4).
                .createDefaultStage(false)
                .build();
        HttpLambdaIntegration integration = HttpLambdaIntegration.Builder.create("PlaceOrderIntegration", live)
                .payloadFormatVersion(PayloadFormatVersion.VERSION_2_0)
                .timeout(Duration.seconds(12))                     // above the function's 10 s, below the API's 30 s
                .build();
        api.addRoutes(AddRoutesOptions.builder().path("/orders").methods(List.of(HttpMethod.POST)).integration(integration).build());
        api.addRoutes(AddRoutesOptions.builder().path("/orders/{id}").methods(List.of(HttpMethod.GET)).integration(integration).build());

        LogGroup accessLogs = LogGroup.Builder.create(this, "AccessLogs")
                .logGroupName("/aws/vendedlogs/kl-orders-api")
                .retention(RetentionDays.ONE_WEEK)
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();
        IAccessLogDestination destination = new LogGroupLogDestination(accessLogs);
        HttpStage.Builder.create(this, "DefaultStage")
                .httpApi(api)
                .stageName("$default")
                .autoDeploy(true)
                .throttle(ThrottleSettings.builder().rateLimit(20).burstLimit(40).build())
                .accessLogSettings(new IAccessLogSettings() {
                    @Override
                    public IAccessLogDestination getDestination() {
                        return destination;
                    }

                    @Override
                    public AccessLogFormat getFormat() {
                        return AccessLogFormat.custom("{\"requestId\":\"$context.requestId\",\"ip\":\"$context.identity.sourceIp\","
                                + "\"time\":\"$context.requestTime\",\"route\":\"$context.routeKey\",\"status\":\"$context.status\","
                                + "\"latencyMs\":\"$context.responseLatency\",\"authError\":\"$context.authorizer.error\","
                                + "\"integrationError\":\"$context.integrationErrorMessage\"}");
                    }
                })
                .build();

        acknowledgeGrantWildcards();

        CfnOutput.Builder.create(this, "ApiUrl").value(api.getApiEndpoint()).build();
        CfnOutput.Builder.create(this, "SagaArn").value(saga.getStateMachineArn()).build();
    }

    /** The definition goes into the template itself, so that cdk diff shows every change to it. */
    private static String readFile(final String path) {
        try {
            return Files.readString(Path.of(path));
        } catch (IOException e) {
            throw new UncheckedIOException("cannot read " + path + " (run cdk from the project folder)", e);
        }
    }

    /** cdk-nag AwsSolutions-IAM5 findings that grants produce on purpose, each with its reason. */
    private void acknowledgeGrantWildcards() {
        Validations.of(placeOrderRole).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-IAM5")
                .reason("orders.grant(...) adds <kl-orders ARN>/index/* so that GET /orders/{id} can query GSI1; the actions are "
                        + "the four the handler calls, on kl-orders and its indexes only.")
                .build());
        Validations.of(saga).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-IAM5")
                .reason("Three kinds of wildcard, all from the CDK: <kl-orders ARN>/index/* from orders.grant(...); "
                        + "<kl-mock-upi-payment ARN>:* from grantInvoke, which covers the function's versions; and Resource * for "
                        + "X-Ray and for CloudWatch Logs log delivery, whose actions support no resource-level permissions.")
                .build());
    }

    public HttpApi getApi() {
        return api;
    }

    public Function getPlaceOrder() {
        return placeOrder;
    }

    public StateMachine getSaga() {
        return saga;
    }
}
