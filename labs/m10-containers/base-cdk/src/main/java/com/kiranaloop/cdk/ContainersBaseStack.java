package com.kiranaloop.cdk;

import java.util.List;
import java.util.Map;
import software.amazon.awscdk.Acknowledgment;
import software.amazon.awscdk.Aws;
import software.amazon.awscdk.CfnOutput;
import software.amazon.awscdk.Duration;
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
import software.amazon.awscdk.services.iam.ManagedPolicy;
import software.amazon.awscdk.services.iam.PolicyStatement;
import software.amazon.awscdk.services.iam.Role;
import software.amazon.awscdk.services.iam.ServicePrincipal;
import software.amazon.awscdk.services.logs.LogGroup;
import software.amazon.awscdk.services.logs.RetentionDays;
import software.constructs.Construct;

/**
 * The part of the Module 10 lab that is not its topic, ready-made:
 * <ul>
 *   <li>kl-vpc 10.20.0.0/16 in two AZs: public subnets kl-public (10.20.0.0/24, 10.20.1.0/24) for the load
 *       balancer, isolated subnets kl-app (10.20.10.0/24, 10.20.11.0/24) for the tasks, no NAT gateway;</li>
 *   <li>the network path a Fargate task needs before its code runs: an S3 gateway endpoint on the app route tables
 *       whose policy allows only the bucket that holds ECR image layers, and interface endpoints for ecr.api,
 *       ecr.dkr and logs in the first app subnet only;</li>
 *   <li>kl-alb (internet-facing, HTTP 80) forwarding to kl-catalogue-tg (target type ip, HTTP 8080, /health), which
 *       is empty until the ECS service registers its tasks;</li>
 *   <li>the security groups kl-alb-sg, kl-app-sg (8080 from kl-alb-sg only) and kl-vpce-sg (443 from kl-app-sg);</li>
 *   <li>the log group /ecs/kl-catalogue (14 days) and the task execution role kl-ecs-execution-role.</li>
 * </ul>
 * The learner builds the ECR repository, the image, the task definition, the cluster and the service by hand.
 */
public class ContainersBaseStack extends Stack {
    /** Subnet group of the tasks; the lab scripts find the subnets by the aws-cdk:subnet-name tag. */
    public static final String APP_SUBNETS = "kl-app";
    public static final String PUBLIC_SUBNETS = "kl-public";
    public static final String LOG_GROUP = "/ecs/kl-catalogue";
    public static final String EXECUTION_ROLE = "kl-ecs-execution-role";

    private final Vpc vpc;
    private final SecurityGroup appSg;
    private final ApplicationTargetGroup targetGroup;
    private final Role executionRole;

    public ContainersBaseStack(final Construct scope, final String id, final StackProps props) {
        this(scope, id, props, null);
    }

    public ContainersBaseStack(final Construct scope, final String id, final StackProps props, final String allowedCidr) {
        super(scope, id, props);
        String callers = allowedCidr == null || allowedCidr.isBlank() ? "0.0.0.0/0" : allowedCidr.trim();

        // kl-vpc, as in Module 5. The two reserved groups create nothing; they keep 10.20.2.0-10.20.9.255 free so
        // that the app subnets get 10.20.10.0/24 and 10.20.11.0/24, the addresses lesson 10.1 uses.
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
                .reason("The lab VPC lives for one session; flow logs to CloudWatch Logs would add ingestion cost and nothing in this lab reads them. The service events, stopped-task reasons and target health are the evidence the lab uses.")
                .build());

        // Security groups: callers -> kl-alb-sg :80 -> kl-app-sg :8080; tasks -> kl-vpce-sg :443
        SecurityGroup albSg = SecurityGroup.Builder.create(this, "KlAlbSg")
                .vpc(vpc)
                .securityGroupName("kl-alb-sg")
                .description("kl-alb: HTTP 80 from the allowed callers, 8080 to the catalogue tasks")
                .allowAllOutbound(false)
                .build();
        albSg.addIngressRule(Peer.ipv4(callers), Port.tcp(80), "HTTP from " + callers);
        if ("0.0.0.0/0".equals(callers)) {
            Validations.of(albSg).acknowledge(Acknowledgment.builder()
                    .id("AwsSolutions-EC23")
                    .reason("Deployed without -c allowedCidr, kl-alb answers the whole internet on port 80 so that the probe works from any home or office address. The lab text deploys with your own /32 instead.")
                    .build());
        }
        // Outbound stays open: each task's network interface carries this group and must reach the interface endpoints
        // (443 to kl-vpce-sg) and S3 through the gateway endpoint, whose prefix list a rule here would have to name.
        appSg = SecurityGroup.Builder.create(this, "KlAppSg")
                .vpc(vpc)
                .securityGroupName("kl-app-sg")
                .description("kl-catalogue tasks: 8080 from kl-alb-sg only")
                .allowAllOutbound(true)
                .build();
        appSg.addIngressRule(albSg, Port.tcp(8080), "kl-catalogue requests and health checks from kl-alb");
        albSg.addEgressRule(appSg, Port.tcp(8080), "kl-alb to the catalogue tasks");
        SecurityGroup vpceSg = SecurityGroup.Builder.create(this, "KlVpceSg")
                .vpc(vpc)
                .securityGroupName("kl-vpce-sg")
                .description("Interface endpoints: HTTPS from the catalogue tasks")
                .allowAllOutbound(false)
                .build();
        vpceSg.addIngressRule(appSg, Port.tcp(443), "HTTPS from kl-app-sg");

        // No NAT gateway. ECR serves image layers from S3, so the free gateway endpoint carries the big part of every
        // image pull; its policy allows only the ECR layer bucket of this Region (the minimum the ECR User Guide gives).
        GatewayVpcEndpoint s3 = vpc.addGatewayEndpoint("S3Endpoint", GatewayVpcEndpointOptions.builder()
                .service(GatewayVpcEndpointAwsService.S3)
                .subnets(List.of(SubnetSelection.builder().subnetGroupName(APP_SUBNETS).build()))
                .build());
        s3.addToPolicy(PolicyStatement.Builder.create()
                .sid("EcrImageLayersOnly")
                .principals(List.of(new AnyPrincipal()))
                .actions(List.of("s3:GetObject"))
                .resources(List.of("arn:" + Aws.PARTITION + ":s3:::prod-" + Aws.REGION + "-starport-layer-bucket/*"))
                .build());
        // ecr.api (authentication, manifests), ecr.dkr (the registry; needs private DNS) and logs (the awslogs
        // driver). One AZ only, to cut the hourly endpoint cost of a lab: tasks in the other AZ reach these network
        // interfaces across the AZ boundary. Production puts each endpoint in every AZ it uses.
        ISubnet endpointSubnet = vpc.getIsolatedSubnets().get(0);
        Map<String, IInterfaceVpcEndpointService> services = Map.of(
                "EcrApiEndpoint", InterfaceVpcEndpointAwsService.ECR,
                "EcrDockerEndpoint", InterfaceVpcEndpointAwsService.ECR_DOCKER,
                "LogsEndpoint", InterfaceVpcEndpointAwsService.CLOUDWATCH_LOGS);
        services.forEach((name, service) -> vpc.addInterfaceEndpoint(name, InterfaceVpcEndpointOptions.builder()
                .service(service)
                .subnets(SubnetSelection.builder().subnets(List.of(endpointSubnet)).build())
                .securityGroups(List.of(vpceSg))
                .privateDnsEnabled(true)
                .open(false)
                .build()));

        // kl-alb and kl-catalogue-tg. Fargate tasks use awsvpc networking, so the targets are the tasks' private IP
        // addresses: target type ip, which cannot be changed later. The ECS service registers and deregisters them.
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
                .reason("Access logs need a second bucket with a log delivery policy; this one-session lab reads target health and the ECS service events instead.")
                .build());
        targetGroup = ApplicationTargetGroup.Builder.create(this, "KlCatalogueTg")
                .targetGroupName("kl-catalogue-tg")
                .vpc(vpc)
                .targetType(TargetType.IP)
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

        // The awslogs driver writes here; it does not create the group, so it must exist before the first task.
        LogGroup.Builder.create(this, "CatalogueLogs")
                .logGroupName(LOG_GROUP)
                .retention(RetentionDays.TWO_WEEKS)
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();

        // Used by ECS and the Fargate agent, never by the Java code: pull from ECR, create log streams, write logs.
        // The trust policy is the one the ECS Developer Guide gives for this role. The catalogue service calls no AWS
        // API, so the lab's task definition has no task role at all.
        executionRole = Role.Builder.create(this, "KlEcsExecutionRole")
                .roleName(EXECUTION_ROLE)
                .assumedBy(new ServicePrincipal("ecs-tasks.amazonaws.com"))
                .description("ECS task execution role for kl-catalogue: pull images from ECR and write logs to CloudWatch")
                .managedPolicies(List.of(ManagedPolicy.fromAwsManagedPolicyName("service-role/AmazonECSTaskExecutionRolePolicy")))
                .build();
        Validations.of(executionRole).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-IAM4[Policy::arn:<AWS::Partition>:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy]")
                .reason("AmazonECSTaskExecutionRolePolicy is the AWS managed policy that the ECS Developer Guide names for the task execution role; it allows only ECR image pulls and CloudWatch Logs writes, and AWS keeps it current.")
                .build());

        CfnOutput.Builder.create(this, "AlbDnsName").value(alb.getLoadBalancerDnsName()).build();
        CfnOutput.Builder.create(this, "TargetGroupArn").value(targetGroup.getTargetGroupArn()).build();
        CfnOutput.Builder.create(this, "ExecutionRoleArn").value(executionRole.getRoleArn()).build();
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

    public Role getExecutionRole() {
        return executionRole;
    }
}
