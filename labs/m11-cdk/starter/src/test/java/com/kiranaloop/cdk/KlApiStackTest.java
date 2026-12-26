package com.kiranaloop.cdk;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import software.amazon.awscdk.assertions.Match;
import software.amazon.awscdk.assertions.Template;

/** KlApi: nobody reaches the function without a valid token, and every role can do exactly its job. */
class KlApiStackTest {
    private final Template template = Template.fromStack(TestApps.stacks(false).api());

    @Test
    void bothRoutesRequireTheJwtAuthorizerOfTheStoreUsers() {
        template.hasResourceProperties("AWS::ApiGatewayV2::Authorizer", Map.of(
                "AuthorizerType", "JWT",
                "Name", "kl-store-users",
                "IdentitySource", List.of("$request.header.Authorization"),
                "JwtConfiguration", Map.of(
                        "Audience", List.of(Map.of("Fn::ImportValue", Match.stringLikeRegexp("KlData:.*StoreUsersStoreApp.*"))),
                        "Issuer", Match.anyValue())));
        template.resourceCountIs("AWS::ApiGatewayV2::Route", 2);
        template.allResourcesProperties("AWS::ApiGatewayV2::Route", Map.of(
                "AuthorizationType", "JWT",
                "AuthorizerId", Map.of("Ref", Match.stringLikeRegexp("OrdersApiStoreUsersAuthorizer.*"))));
        template.hasResourceProperties("AWS::ApiGatewayV2::Route", Map.of("RouteKey", "POST /orders"));
        template.hasResourceProperties("AWS::ApiGatewayV2::Route", Map.of("RouteKey", "GET /orders/{id}"));
    }

    @Test
    void theApiCallsThePublishedSnapStartVersionThroughTheAlias() {
        template.hasResourceProperties("AWS::Lambda::Function", Map.of(
                "FunctionName", "kl-place-order",
                "Runtime", "java25",
                "Architectures", List.of("arm64"),
                "SnapStart", Map.of("ApplyOn", "PublishedVersions"),
                "Timeout", 10));
        template.hasResourceProperties("AWS::Lambda::Alias", Map.of(
                "Name", "live",
                "FunctionVersion", Map.of("Fn::GetAtt", List.of(Match.stringLikeRegexp("PlaceOrderCurrentVersion.*"), "Version"))));
        template.hasResourceProperties("AWS::ApiGatewayV2::Integration", Map.of(
                "IntegrationUri", Map.of("Ref", Match.stringLikeRegexp("Live.*")),
                "PayloadFormatVersion", "2.0",
                "TimeoutInMillis", 12000));
        // Only this API may invoke the alias
        template.allResourcesProperties("AWS::Lambda::Permission", Map.of(
                "Principal", "apigateway.amazonaws.com",
                "FunctionName", Map.of("Ref", Match.stringLikeRegexp("Live.*")),
                "SourceArn", Match.objectLike(Map.of("Fn::Join", Match.anyValue()))));
    }

    @Test
    void placeOrderMayDoExactlyWhatTheHandlerDoes() {
        assertEquals(new TreeSet<>(List.of("dynamodb:BatchGetItem", "dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:Query",
                        "logs:CreateLogStream", "logs:PutLogEvents", "states:DescribeStateMachine", "states:StartExecution")),
                actionsOf("PlaceOrderRole"));
    }

    @Test
    void theSagaMayDoExactlyWhatItsStatesDo() {
        TreeSet<String> actions = actionsOf("OrderSagaRole");
        assertTrue(actions.containsAll(List.of("dynamodb:DeleteItem", "dynamodb:PutItem", "dynamodb:UpdateItem", "lambda:InvokeFunction")));
        assertTrue(actions.stream().noneMatch(a -> a.startsWith("dynamodb:") && !List.of("dynamodb:DeleteItem", "dynamodb:PutItem",
                "dynamodb:UpdateItem").contains(a)), "the saga needs no other DynamoDB action: " + actions);
    }

    @Test
    void noFunctionRoleUsesAnAwsManagedPolicy() {
        // Lambdas.role replaces AWSLambdaBasicExecutionRole, which may write to every log group in the account
        template.allResourcesProperties("AWS::IAM::Role", Map.of("ManagedPolicyArns", Match.absent()));
    }

    @Test
    void sagaRunsTheModule8DefinitionWithLogsAndTraces() {
        template.hasResourceProperties("AWS::StepFunctions::StateMachine", Map.of(
                "StateMachineName", "kl-order-saga",
                "StateMachineType", "STANDARD",
                "DefinitionString", Match.stringLikeRegexp(".*ReleaseStock.*"),
                "DefinitionSubstitutions", Map.of(
                        "OrdersTable", Map.of("Fn::ImportValue", Match.stringLikeRegexp("KlData:.*Orders.*")),
                        "PaymentFunction", Map.of("Fn::GetAtt", List.of(Match.stringLikeRegexp("MockUpiPayment.*"), "Arn"))),
                "LoggingConfiguration", Match.objectLike(Map.of("Level", "ALL", "IncludeExecutionData", false)),
                "TracingConfiguration", Map.of("Enabled", true)));
    }

    @Test
    void theStageThrottlesAndWritesAccessLogs() {
        template.hasResourceProperties("AWS::ApiGatewayV2::Stage", Map.of(
                "StageName", "$default",
                "AutoDeploy", true,
                "DefaultRouteSettings", Map.of("ThrottlingRateLimit", 20, "ThrottlingBurstLimit", 40),
                "AccessLogSettings", Match.objectLike(Map.of("Format", Match.stringLikeRegexp(".*integrationErrorMessage.*")))));
    }

    /** Every action in the inline policies of the role whose logical ID starts with the prefix. */
    private TreeSet<String> actionsOf(final String rolePrefix) {
        Map<String, Map<String, Object>> policies = template.findResources("AWS::IAM::Policy", Map.of("Properties", Match.objectLike(Map.of(
                "Roles", List.of(Map.of("Ref", Match.stringLikeRegexp(rolePrefix + ".*")))))));
        assertEquals(1, policies.size(), "one policy for " + rolePrefix);
        TreeSet<String> actions = new TreeSet<>();
        for (Map<String, Object> policy : policies.values()) {
            Map<?, ?> document = (Map<?, ?>) ((Map<?, ?>) policy.get("Properties")).get("PolicyDocument");
            for (Object statement : (List<?>) document.get("Statement")) {
                Object action = ((Map<?, ?>) statement).get("Action");
                List<Object> list = action instanceof List<?> l ? new ArrayList<>(l) : List.of(action);
                list.forEach(a -> actions.add((String) a));
            }
        }
        return actions;
    }
}
