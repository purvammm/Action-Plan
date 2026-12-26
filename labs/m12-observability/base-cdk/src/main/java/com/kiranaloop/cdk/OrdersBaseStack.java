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
import software.amazon.awscdk.services.dynamodb.Table;
import software.constructs.Construct;

/**
 * The Module 12 lab base (unchanged from Module 8), which is not the lab's topic: the single table kl-orders as Module 7 designed it, and the
 * user pool kl-store-users whose tokens the API's JWT authorizer trusts. Both are deleted with the stack.
 */
public class OrdersBaseStack extends Stack {
    private final Table table;
    private final UserPool pool;
    private final UserPoolClient client;

    public OrdersBaseStack(final Construct scope, final String id, final StackProps props) {
        super(scope, id, props);

        table = Table.Builder.create(this, "Orders")
                .tableName("kl-orders")
                .partitionKey(Attribute.builder().name("PK").type(AttributeType.STRING).build())
                .sortKey(Attribute.builder().name("SK").type(AttributeType.STRING).build())
                .billingMode(BillingMode.PAY_PER_REQUEST)
                .timeToLiveAttribute("expiresAt")                 // idempotency records (1 day) and reservations (7 days)
                .pointInTimeRecoverySpecification(PointInTimeRecoverySpecification.builder()
                        .pointInTimeRecoveryEnabled(true).build())
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();
        table.addGlobalSecondaryIndex(GlobalSecondaryIndexProps.builder()   // an order by its ID alone
                .indexName("GSI1")
                .partitionKey(Attribute.builder().name("GSI1PK").type(AttributeType.STRING).build())
                .sortKey(Attribute.builder().name("GSI1SK").type(AttributeType.STRING).build())
                .projectionType(ProjectionType.ALL)
                .build());
        table.addGlobalSecondaryIndex(GlobalSecondaryIndexProps.builder()   // sparse: low stock only (Module 7)
                .indexName("GSI2")
                .partitionKey(Attribute.builder().name("GSI2PK").type(AttributeType.STRING).build())
                .sortKey(Attribute.builder().name("GSI2SK").type(AttributeType.STRING).build())
                .projectionType(ProjectionType.INCLUDE)
                .nonKeyAttributes(List.of("productName", "qty", "reorderLevel"))
                .build());

        pool = UserPool.Builder.create(this, "StoreUsers")
                .userPoolName("kl-store-users")
                .featurePlan(FeaturePlan.ESSENTIALS)
                .selfSignUpEnabled(false)                           // store owners are onboarded by KiranaLoop
                .signInAliases(SignInAliases.builder().username(true).build())
                .customAttributes(Map.of("storeId", StringAttribute.Builder.create().mutable(false).build()))
                .passwordPolicy(PasswordPolicy.builder().minLength(12).requireLowercase(true).requireUppercase(true)
                        .requireDigits(true).requireSymbols(true).tempPasswordValidity(Duration.days(1)).build())
                .mfa(Mfa.OFF)
                .deletionProtection(false)
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();
        Validations.of(pool).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-COG2")
                .reason("The only user is a test user whose random password token.sh resets for each sign-in from a terminal; "
                        + "store owners in production sign in through managed login with MFA (lesson 8.5).")
                .build());
        Validations.of(pool).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-COG8")
                .reason("Threat protection needs the Plus feature plan, billed for every monthly active user with no free tier; "
                        + "a one-user lab pool that lives for one session gains nothing from it.")
                .build());

        client = pool.addClient("StoreApp", UserPoolClientOptions.builder()
                .userPoolClientName("kl-store-app")
                .generateSecret(false)                              // a public client, as a mobile app is
                .authFlows(AuthFlow.builder().userSrp(true).userPassword(true).build())   // userPassword: token.sh
                .disableOAuth(true)                                 // no hosted sign-in pages or callback URLs here
                .preventUserExistenceErrors(true)
                .idTokenValidity(Duration.minutes(60))
                .accessTokenValidity(Duration.minutes(60))
                .refreshTokenValidity(Duration.days(30))
                .build());

        CfnOutput.Builder.create(this, "TableName").value(table.getTableName()).build();
        CfnOutput.Builder.create(this, "UserPoolId").value(pool.getUserPoolId()).build();
        CfnOutput.Builder.create(this, "AppClientId").value(client.getUserPoolClientId()).build();
        CfnOutput.Builder.create(this, "Issuer").value(pool.getUserPoolProviderUrl()).build();
    }

    public Table getTable() { return table; }

    public UserPool getPool() { return pool; }

    public UserPoolClient getClient() { return client; }
}
