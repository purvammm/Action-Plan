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

class ContainersBaseStackTest {
    private static Template template;

    @BeforeAll
    static void synth() {
        App app = new App();
        template = Template.fromStack(new ContainersBaseStack(app, "TestStack", StackProps.builder().build(), "203.0.113.7/32"));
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
    void s3GatewayEndpointAllowsOnlyTheEcrLayerBucket() {
        Map<String, Map<String, Object>> endpoints = template.findResources("AWS::EC2::VPCEndpoint",
                Match.objectLike(Map.of("Properties", Match.objectLike(Map.of("VpcEndpointType", "Gateway")))));
        assertEquals(1, endpoints.size());
        String json = endpoints.values().iterator().next().toString();
        assertTrue(json.contains("-starport-layer-bucket/*"), "the policy must name the ECR layer bucket");
        assertTrue(json.contains("s3:GetObject"));
        assertTrue(json.contains("RouteTableIds"));
    }

    @Test
    void interfaceEndpointsForEcrAndLogsWithPrivateDnsInOneSubnet() {
        Map<String, Map<String, Object>> endpoints = template.findResources("AWS::EC2::VPCEndpoint",
                Match.objectLike(Map.of("Properties", Match.objectLike(Map.of(
                        "VpcEndpointType", "Interface", "PrivateDnsEnabled", true)))));
        assertEquals(3, endpoints.size(), "ecr.api, ecr.dkr and logs, and nothing else");
        String json = endpoints.toString();
        for (String service : List.of(".ecr.api", ".ecr.dkr", ".logs")) {
            assertTrue(json.contains(service), "missing interface endpoint " + service);
        }
        endpoints.values().forEach(e -> {
            @SuppressWarnings("unchecked")
            Map<String, Object> props = (Map<String, Object>) e.get("Properties");
            assertEquals(1, ((List<?>) props.get("SubnetIds")).size(), "each interface endpoint sits in one subnet");
        });
    }

    @Test
    void albForwardsToAnIpTargetGroupOnPort8080() {
        template.hasResourceProperties("AWS::ElasticLoadBalancingV2::LoadBalancer", Match.objectLike(Map.of(
                "Name", "kl-alb", "Scheme", "internet-facing")));
        template.hasResourceProperties("AWS::ElasticLoadBalancingV2::Listener", Match.objectLike(Map.of(
                "Port", 80, "Protocol", "HTTP",
                "DefaultActions", List.of(Match.objectLike(Map.of("Type", "forward"))))));
        template.hasResourceProperties("AWS::ElasticLoadBalancingV2::TargetGroup", Match.objectLike(Map.of(
                "Name", "kl-catalogue-tg",
                "TargetType", "ip",
                "Port", 8080,
                "HealthCheckPath", "/health",
                "HealthCheckIntervalSeconds", 10,
                "HealthyThresholdCount", 2,
                "UnhealthyThresholdCount", 2,
                "Matcher", Map.of("HttpCode", "200"),
                "TargetGroupAttributes", Match.arrayWith(List.of(Map.of(
                        "Key", "deregistration_delay.timeout_seconds", "Value", "30"))))));
    }

    @Test
    void securityGroupsChainCallersToAlbToTasksToEndpoints() {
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
    void logGroupKeepsTwoWeeksAndIsDeletedWithTheStack() {
        template.hasResource("AWS::Logs::LogGroup", Match.objectLike(Map.of(
                "Properties", Map.of("LogGroupName", "/ecs/kl-catalogue", "RetentionInDays", 14),
                "DeletionPolicy", "Delete")));
    }

    @Test
    void executionRoleIsTrustedByEcsTasksAndUsesTheManagedPolicy() {
        template.hasResourceProperties("AWS::IAM::Role", Match.objectLike(Map.of(
                "RoleName", "kl-ecs-execution-role",
                "AssumeRolePolicyDocument", Match.objectLike(Map.of(
                        "Statement", List.of(Match.objectLike(Map.of(
                                "Action", "sts:AssumeRole",
                                "Principal", Map.of("Service", "ecs-tasks.amazonaws.com")))))))));
        String role = template.findResources("AWS::IAM::Role").toString();
        assertTrue(role.contains("service-role/AmazonECSTaskExecutionRolePolicy"));
        // The repository, cluster, task definition and service are the lab's by-hand part.
        template.resourceCountIs("AWS::ECR::Repository", 0);
        template.resourceCountIs("AWS::ECS::Cluster", 0);
        template.resourceCountIs("AWS::ECS::TaskDefinition", 0);
        template.resourceCountIs("AWS::ECS::Service", 0);
    }

    @Test
    void cdkNagPassesWithJustifiedAcknowledgementsForBothCallerSettings() {
        for (String cidr : new String[] { null, "203.0.113.7/32" }) {
            App app = new App();
            new ContainersBaseStack(app, "NagStack", StackProps.builder().build(), cidr);
            Validations.of(app).addPlugins(new AwsSolutionsChecks(app));
            // Policy validation runs during synthesis; an unacknowledged error makes synth() throw.
            assertDoesNotThrow(() -> app.synth());
        }
    }
}
