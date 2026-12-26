package com.kiranaloop.cdk;

import java.util.List;
import java.util.Map;
import software.amazon.awscdk.Acknowledgment;
import software.amazon.awscdk.CfnOutput;
import software.amazon.awscdk.Duration;
import software.amazon.awscdk.RemovalPolicy;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Validations;
import software.amazon.awscdk.services.cognito.AuthFlow;
import software.amazon.awscdk.services.cognito.FeaturePlan;
import software.amazon.awscdk.services.cognito.Mfa;
import software.amazon.awscdk.services.cognito.PasswordPolicy;
import software.amazon.awscdk.services.cognito.SignInAliases;
import software.amazon.awscdk.services.cognito.StringAttribute;
import software.amazon.awscdk.services.cognito.UserPool;
import software.amazon.awscdk.services.cognito.UserPoolClient;
import software.amazon.awscdk.services.cognito.UserPoolClientOptions;
import software.amazon.awscdk.services.dynamodb.Attribute;
import software.amazon.awscdk.services.dynamodb.AttributeType;
import software.amazon.awscdk.services.dynamodb.BillingMode;
import software.amazon.awscdk.services.dynamodb.GlobalSecondaryIndexProps;
import software.amazon.awscdk.services.dynamodb.PointInTimeRecoverySpecification;
import software.amazon.awscdk.services.dynamodb.ProjectionType;
import software.amazon.awscdk.services.dynamodb.StreamViewType;
import software.amazon.awscdk.services.dynamodb.Table;
import software.constructs.Construct;

/**
 * KlData: what is hard to recreate. The single table kl-orders as Module 7 designed it and the user pool kl-store-users
 * from Module 8, whose users would have to be onboarded again if it were replaced.
 * keepData (-c stage=prod) gives both RETAIN and deletion protection; the default (dev) deletes them with the stack.
 */
public class KlDataStack extends Stack {
    private final Table orders;
    private final UserPool storeUsers;
    private final UserPoolClient storeApp;

    public KlDataStack(final Construct scope, final String id, final StackProps props, final boolean keepData) {
        super(scope, id, props);
        RemovalPolicy removal = keepData ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY;

        orders = Table.Builder.create(this, "Orders")
                .tableName("kl-orders")
                .partitionKey(Attribute.builder().name("PK").type(AttributeType.STRING).build())
                .sortKey(Attribute.builder().name("SK").type(AttributeType.STRING).build())
                .billingMode(BillingMode.PAY_PER_REQUEST)
                .pointInTimeRecoverySpecification(PointInTimeRecoverySpecification.builder()
                        .pointInTimeRecoveryEnabled(true).build())
                // Idempotency records, stock reservations and consumer claims carry expiresAt; orders never do.
                .timeToLiveAttribute("expiresAt")
                // Every change as an event: the outbox of Module 9 and the extension point of KlAsync read it.
                .stream(StreamViewType.NEW_AND_OLD_IMAGES)
                .deletionProtection(keepData)
                .removalPolicy(removal)
                .build();
        // GSI1: one order by its ID alone (GET /orders/{id}).
        orders.addGlobalSecondaryIndex(GlobalSecondaryIndexProps.builder()
                .indexName("GSI1")
                .partitionKey(Attribute.builder().name("GSI1PK").type(AttributeType.STRING).build())
                .sortKey(Attribute.builder().name("GSI1SK").type(AttributeType.STRING).build())
                .projectionType(ProjectionType.ALL)
                .build());
        // GSI2: sparse. Only stock items below their reorder level carry GSI2PK = LOWSTOCK#<storeId>.
        orders.addGlobalSecondaryIndex(GlobalSecondaryIndexProps.builder()
                .indexName("GSI2")
                .partitionKey(Attribute.builder().name("GSI2PK").type(AttributeType.STRING).build())
                .sortKey(Attribute.builder().name("GSI2SK").type(AttributeType.STRING).build())
                .projectionType(ProjectionType.INCLUDE)
                .nonKeyAttributes(List.of("productName", "qty", "reorderLevel"))
                .build());

        storeUsers = UserPool.Builder.create(this, "StoreUsers")
                .userPoolName("kl-store-users")
                .featurePlan(FeaturePlan.ESSENTIALS)
                .selfSignUpEnabled(false)                           // store owners are onboarded by KiranaLoop
                .signInAliases(SignInAliases.builder().username(true).build())
                .customAttributes(Map.of("storeId", StringAttribute.Builder.create().mutable(false).build()))
                .passwordPolicy(PasswordPolicy.builder().minLength(12).requireLowercase(true).requireUppercase(true)
                        .requireDigits(true).requireSymbols(true).tempPasswordValidity(Duration.days(1)).build())
                .mfa(Mfa.OFF)
                .deletionProtection(keepData)
                .removalPolicy(removal)
                .build();
        Validations.of(storeUsers).acknowledge(
                Acknowledgment.builder()
                        .id("AwsSolutions-COG2")
                        .reason("The lab pool holds one test user whose random password is reset for each sign-in from a terminal; "
                                + "store owners in production sign in through managed login with MFA (lesson 8.5).")
                        .build(),
                Acknowledgment.builder()
                        .id("AwsSolutions-COG8")
                        .reason("Threat protection needs the Plus feature plan, billed per monthly active user with no free tier; "
                                + "a lab pool with one user that lives for one session gains nothing from it.")
                        .build());

        storeApp = storeUsers.addClient("StoreApp", UserPoolClientOptions.builder()
                .userPoolClientName("kl-store-app")
                .generateSecret(false)                              // a public client, as a mobile app is
                .authFlows(AuthFlow.builder().userSrp(true).userPassword(true).build())
                .disableOAuth(true)
                .preventUserExistenceErrors(true)
                .idTokenValidity(Duration.minutes(60))
                .accessTokenValidity(Duration.minutes(60))
                .refreshTokenValidity(Duration.days(30))
                .build());

        CfnOutput.Builder.create(this, "TableName").value(orders.getTableName()).build();
        CfnOutput.Builder.create(this, "UserPoolId").value(storeUsers.getUserPoolId()).build();
        CfnOutput.Builder.create(this, "AppClientId").value(storeApp.getUserPoolClientId()).build();
    }

    public Table getOrders() {
        return orders;
    }

    public UserPool getStoreUsers() {
        return storeUsers;
    }

    public UserPoolClient getStoreApp() {
        return storeApp;
    }
}
