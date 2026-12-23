package com.kiranaloop.cdk;

import software.amazon.awscdk.Acknowledgment;
import software.amazon.awscdk.CfnOutput;
import software.amazon.awscdk.RemovalPolicy;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Validations;
import software.amazon.awscdk.services.s3.BlockPublicAccess;
import software.amazon.awscdk.services.s3.Bucket;
import software.amazon.awscdk.services.s3.BucketEncryption;
import software.amazon.awscdk.services.s3.ObjectOwnership;
import software.constructs.Construct;

/** A minimal stack: one private, encrypted, versioned bucket that is deleted with the stack. */
public class TemplateStack extends Stack {
    private final Bucket bucket;

    public TemplateStack(final Construct scope, final String id, final StackProps props) {
        super(scope, id, props);

        bucket = Bucket.Builder.create(this, "LabBucket")
                .blockPublicAccess(BlockPublicAccess.BLOCK_ALL)
                .objectOwnership(ObjectOwnership.BUCKET_OWNER_ENFORCED)
                .encryption(BucketEncryption.S3_MANAGED)
                .enforceSsl(true)
                .versioned(true)
                .removalPolicy(RemovalPolicy.DESTROY)
                .autoDeleteObjects(true)
                .build();

        // cdk-nag v3: acknowledge a rule on one construct, always with a written reason.
        Validations.of(bucket).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-S1")
                .reason("Lab bucket lives for one session; server access logs would need a second bucket and add cost with no learning value here.")
                .build());

        // autoDeleteObjects adds a small CDK-managed custom-resource Lambda function.
        Validations.of(this).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-IAM4[Policy::arn:<AWS::Partition>:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole]")
                .reason("The CDK-managed auto-delete-objects custom resource uses the AWSLambdaBasicExecutionRole managed policy.")
                .build());

        CfnOutput.Builder.create(this, "BucketName").value(bucket.getBucketName()).build();
    }

    public Bucket getBucket() {
        return bucket;
    }
}
