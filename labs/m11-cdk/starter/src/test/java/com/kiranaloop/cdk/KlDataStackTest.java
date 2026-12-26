package com.kiranaloop.cdk;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import software.amazon.awscdk.assertions.Capture;
import software.amazon.awscdk.assertions.Match;
import software.amazon.awscdk.assertions.Template;

/** KlData: the promises the order API and the consumers rely on, and what happens to the data on cdk destroy. */
class KlDataStackTest {
    private final Template dev = Template.fromStack(TestApps.stacks(false).data());

    @Test
    void ordersTableHasTheModule7KeysAndOnDemandBilling() {
        dev.resourceCountIs("AWS::DynamoDB::Table", 1);
        dev.hasResourceProperties("AWS::DynamoDB::Table", Map.of(
                "TableName", "kl-orders",
                "BillingMode", "PAY_PER_REQUEST",
                "KeySchema", List.of(                       // a literal list must match in length and order
                        Map.of("AttributeName", "PK", "KeyType", "HASH"),
                        Map.of("AttributeName", "SK", "KeyType", "RANGE"))));
    }

    @Test
    void indexesServeTheAccessPatterns() {
        Capture indexes = new Capture();
        dev.hasResourceProperties("AWS::DynamoDB::Table", Map.of("GlobalSecondaryIndexes", indexes));
        List<String> names = indexes.asArray().stream().map(i -> (String) ((Map<?, ?>) i).get("IndexName")).toList();
        assertEquals(List.of("GSI1", "GSI2"), names);
        dev.hasResourceProperties("AWS::DynamoDB::Table", Map.of("GlobalSecondaryIndexes", Match.arrayWith(List.of(
                Match.objectLike(Map.of("IndexName", "GSI1", "Projection", Map.of("ProjectionType", "ALL"))),
                // The sparse low-stock index carries only what the reorder list shows.
                Match.objectLike(Map.of("IndexName", "GSI2", "Projection", Map.of(
                        "ProjectionType", "INCLUDE", "NonKeyAttributes", List.of("productName", "qty", "reorderLevel"))))))));
    }

    @Test
    void ordersCanBeRestoredAndChangesAreStreamed() {
        dev.hasResourceProperties("AWS::DynamoDB::Table", Map.of(
                "PointInTimeRecoverySpecification", Map.of("PointInTimeRecoveryEnabled", true),
                "TimeToLiveSpecification", Map.of("AttributeName", "expiresAt", "Enabled", true),
                "StreamSpecification", Map.of("StreamViewType", "NEW_AND_OLD_IMAGES")));
    }

    @Test
    void devDeletesTheDataWithTheStack() {
        dev.hasResource("AWS::DynamoDB::Table", Map.of(
                "DeletionPolicy", "Delete",
                "Properties", Match.objectLike(Map.of("DeletionProtectionEnabled", false))));
        dev.hasResource("AWS::Cognito::UserPool", Map.of("DeletionPolicy", "Delete"));
    }

    @Test
    void prodRetainsAndProtectsTheData() {
        Template prod = Template.fromStack(TestApps.stacks(true).data());
        prod.hasResource("AWS::DynamoDB::Table", Map.of(
                "DeletionPolicy", "Retain",
                "UpdateReplacePolicy", "Retain",
                "Properties", Match.objectLike(Map.of("DeletionProtectionEnabled", true))));
        prod.hasResource("AWS::Cognito::UserPool", Map.of(
                "DeletionPolicy", "Retain",
                "Properties", Match.objectLike(Map.of("DeletionProtection", "ACTIVE"))));
    }

    @Test
    void storeOwnersAreOnboardedAndCannotChangeTheirStore() {
        dev.hasResourceProperties("AWS::Cognito::UserPool", Map.of(
                "UserPoolName", "kl-store-users",
                "AdminCreateUserConfig", Map.of("AllowAdminCreateUserOnly", true),
                "Schema", Match.arrayWith(List.of(Map.of("AttributeDataType", "String", "Name", "storeId", "Mutable", false))),
                "Policies", Map.of("PasswordPolicy", Match.objectLike(Map.of("MinimumLength", 12)))));
        // A public client, as a phone app is: no secret, no hosted pages
        dev.hasResourceProperties("AWS::Cognito::UserPoolClient", Map.of(
                "ClientName", "kl-store-app",
                "GenerateSecret", false,
                "PreventUserExistenceErrors", "ENABLED",
                "AllowedOAuthFlows", Match.absent()));
    }

    @Test
    void templateMatchesTheReviewedSnapshot() throws Exception {
        Snapshots.assertMatches("KlData", dev);
    }
}
