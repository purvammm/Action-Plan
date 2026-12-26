package com.kiranaloop.cdk;

import java.util.List;
import software.amazon.awscdk.CfnOutput;
import software.amazon.awscdk.RemovalPolicy;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Tags;
import software.amazon.awscdk.services.ec2.FlowLogDestination;
import software.amazon.awscdk.services.ec2.FlowLogOptions;
import software.amazon.awscdk.services.ec2.FlowLogTrafficType;
import software.amazon.awscdk.services.ec2.GatewayVpcEndpoint;
import software.amazon.awscdk.services.ec2.GatewayVpcEndpointAwsService;
import software.amazon.awscdk.services.ec2.GatewayVpcEndpointOptions;
import software.amazon.awscdk.services.ec2.ISubnet;
import software.amazon.awscdk.services.ec2.SubnetConfiguration;
import software.amazon.awscdk.services.ec2.SubnetSelection;
import software.amazon.awscdk.services.ec2.SubnetType;
import software.amazon.awscdk.services.ec2.Vpc;
import software.amazon.awscdk.services.logs.LogGroup;
import software.amazon.awscdk.services.logs.RetentionDays;
import software.constructs.Construct;

/**
 * KlNetwork: kl-vpc as Module 3 built it by hand. Public subnets route to the internet gateway; private (app) subnets
 * have only the local route and the two gateway endpoints; isolated (data) subnets have only the local route.
 * No NAT gateway and no interface endpoints, so nothing here bills by the hour. The Lambda functions of KlApi stay
 * outside the VPC: they call only AWS APIs, and inside it they would need a NAT gateway or interface endpoints.
 */
public class KlNetworkStack extends Stack {
    private final Vpc vpc;

    public KlNetworkStack(final Construct scope, final String id, final StackProps props) {
        super(scope, id, props);

        String region = getRegion();
        vpc = Vpc.Builder.create(this, "KlVpc")
                .vpcName("kl-vpc")
                .ipAddresses(new KlVpcPlan())
                .availabilityZones(List.of(region + "a", region + "b"))
                .natGateways(0)
                .enableDnsHostnames(true)
                .enableDnsSupport(true)
                .subnetConfiguration(List.of(
                        SubnetConfiguration.builder().name("public").subnetType(SubnetType.PUBLIC).cidrMask(24)
                                .mapPublicIpOnLaunch(false).build(),
                        SubnetConfiguration.builder().name("private").subnetType(SubnetType.PRIVATE_ISOLATED).cidrMask(24).build(),
                        SubnetConfiguration.builder().name("isolated").subnetType(SubnetType.PRIVATE_ISOLATED).cidrMask(24).build()))
                .build();
        name(vpc.getPublicSubnets(), "kl-public-1");
        name(vpc.selectSubnets(SubnetSelection.builder().subnetGroupName("private").build()).getSubnets(), "kl-private-1");
        name(vpc.selectSubnets(SubnetSelection.builder().subnetGroupName("isolated").build()).getSubnets(), "kl-isolated-1");

        // Gateway endpoints are free; only the private (app) subnets get the routes, as in Module 3.
        SubnetSelection app = SubnetSelection.builder().subnetGroupName("private").build();
        GatewayVpcEndpoint s3 = vpc.addGatewayEndpoint("S3Endpoint", GatewayVpcEndpointOptions.builder()
                .service(GatewayVpcEndpointAwsService.S3).subnets(List.of(app)).build());
        GatewayVpcEndpoint dynamodb = vpc.addGatewayEndpoint("DynamoDbEndpoint", GatewayVpcEndpointOptions.builder()
                .service(GatewayVpcEndpointAwsService.DYNAMODB).subnets(List.of(app)).build());
        Tags.of(s3).add("Name", "kl-vpce-s3");
        Tags.of(dynamodb).add("Name", "kl-vpce-dynamodb");

        // Rejected traffic only, kept a week. With no network interfaces in the VPC yet, it records (and bills) nothing.
        LogGroup flowLogs = LogGroup.Builder.create(this, "FlowLogs")
                .logGroupName("/kl/vpc/kl-vpc/flow-logs")
                .retention(RetentionDays.ONE_WEEK)
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();
        vpc.addFlowLog("RejectedTraffic", FlowLogOptions.builder()
                .destination(FlowLogDestination.toCloudWatchLogs(flowLogs))
                .trafficType(FlowLogTrafficType.REJECT)
                .build());

        CfnOutput.Builder.create(this, "VpcId").value(vpc.getVpcId()).build();
    }

    /** Names the subnets of one group the Module 3 way: kl-public-1a, kl-public-1b. */
    private static void name(final List<ISubnet> subnets, final String prefix) {
        for (ISubnet subnet : subnets) {
            String az = subnet.getAvailabilityZone();
            Tags.of(subnet).add("Name", prefix + az.substring(az.length() - 1));
        }
    }

    public Vpc getVpc() {
        return vpc;
    }
}
