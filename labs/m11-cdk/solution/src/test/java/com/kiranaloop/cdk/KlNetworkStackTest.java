package com.kiranaloop.cdk;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import software.amazon.awscdk.assertions.Match;
import software.amazon.awscdk.assertions.Template;

/** KlNetwork: the Module 3 address plan, nothing billed by the hour, and no way out of the private subnets. */
class KlNetworkStackTest {
    private final Template template = Template.fromStack(TestApps.stacks(false).network());

    @Test
    void vpcFollowsTheModule3AddressPlan() {
        template.hasResourceProperties("AWS::EC2::VPC", Map.of("CidrBlock", "10.20.0.0/16", "EnableDnsHostnames", true));
        List<String> cidrs = template.findResources("AWS::EC2::Subnet").values().stream()
                .map(r -> (String) ((Map<?, ?>) ((Map<?, ?>) r).get("Properties")).get("CidrBlock"))
                .sorted().toList();
        assertEquals(List.of("10.20.0.0/24", "10.20.1.0/24", "10.20.10.0/24", "10.20.11.0/24", "10.20.20.0/24", "10.20.21.0/24"), cidrs);
        template.hasResourceProperties("AWS::EC2::Subnet", Map.of("CidrBlock", "10.20.10.0/24", "AvailabilityZone", "ap-south-1a",
                "Tags", Match.arrayWith(List.of(Map.of("Key", "Name", "Value", "kl-private-1a")))));
    }

    @Test
    void nothingInTheNetworkBillsByTheHour() {
        template.resourceCountIs("AWS::EC2::NatGateway", 0);
        template.resourceCountIs("AWS::EC2::EIP", 0);
        // Two endpoints, both of the free gateway type
        template.resourceCountIs("AWS::EC2::VPCEndpoint", 2);
        template.allResourcesProperties("AWS::EC2::VPCEndpoint", Map.of("VpcEndpointType", "Gateway"));
        // No subnet gives its instances a public IPv4 address (billed per hour)
        template.allResourcesProperties("AWS::EC2::Subnet", Map.of("MapPublicIpOnLaunch", false));
    }

    @Test
    void onlyThePublicSubnetsRouteToTheInternet() {
        // One default route per public subnet, to the internet gateway; the private and isolated tables have none
        template.resourceCountIs("AWS::EC2::Route", 2);
        template.allResourcesProperties("AWS::EC2::Route", Map.of(
                "DestinationCidrBlock", "0.0.0.0/0", "GatewayId", Match.objectLike(Map.of("Ref", Match.stringLikeRegexp("KlVpcIGW.*")))));
        // The gateway endpoints add their routes to the two private (app) route tables only
        template.allResourcesProperties("AWS::EC2::VPCEndpoint", Map.of("RouteTableIds", List.of(
                Map.of("Ref", Match.stringLikeRegexp("KlVpcprivateSubnet1RouteTable.*")),
                Map.of("Ref", Match.stringLikeRegexp("KlVpcprivateSubnet2RouteTable.*")))));
    }

    @Test
    void rejectedTrafficIsLoggedForAWeek() {
        template.hasResourceProperties("AWS::EC2::FlowLog", Map.of("TrafficType", "REJECT", "LogDestinationType", "cloud-watch-logs"));
        template.hasResourceProperties("AWS::Logs::LogGroup", Map.of("RetentionInDays", 7));
    }
}
