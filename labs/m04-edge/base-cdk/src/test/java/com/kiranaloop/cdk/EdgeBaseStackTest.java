package com.kiranaloop.cdk;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cdklabs.cdknag.AwsSolutionsChecks;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import software.amazon.awscdk.App;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Validations;
import software.amazon.awscdk.assertions.Match;
import software.amazon.awscdk.assertions.Template;

class EdgeBaseStackTest {
    private static Template template;

    @BeforeAll
    static void synth() {
        App app = new App();
        template = Template.fromStack(new EdgeBaseStack(app, "TestStack", StackProps.builder().build()));
    }

    @Test
    void albAnswers403UnlessCloudFrontSendsTheOriginHeader() {
        template.hasResourceProperties("AWS::ElasticLoadBalancingV2::LoadBalancer", Match.objectLike(Map.of(
                "Name", "kl-alb",
                "Scheme", "internet-facing")));
        template.hasResourceProperties("AWS::ElasticLoadBalancingV2::Listener", Match.objectLike(Map.of(
                "Port", 80,
                "Protocol", "HTTP",
                "DefaultActions", List.of(Match.objectLike(Map.of(
                        "Type", "fixed-response",
                        "FixedResponseConfig", Match.objectLike(Map.of("StatusCode", "403"))))))));
        template.hasResourceProperties("AWS::ElasticLoadBalancingV2::ListenerRule", Match.objectLike(Map.of(
                "Priority", 10,
                "Conditions", Match.arrayWith(List.of(
                        Match.objectLike(Map.of("Field", "path-pattern",
                                "PathPatternConfig", Map.of("Values", List.of("/api/*")))),
                        Match.objectLike(Map.of("Field", "http-header",
                                "HttpHeaderConfig", Match.objectLike(Map.of("HttpHeaderName", EdgeBaseStack.ORIGIN_HEADER)))))))));
        template.hasParameter("OriginVerifyValue", Match.objectLike(Map.of("NoEcho", true, "MinLength", 16)));
    }

    @Test
    void catalogueIsALambdaTargetWithItsOwnLogGroup() {
        template.hasResourceProperties("AWS::ElasticLoadBalancingV2::TargetGroup", Match.objectLike(Map.of(
                "Name", "kl-catalogue-tg",
                "TargetType", "lambda")));
        template.hasResourceProperties("AWS::Lambda::Function", Match.objectLike(Map.of(
                "FunctionName", "kl-catalogue-fn",
                "Handler", "index.handler",
                "Architectures", List.of("arm64"))));
        template.hasResourceProperties("AWS::Logs::LogGroup", Map.of(
                "LogGroupName", "/aws/lambda/kl-catalogue-fn",
                "RetentionInDays", 7));
    }

    @Test
    void storefrontBucketIsPrivateAndHasNoBucketPolicyYet() {
        template.hasResourceProperties("AWS::S3::Bucket", Match.objectLike(Map.of(
                "PublicAccessBlockConfiguration", Map.of(
                        "BlockPublicAcls", true,
                        "BlockPublicPolicy", true,
                        "IgnorePublicAcls", true,
                        "RestrictPublicBuckets", true),
                "OwnershipControls", Map.of("Rules", List.of(Map.of("ObjectOwnership", "BucketOwnerEnforced"))))));
        // The bucket policy (origin access control) is the learner's by-hand step.
        template.resourceCountIs("AWS::S3::BucketPolicy", 0);
    }

    @Test
    void vpcHasTwoPublicSubnetsAndNoNatGateway() {
        template.resourceCountIs("AWS::EC2::Subnet", 2);
        template.resourceCountIs("AWS::EC2::NatGateway", 0);
        template.resourceCountIs("AWS::EC2::EIP", 0);
    }

    @Test
    void inlineHandlerFitsTheCloudFormationLimit() throws Exception {
        // CloudFormation accepts inline (ZipFile) code up to 4,096 characters.
        assertTrue(Files.readString(Path.of("lambda/catalogue.py")).length() < 4096);
    }

    @Test
    void cdkNagPassesWithJustifiedAcknowledgements() {
        App app = new App();
        new EdgeBaseStack(app, "NagStack", StackProps.builder().build());
        Validations.of(app).addPlugins(new AwsSolutionsChecks(app));
        // Policy validation runs during synthesis; an unacknowledged error makes synth() throw.
        assertDoesNotThrow(() -> app.synth());
    }
}
