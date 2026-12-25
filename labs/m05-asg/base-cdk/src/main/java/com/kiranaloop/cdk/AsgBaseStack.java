package com.kiranaloop.cdk;

import java.util.List;
import java.util.Map;
import software.amazon.awscdk.Acknowledgment;
import software.amazon.awscdk.Aws;
import software.amazon.awscdk.CfnOutput;
import software.amazon.awscdk.Duration;
import software.amazon.awscdk.Fn;
import software.amazon.awscdk.RemovalPolicy;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Validations;
import software.amazon.awscdk.services.ec2.GatewayVpcEndpoint;
import software.amazon.awscdk.services.ec2.GatewayVpcEndpointAwsService;
import software.amazon.awscdk.services.ec2.GatewayVpcEndpointOptions;
import software.amazon.awscdk.services.ec2.IInterfaceVpcEndpointService;
import software.amazon.awscdk.services.ec2.ISubnet;
import software.amazon.awscdk.services.ec2.InterfaceVpcEndpointAwsService;
import software.amazon.awscdk.services.ec2.InterfaceVpcEndpointOptions;
import software.amazon.awscdk.services.ec2.IpAddresses;
import software.amazon.awscdk.services.ec2.Peer;
import software.amazon.awscdk.services.ec2.Port;
import software.amazon.awscdk.services.ec2.SecurityGroup;
import software.amazon.awscdk.services.ec2.SubnetConfiguration;
import software.amazon.awscdk.services.ec2.SubnetSelection;
import software.amazon.awscdk.services.ec2.SubnetType;
import software.amazon.awscdk.services.ec2.Vpc;
import software.amazon.awscdk.services.elasticloadbalancingv2.ApplicationLoadBalancer;
import software.amazon.awscdk.services.elasticloadbalancingv2.ApplicationProtocol;
import software.amazon.awscdk.services.elasticloadbalancingv2.ApplicationTargetGroup;
import software.amazon.awscdk.services.elasticloadbalancingv2.BaseApplicationListenerProps;
import software.amazon.awscdk.services.elasticloadbalancingv2.HealthCheck;
import software.amazon.awscdk.services.elasticloadbalancingv2.Protocol;
import software.amazon.awscdk.services.elasticloadbalancingv2.TargetType;
import software.amazon.awscdk.services.iam.AnyPrincipal;
import software.amazon.awscdk.services.iam.InstanceProfile;
import software.amazon.awscdk.services.iam.ManagedPolicy;
import software.amazon.awscdk.services.iam.PolicyDocument;
import software.amazon.awscdk.services.iam.PolicyStatement;
import software.amazon.awscdk.services.iam.Role;
import software.amazon.awscdk.services.iam.ServicePrincipal;
import software.amazon.awscdk.services.s3.BlockPublicAccess;
import software.amazon.awscdk.services.s3.Bucket;
import software.amazon.awscdk.services.s3.BucketEncryption;
import software.amazon.awscdk.services.s3.ObjectOwnership;
import software.amazon.awscdk.services.ssm.StringParameter;
import software.constructs.Construct;

/**
 * The part of the Module 5 lab that is not its topic, ready-made:
 * <ul>
 *   <li>kl-vpc 10.20.0.0/16 in two AZs: public subnets kl-public (10.20.0.0/24, 10.20.1.0/24) for the load
 *       balancer, isolated subnets kl-app (10.20.10.0/24, 10.20.11.0/24) for the instances, no NAT gateway;</li>
 *   <li>an S3 gateway endpoint on the app route tables whose policy allows only the AL2023 package repositories
 *       of this Region and the JAR bucket, and interface endpoints for ssm, ssmmessages and autoscaling in the
 *       first app subnet only (Parameter Store, Session Manager and the launch lifecycle hook);</li>
 *   <li>kl-alb (internet-facing, HTTP 80) forwarding to kl-catalogue-tg (instance targets, HTTP 8080, /health);</li>
 *   <li>the security groups kl-alb-sg, kl-app-sg (8080 from kl-alb-sg only) and kl-vpce-sg (443 from kl-app-sg);</li>
 *   <li>the JAR bucket kl-artifacts-&lt;suffix&gt;, its name in the parameter /kl/catalogue/artifact-bucket, and the
 *       instance role and instance profile kl-app-role.</li>
 * </ul>
 * The learner builds the launch template, the Auto Scaling group, its scaling policy and the instance refresh by hand.
 */
public class AsgBaseStack extends Stack {
    /** Subnet group of the instances; the lab scripts find the subnets by the aws-cdk:subnet-name tag. */
    public static final String APP_SUBNETS = "kl-app";
    public static final String PUBLIC_SUBNETS = "kl-public";
    /** The group the learner creates by hand; the role may complete lifecycle actions for this name only. */
    public static final String ASG_NAME = "kl-catalogue-asg";
    public static final String ARTIFACT_PARAMETER = "/kl/catalogue/artifact-bucket";

    private final Vpc vpc;
    private final SecurityGroup appSg;
    private final ApplicationTargetGroup targetGroup;
    private final Bucket artifacts;

    public AsgBaseStack(final Construct scope, final String id, final StackProps props) {
        this(scope, id, props, null);
    }

    public AsgBaseStack(final Construct scope, final String id, final StackProps props, final String allowedCidr) {
        super(scope, id, props);
        String callers = allowedCidr == null || allowedCidr.isBlank() ? "0.0.0.0/0" : allowedCidr.trim();

        // kl-vpc. The two reserved groups create nothing; they keep 10.20.2.0-10.20.9.255 free so that the app
        // subnets get 10.20.10.0/24 and 10.20.11.0/24, the addresses lesson 5.4 uses.
        vpc = Vpc.Builder.create(this, "KlVpc")
                .vpcName("kl-vpc")
                .ipAddresses(IpAddresses.cidr("10.20.0.0/16"))
                .maxAzs(2)
                .natGateways(0)
                .subnetConfiguration(List.of(
                        SubnetConfiguration.builder().name(PUBLIC_SUBNETS).subnetType(SubnetType.PUBLIC)
                                .cidrMask(24).mapPublicIpOnLaunch(false).build(),
                        SubnetConfiguration.builder().name("kl-spare-1").subnetType(SubnetType.PRIVATE_ISOLATED)
                                .cidrMask(23).reserved(true).build(),
                        SubnetConfiguration.builder().name("kl-spare-2").subnetType(SubnetType.PRIVATE_ISOLATED)
                                .cidrMask(23).reserved(true).build(),
                        SubnetConfiguration.builder().name(APP_SUBNETS).subnetType(SubnetType.PRIVATE_ISOLATED)
                                .cidrMask(24).build()))
                .build();
        Validations.of(vpc).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-VPC7")
                .reason("The lab VPC lives for one session; flow logs to CloudWatch Logs would add ingestion cost and nothing in this lab reads them. The checkpoint practical uses target health, route tables and Reachability Analyzer instead.")
                .build());

        // Security groups: callers -> kl-alb-sg :80 -> kl-app-sg :8080 -> kl-vpce-sg :443
        SecurityGroup albSg = SecurityGroup.Builder.create(this, "KlAlbSg")
                .vpc(vpc)
                .securityGroupName("kl-alb-sg")
                .description("kl-alb: HTTP 80 from the allowed callers, 8080 to the catalogue instances")
                .allowAllOutbound(false)
                .build();
        albSg.addIngressRule(Peer.ipv4(callers), Port.tcp(80), "HTTP from " + callers);
        if ("0.0.0.0/0".equals(callers)) {
            Validations.of(albSg).acknowledge(Acknowledgment.builder()
                    .id("AwsSolutions-EC23")
                    .reason("Deployed without -c allowedCidr, kl-alb answers the whole internet on port 80 so that the load test works from any home or office address. The lab text deploys with your own /32 instead.")
                    .build());
        }
        appSg = SecurityGroup.Builder.create(this, "KlAppSg")
                .vpc(vpc)
                .securityGroupName("kl-app-sg")
                .description("kl-catalogue instances: 8080 from kl-alb-sg only")
                .allowAllOutbound(true)
                .build();
        appSg.addIngressRule(albSg, Port.tcp(8080), "kl-catalogue requests and health checks from kl-alb");
        albSg.addEgressRule(appSg, Port.tcp(8080), "kl-alb to the catalogue instances");
        SecurityGroup vpceSg = SecurityGroup.Builder.create(this, "KlVpceSg")
                .vpc(vpc)
                .securityGroupName("kl-vpce-sg")
                .description("Interface endpoints: HTTPS from the catalogue instances")
                .allowAllOutbound(false)
                .build();
        vpceSg.addIngressRule(appSg, Port.tcp(443), "HTTPS from kl-app-sg");

        // The JAR bucket. The suffix is the first part of this stack's own ID, so the global name is unique without
        // the account ID in it. The user data finds the name in Parameter Store.
        String suffix = Fn.select(0, Fn.split("-", Fn.select(2, Fn.split("/", Aws.STACK_ID))));
        artifacts = Bucket.Builder.create(this, "KlArtifacts")
                .bucketName("kl-artifacts-" + suffix)
                .blockPublicAccess(BlockPublicAccess.BLOCK_ALL)
                .objectOwnership(ObjectOwnership.BUCKET_OWNER_ENFORCED)
                .encryption(BucketEncryption.S3_MANAGED)
                .enforceSsl(true)
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();
        Validations.of(artifacts).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-S1")
                .reason("The bucket holds two copies of one JAR for one session; server access logs would need a second bucket and nothing in the lab reads them.")
                .build());
        StringParameter.Builder.create(this, "ArtifactBucketParameter")
                .parameterName(ARTIFACT_PARAMETER)
                .stringValue(artifacts.getBucketName())
                .description("Bucket with the kl-catalogue JARs; the launch template's user data reads it at boot")
                .build();

        // No NAT gateway: S3 (packages and the JAR) through a free gateway endpoint, the AWS APIs the instances call
        // through interface endpoints. AL2023 on EC2 reads its repositories from the S3 bucket
        // al2023-repos-<region>-de612dc2 in its own Region, so the gateway endpoint is enough for dnf.
        GatewayVpcEndpoint s3 = vpc.addGatewayEndpoint("S3Endpoint", GatewayVpcEndpointOptions.builder()
                .service(GatewayVpcEndpointAwsService.S3)
                .subnets(List.of(SubnetSelection.builder().subnetGroupName(APP_SUBNETS).build()))
                .build());
        s3.addToPolicy(PolicyStatement.Builder.create()
                .sid("PackagesAndTheJarOnly")
                .principals(List.of(new AnyPrincipal()))
                .actions(List.of("s3:GetObject"))
                .resources(List.of(
                        "arn:" + Aws.PARTITION + ":s3:::al2023-repos-" + Aws.REGION + "-de612dc2/*",
                        artifacts.arnForObjects("*")))
                .build());
        // One AZ only, to halve the hourly endpoint cost of a lab: the instances in the other AZ reach these network
        // interfaces across the AZ boundary. Production puts each endpoint in every AZ it uses.
        ISubnet endpointSubnet = vpc.getIsolatedSubnets().get(0);
        Map<String, IInterfaceVpcEndpointService> services = Map.of(
                "SsmEndpoint", InterfaceVpcEndpointAwsService.SSM,
                "SsmMessagesEndpoint", InterfaceVpcEndpointAwsService.SSM_MESSAGES,
                "AutoScalingEndpoint", InterfaceVpcEndpointAwsService.AUTOSCALING);
        services.forEach((name, service) -> vpc.addInterfaceEndpoint(name, InterfaceVpcEndpointOptions.builder()
                .service(service)
                .subnets(SubnetSelection.builder().subnets(List.of(endpointSubnet)).build())
                .securityGroups(List.of(vpceSg))
                .privateDnsEnabled(true)
                .open(false)
                .build()));

        // kl-alb and kl-catalogue-tg. The Auto Scaling group you create registers its instances in the target group.
        ApplicationLoadBalancer alb = ApplicationLoadBalancer.Builder.create(this, "KlAlb")
                .loadBalancerName("kl-alb")
                .vpc(vpc)
                .internetFacing(true)
                .securityGroup(albSg)
                .vpcSubnets(SubnetSelection.builder().subnetGroupName(PUBLIC_SUBNETS).build())
                .dropInvalidHeaderFields(true)
                .build();
        Validations.of(alb).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-ELB2")
                .reason("Access logs need a second bucket with a log delivery policy; this one-session lab reads the AWS/ApplicationELB metrics in CloudWatch instead (verify.sh checks the 5xx counts during the instance refresh).")
                .build());
        targetGroup = ApplicationTargetGroup.Builder.create(this, "KlCatalogueTg")
                .targetGroupName("kl-catalogue-tg")
                .vpc(vpc)
                .targetType(TargetType.INSTANCE)
                .protocol(ApplicationProtocol.HTTP)
                .port(8080)
                .deregistrationDelay(Duration.seconds(30))
                .healthCheck(HealthCheck.builder()
                        .enabled(true)
                        .protocol(Protocol.HTTP)
                        .port("traffic-port")
                        .path("/health")
                        .interval(Duration.seconds(10))
                        .timeout(Duration.seconds(5))
                        .healthyThresholdCount(2)
                        .unhealthyThresholdCount(2)
                        .healthyHttpCodes("200")
                        .build())
                .build();
        alb.addListener("Http", BaseApplicationListenerProps.builder()
                .port(80)
                .protocol(ApplicationProtocol.HTTP)
                .open(false)
                .defaultTargetGroups(List.of(targetGroup))
                .build());

        // kl-app-role: Session Manager (and Parameter Store reads) through the AWS managed policy, plus the two calls the
        // user data makes that the managed policy does not cover.
        Role appRole = Role.Builder.create(this, "KlAppRole")
                .roleName("kl-app-role")
                .assumedBy(new ServicePrincipal("ec2.amazonaws.com"))
                .description("kl-catalogue instances: Session Manager, read the JAR, report ready to Auto Scaling")
                .managedPolicies(List.of(ManagedPolicy.fromAwsManagedPolicyName("AmazonSSMManagedInstanceCore")))
                .inlinePolicies(Map.of("kl-catalogue-boot", PolicyDocument.Builder.create()
                        .statements(List.of(
                                PolicyStatement.Builder.create()
                                        .sid("ReadTheJar")
                                        .actions(List.of("s3:GetObject"))
                                        .resources(List.of(artifacts.arnForObjects("kl-catalogue-*.jar")))
                                        .build(),
                                PolicyStatement.Builder.create()
                                        .sid("ReportReady")
                                        .actions(List.of("autoscaling:CompleteLifecycleAction"))
                                        .resources(List.of("arn:" + Aws.PARTITION + ":autoscaling:" + Aws.REGION + ":"
                                                + Aws.ACCOUNT_ID + ":autoScalingGroup:*:autoScalingGroupName/" + ASG_NAME))
                                        .build()))
                        .build()))
                .build();
        Validations.of(appRole).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-IAM4[Policy::arn:<AWS::Partition>:iam::aws:policy/AmazonSSMManagedInstanceCore]")
                .reason("AmazonSSMManagedInstanceCore is the AWS managed policy that Session Manager documents for instances; AWS keeps it current as the agent changes.")
                .build());
        Validations.of(appRole).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-IAM5")
                .reason("Two scoped wildcards: the JAR objects kl-catalogue-*.jar in the lab bucket, and the group's ARN, whose UUID exists only after you create kl-catalogue-asg by hand; the name part pins it to that group.")
                .build());
        InstanceProfile.Builder.create(this, "KlAppProfile")
                .instanceProfileName("kl-app-role")
                .role(appRole)
                .build();

        CfnOutput.Builder.create(this, "AlbDnsName").value(alb.getLoadBalancerDnsName()).build();
        CfnOutput.Builder.create(this, "ArtifactBucket").value(artifacts.getBucketName()).build();
        CfnOutput.Builder.create(this, "TargetGroupArn").value(targetGroup.getTargetGroupArn()).build();
    }

    public Vpc getVpc() {
        return vpc;
    }

    public SecurityGroup getAppSg() {
        return appSg;
    }

    public ApplicationTargetGroup getTargetGroup() {
        return targetGroup;
    }

    public Bucket getArtifacts() {
        return artifacts;
    }
}
