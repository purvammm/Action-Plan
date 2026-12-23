package com.kiranaloop.cdk;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;

import io.github.cdklabs.cdknag.AwsSolutionsChecks;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import software.amazon.awscdk.App;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Validations;
import software.amazon.awscdk.assertions.Match;
import software.amazon.awscdk.assertions.Template;

class TemplateStackTest {

    @Test
    void bucketIsPrivateEncryptedAndVersioned() {
        App app = new App();
        TemplateStack stack = new TemplateStack(app, "TestStack", StackProps.builder().build());
        Template template = Template.fromStack(stack);
        template.hasResourceProperties("AWS::S3::Bucket", Map.of(
                "PublicAccessBlockConfiguration", Map.of(
                        "BlockPublicAcls", true,
                        "BlockPublicPolicy", true,
                        "IgnorePublicAcls", true,
                        "RestrictPublicBuckets", true),
                "VersioningConfiguration", Map.of("Status", "Enabled"),
                "BucketEncryption", Match.objectLike(Map.of(
                        "ServerSideEncryptionConfiguration", List.of(Map.of(
                                "ServerSideEncryptionByDefault", Map.of("SSEAlgorithm", "AES256")))))));
    }

    @Test
    void bucketPolicyDeniesInsecureTransport() {
        App app = new App();
        Template template = Template.fromStack(new TemplateStack(app, "TestStack", StackProps.builder().build()));
        template.hasResourceProperties("AWS::S3::BucketPolicy", Match.objectLike(Map.of(
                "PolicyDocument", Match.objectLike(Map.of(
                        "Statement", Match.arrayWith(List.of(Match.objectLike(Map.of(
                                "Effect", "Deny",
                                "Condition", Map.of("Bool", Map.of("aws:SecureTransport", "false")))))))))));
    }

    @Test
    void cdkNagPassesWithJustifiedAcknowledgements() {
        App app = new App();
        new TemplateStack(app, "TestStack", StackProps.builder().build());
        Validations.of(app).addPlugins(new AwsSolutionsChecks(app));
        // Policy validation runs during synthesis; an unacknowledged error makes synth() throw.
        assertDoesNotThrow(() -> app.synth());
    }
}
