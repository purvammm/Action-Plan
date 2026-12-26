package com.kiranaloop.cdk;

import software.amazon.awscdk.RemovalPolicy;
import software.amazon.awscdk.services.iam.Role;
import software.amazon.awscdk.services.iam.ServicePrincipal;
import software.amazon.awscdk.services.logs.LogGroup;
import software.amazon.awscdk.services.logs.RetentionDays;
import software.constructs.Construct;

/** The two things every KiranaLoop function gets before it exists: its log group and a role that may write only there. */
final class Lambdas {
    /**
     * /aws/lambda/NAME with 7 days of retention, created by the stack, so that it is tagged and deleted with it.
     * A log group that Lambda creates on first use has no retention, no tags, and survives cdk destroy.
     */
    static LogGroup logGroup(final Construct scope, final String id, final String functionName) {
        return LogGroup.Builder.create(scope, id)
                .logGroupName("/aws/lambda/" + functionName)
                .retention(RetentionDays.ONE_WEEK)
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();
    }

    /**
     * A role for one function. Without it, the CDK would attach the AWS managed policy AWSLambdaBasicExecutionRole,
     * which may write to every log group in the account; this one may write to its own log group only.
     * Grants (table.grant..., queue.grant...) add the rest.
     */
    static Role role(final Construct scope, final String id, final LogGroup logs) {
        Role role = Role.Builder.create(scope, id)
                .assumedBy(new ServicePrincipal("lambda.amazonaws.com"))
                .description("Function role: its own log group, plus what the stack grants")
                .build();
        logs.grantWrite(role);
        return role;
    }

    private Lambdas() { }
}
