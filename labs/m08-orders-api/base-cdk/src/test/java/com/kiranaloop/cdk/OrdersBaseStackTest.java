package com.kiranaloop.cdk;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import software.amazon.awscdk.App;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.assertions.Match;
import software.amazon.awscdk.assertions.Template;

class OrdersBaseStackTest {
    private static Template template() {
        return Template.fromStack(new OrdersBaseStack(new App(), "TestStack", StackProps.builder().build()));
    }

    @Test
    void tableHasTheModule7KeysIndexesTtlAndPitr() {
        template().hasResourceProperties("AWS::DynamoDB::Table", Match.objectLike(Map.of(
                "TableName", "kl-orders",
                "BillingMode", "PAY_PER_REQUEST",
                "KeySchema", List.of(Map.of("AttributeName", "PK", "KeyType", "HASH"), Map.of("AttributeName", "SK", "KeyType", "RANGE")),
                "TimeToLiveSpecification", Map.of("AttributeName", "expiresAt", "Enabled", true),
                "PointInTimeRecoverySpecification", Map.of("PointInTimeRecoveryEnabled", true),
                "GlobalSecondaryIndexes", Match.arrayWith(List.of(
                        Match.objectLike(Map.of("IndexName", "GSI1", "Projection", Map.of("ProjectionType", "ALL"))),
                        Match.objectLike(Map.of("IndexName", "GSI2", "Projection", Map.of("ProjectionType", "INCLUDE",
                                "NonKeyAttributes", List.of("productName", "qty", "reorderLevel")))))))));
    }

    @Test
    void userPoolIsAdminOnlyAndCarriesAnImmutableStoreId() {
        template().hasResourceProperties("AWS::Cognito::UserPool", Match.objectLike(Map.of(
                "UserPoolName", "kl-store-users",
                "AdminCreateUserConfig", Map.of("AllowAdminCreateUserOnly", true),
                "Schema", Match.arrayWith(List.of(Match.objectLike(Map.of(
                        "Name", "storeId", "AttributeDataType", "String", "Mutable", false)))))));
    }

    @Test
    void appClientIsPublicWithPasswordSignInAndNoOAuth() {
        template().hasResourceProperties("AWS::Cognito::UserPoolClient", Match.objectLike(Map.of(
                "ClientName", "kl-store-app",
                "GenerateSecret", false,
                "ExplicitAuthFlows", Match.arrayWith(List.of("ALLOW_USER_PASSWORD_AUTH")),
                "AllowedOAuthFlowsUserPoolClient", false,
                "PreventUserExistenceErrors", "ENABLED")));
    }

    @Test
    void bothAreDeletedWithTheStack() {
        Template t = template();
        t.hasResource("AWS::DynamoDB::Table", Match.objectLike(Map.of("DeletionPolicy", "Delete")));
        t.hasResource("AWS::Cognito::UserPool", Match.objectLike(Map.of("DeletionPolicy", "Delete")));
    }
}
