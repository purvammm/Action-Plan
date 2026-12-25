package com.kiranaloop.cdk;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cdklabs.cdknag.AwsSolutionsChecks;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import software.amazon.awscdk.App;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Validations;
import software.amazon.awscdk.assertions.Match;
import software.amazon.awscdk.assertions.Template;

class AsgBaseStackTest {
    private static Template template;

    @BeforeAll
    static void synth() {
        App app = new App();
        template = Template.fromStack(new AsgBaseStack(app, "TestStack", StackProps.builder().build(), "203.0.113.7/32"));
    }

    @Test
    void vpcHasPublicAndAppSubnetsInTwoAzsAndNoNatGateway() {
        template.hasResourceProperties("AWS::EC2::VPC", Match.objectLike(Map.of(
                "CidrBlock", "10.20.0.0/16", "EnableDnsHostnames", true, "EnableDnsSupport", true)));
        template.resourceCountIs("AWS::EC2::Subnet", 4);
        for (String cidr : List.of("10.20.0.0/24", "10.20.1.0/24", "10.20.10.0/24", "10.20.11.0/24")) {
            template.hasResourceProperties("AWS::EC2::Subnet", Match.objectLike(Map.of("CidrBlock", cidr)));
        }
        template.resourceCountIs("AWS::EC2::NatGateway", 0);
        template.resourceCountIs("AWS::EC2::EIP", 0);
    }

    @Test
    void s3GatewayEndpointAllowsOnlyTheAl2023RepositoriesAndTheJarBucket() {
        Map<String, Map<String, Object>> endpoints = template.findResources("AWS::EC2::VPCEndpoint",
                Match.objectLike(Map.of("Properties", Match.objectLike(Map.of("VpcEndpointType", "Gateway")))));
        assertEquals(1, endpoints.size());
        String json = endpoints.values().iterator().next().toString();
        assertTrue(json.contains("al2023-repos-"), "the policy must name the AL2023 repository bucket");
        assertTrue(json.contains("-de612dc2/*"), "the policy must name the AL2023 repository bucket");
        assertTrue(json.contains("s3:GetObject"));
        assertTrue(json.contains("RouteTableIds"));
    }

    @Test
    void interfaceEndpointsForParameterStoreSessionManagerAndAutoScalingInOneSubnet() {
        Map<String, Map<String, Object>> endpoints = template.findResources("AWS::EC2::VPCEndpoint",
                Match.objectLike(Map.of("Properties", Match.objectLike(Map.of(
                        "VpcEndpointType", "Interface", "PrivateDnsEnabled", true)))));
        assertEquals(3, endpoints.size());
        String json = endpoints.toString();
        for (String service : List.of(".ssm", ".ssmmessages", ".autoscaling")) {
            assertTrue(json.contains(service), "missing interface endpoint " + service);
        }
        endpoints.values().forEach(e -> {
            @SuppressWarnings("unchecked")
            Map<String, Object> props = (Map<String, Object>) e.get("Properties");
            assertEquals(1, ((List<?>) props.get("SubnetIds")).size(), "each interface endpoint sits in one subnet");
        });
    }

    @Test
    void albForwardsToTheCatalogueTargetGroupOnPort8080() {
        template.hasResourceProperties("AWS::ElasticLoadBalancingV2::LoadBalancer", Match.objectLike(Map.of(
                "Name", "kl-alb", "Scheme", "internet-facing")));
        template.hasResourceProperties("AWS::ElasticLoadBalancingV2::Listener", Match.objectLike(Map.of(
                "Port", 80, "Protocol", "HTTP",
                "DefaultActions", List.of(Match.objectLike(Map.of("Type", "forward"))))));
        template.hasResourceProperties("AWS::ElasticLoadBalancingV2::TargetGroup", Match.objectLike(Map.of(
                "Name", "kl-catalogue-tg",
                "TargetType", "instance",
                "Port", 8080,
                "HealthCheckPath", "/health",
                "HealthCheckIntervalSeconds", 10,
                "HealthyThresholdCount", 2,
                "UnhealthyThresholdCount", 2,
                "TargetGroupAttributes", Match.arrayWith(List.of(Map.of(
                        "Key", "deregistration_delay.timeout_seconds", "Value", "30"))))));
    }

    @Test
    void securityGroupsChainCallersToAlbToAppToEndpoints() {
        template.hasResourceProperties("AWS::EC2::SecurityGroup", Match.objectLike(Map.of(
                "GroupName", "kl-alb-sg",
                "SecurityGroupIngress", List.of(Match.objectLike(Map.of(
                        "CidrIp", "203.0.113.7/32", "FromPort", 80, "ToPort", 80))))));
        template.hasResourceProperties("AWS::EC2::SecurityGroupIngress", Match.objectLike(Map.of(
                "IpProtocol", "tcp", "FromPort", 8080, "ToPort", 8080,
                "SourceSecurityGroupId", Match.anyValue())));
        template.hasResourceProperties("AWS::EC2::SecurityGroupIngress", Match.objectLike(Map.of(
                "IpProtocol", "tcp", "FromPort", 443, "ToPort", 443,
                "SourceSecurityGroupId", Match.anyValue())));
        template.hasResourceProperties("AWS::EC2::SecurityGroupEgress", Match.objectLike(Map.of(
                "IpProtocol", "tcp", "FromPort", 8080, "ToPort", 8080)));
    }

    @Test
    void jarBucketIsPrivateTlsOnlyAndNamedInParameterStore() {
        template.hasResourceProperties("AWS::S3::Bucket", Match.objectLike(Map.of(
                "PublicAccessBlockConfiguration", Map.of(
                        "BlockPublicAcls", true, "BlockPublicPolicy", true,
                        "IgnorePublicAcls", true, "RestrictPublicBuckets", true))));
        template.hasResourceProperties("AWS::S3::BucketPolicy", Match.objectLike(Map.of(
                "PolicyDocument", Match.objectLike(Map.of(
                        "Statement", Match.arrayWith(List.of(Match.objectLike(Map.of(
                                "Effect", "Deny",
                                "Condition", Map.of("Bool", Map.of("aws:SecureTransport", "false")))))))))));
        template.hasResourceProperties("AWS::SSM::Parameter", Match.objectLike(Map.of(
                "Name", "/kl/catalogue/artifact-bucket", "Type", "String")));
    }

    @Test
    void instanceRoleCanUseSessionManagerReadTheJarAndCompleteTheLaunchHook() {
        template.hasResourceProperties("AWS::IAM::Role", Match.objectLike(Map.of(
                "RoleName", "kl-app-role",
                "ManagedPolicyArns", Match.anyValue())));
        String role = template.findResources("AWS::IAM::Role").toString();
        assertTrue(role.contains("AmazonSSMManagedInstanceCore"));
        assertTrue(role.contains("autoscaling:CompleteLifecycleAction"));
        assertTrue(role.contains("autoScalingGroupName/kl-catalogue-asg"));
        assertTrue(role.contains("kl-catalogue-*.jar"));
        template.hasResourceProperties("AWS::IAM::InstanceProfile", Match.objectLike(Map.of(
                "InstanceProfileName", "kl-app-role")));
        // The group, the launch template and the scaling policy are the lab's by-hand part.
        template.resourceCountIs("AWS::AutoScaling::AutoScalingGroup", 0);
        template.resourceCountIs("AWS::EC2::LaunchTemplate", 0);
    }

    @Test
    void cdkNagPassesWithJustifiedAcknowledgementsForBothCallerSettings() {
        for (String cidr : new String[] { null, "203.0.113.7/32" }) {
            App app = new App();
            new AsgBaseStack(app, "NagStack", StackProps.builder().build(), cidr);
            Validations.of(app).addPlugins(new AwsSolutionsChecks(app));
            // Policy validation runs during synthesis; an unacknowledged error makes synth() throw.
            assertDoesNotThrow(() -> app.synth());
        }
    }
}
