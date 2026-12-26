package com.kiranaloop.cdk;

import java.util.List;
import software.amazon.awscdk.Acknowledgment;
import software.amazon.awscdk.CfnOutput;
import software.amazon.awscdk.RemovalPolicy;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Validations;
import software.amazon.awscdk.services.ec2.AmazonLinux2023ImageSsmParameterProps;
import software.amazon.awscdk.services.ec2.AmazonLinuxCpuType;
import software.amazon.awscdk.services.ec2.BlockDevice;
import software.amazon.awscdk.services.ec2.BlockDeviceVolume;
import software.amazon.awscdk.services.ec2.EbsDeviceOptions;
import software.amazon.awscdk.services.ec2.EbsDeviceVolumeType;
import software.amazon.awscdk.services.ec2.ISubnet;
import software.amazon.awscdk.services.ec2.Instance;
import software.amazon.awscdk.services.ec2.InstanceClass;
import software.amazon.awscdk.services.ec2.InstanceSize;
import software.amazon.awscdk.services.ec2.InstanceType;
import software.amazon.awscdk.services.ec2.InterfaceVpcEndpointAwsService;
import software.amazon.awscdk.services.ec2.InterfaceVpcEndpointOptions;
import software.amazon.awscdk.services.ec2.IpAddresses;
import software.amazon.awscdk.services.ec2.MachineImage;
import software.amazon.awscdk.services.ec2.Port;
import software.amazon.awscdk.services.ec2.SecurityGroup;
import software.amazon.awscdk.services.ec2.SubnetConfiguration;
import software.amazon.awscdk.services.ec2.SubnetSelection;
import software.amazon.awscdk.services.ec2.SubnetType;
import software.amazon.awscdk.services.ec2.Vpc;
import software.amazon.awscdk.services.iam.ManagedPolicy;
import software.amazon.awscdk.services.iam.Role;
import software.amazon.awscdk.services.iam.ServicePrincipal;
import software.amazon.awscdk.services.rds.SubnetGroup;
import software.constructs.Construct;

/**
 * The part of the Module 7 lab that is not its topic, ready-made:
 * <ul>
 *   <li>kl-vpc 10.20.0.0/16 in ap-south-1a and ap-south-1b with isolated subnets only: kl-app (10.20.10.0/24,
 *       10.20.11.0/24) for the tunnel instance and kl-data (10.20.20.0/24, 10.20.21.0/24) for the databases. No
 *       internet gateway, no NAT gateway: nothing in this VPC can reach the internet or be reached from it;</li>
 *   <li>the DB subnet group kl-db-subnets over the two kl-data subnets, where you create kl-reporting by hand;</li>
 *   <li>the security groups kl-db-sg (PostgreSQL 5432 from kl-app-sg only), kl-app-sg (out to kl-db-sg on 5432
 *       and to the endpoints on 443, nothing else) and kl-vpce-sg (443 from kl-app-sg);</li>
 *   <li>interface endpoints for ssm and ssmmessages in the first kl-app subnet, so Session Manager works without
 *       internet access (Module 3);</li>
 *   <li>kl-db-tunnel, a t4g.micro with Amazon Linux 2023, no key pair, IMDSv2 only and an encrypted gp3 root volume,
 *       whose only job is to carry Session Manager port-forwarding sessions from your laptop to the databases.</li>
 * </ul>
 * The learner creates the database, its snapshot and the restored copy by hand with the CLI.
 */
public class DataBaseStack extends Stack {
    public static final String APP_SUBNETS = "kl-app";
    public static final String DATA_SUBNETS = "kl-data";
    public static final String DB_SUBNET_GROUP = "kl-db-subnets";

    private final Vpc vpc;
    private final SecurityGroup dbSg;
    private final Instance tunnel;

    public DataBaseStack(final Construct scope, final String id, final StackProps props) {
        super(scope, id, props);

        // kl-vpc. The reserved groups create nothing; they keep the address ranges in between free, so that the app
        // subnets get 10.20.10.0/24 and 10.20.11.0/24 and the data subnets 10.20.20.0/24 and 10.20.21.0/24, the
        // addresses of contract section 15 and lesson 7.1.
        vpc = Vpc.Builder.create(this, "KlVpc")
                .vpcName("kl-vpc")
                .ipAddresses(IpAddresses.cidr("10.20.0.0/16"))
                .availabilityZones(List.of(getRegion() + "a", getRegion() + "b"))
                .natGateways(0)
                .subnetConfiguration(List.of(
                        reserved("kl-spare-0", 22),
                        reserved("kl-spare-1", 24),
                        SubnetConfiguration.builder().name(APP_SUBNETS).subnetType(SubnetType.PRIVATE_ISOLATED).cidrMask(24).build(),
                        reserved("kl-spare-2", 23),
                        reserved("kl-spare-3", 23),
                        SubnetConfiguration.builder().name(DATA_SUBNETS).subnetType(SubnetType.PRIVATE_ISOLATED).cidrMask(24).build()))
                .build();
        Validations.of(vpc).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-VPC7")
                .reason("The lab VPC lives for one session and has no internet path; flow logs to CloudWatch Logs would add ingestion cost and nothing in this lab reads them.")
                .build());

        // Security groups: kl-app-sg -> kl-db-sg :5432, kl-app-sg -> kl-vpce-sg :443, nothing else in or out.
        SecurityGroup appSg = SecurityGroup.Builder.create(this, "KlAppSg")
                .vpc(vpc)
                .securityGroupName("kl-app-sg")
                .description("kl-db-tunnel: out to kl-db-sg on 5432 and to the endpoints on 443 only")
                .allowAllOutbound(false)
                .build();
        dbSg = SecurityGroup.Builder.create(this, "KlDbSg")
                .vpc(vpc)
                .securityGroupName("kl-db-sg")
                .description("kl-reporting and kl-reporting-restored: PostgreSQL 5432 from kl-app-sg only")
                .allowAllOutbound(false)
                .build();
        SecurityGroup vpceSg = SecurityGroup.Builder.create(this, "KlVpceSg")
                .vpc(vpc)
                .securityGroupName("kl-vpce-sg")
                .description("Session Manager endpoints: HTTPS 443 from kl-app-sg")
                .allowAllOutbound(false)
                .build();
        dbSg.addIngressRule(appSg, Port.tcp(5432), "PostgreSQL from kl-app-sg (the tunnel)");
        appSg.addEgressRule(dbSg, Port.tcp(5432), "PostgreSQL to the databases");
        vpceSg.addIngressRule(appSg, Port.tcp(443), "HTTPS from kl-app-sg");
        appSg.addEgressRule(vpceSg, Port.tcp(443), "HTTPS to the Session Manager endpoints");

        // Session Manager without internet access: ssm and ssmmessages (SSM Agent 3.3.40.0 and later no longer needs
        // ec2messages). One AZ only, which halves the hourly endpoint cost of a lab.
        ISubnet first = vpc.selectSubnets(SubnetSelection.builder().subnetGroupName(APP_SUBNETS).build()).getSubnets().get(0);
        vpc.addInterfaceEndpoint("SsmEndpoint", endpoint(InterfaceVpcEndpointAwsService.SSM, first, vpceSg));
        vpc.addInterfaceEndpoint("SsmMessagesEndpoint", endpoint(InterfaceVpcEndpointAwsService.SSM_MESSAGES, first, vpceSg));

        // kl-db-tunnel: Session Manager only, no key pair, nothing listening that anyone can reach.
        Role role = Role.Builder.create(this, "KlDbTunnelRole")
                .assumedBy(new ServicePrincipal("ec2.amazonaws.com"))
                .description("kl-db-tunnel: register with Systems Manager so that Session Manager can open port-forwarding sessions")
                .managedPolicies(List.of(ManagedPolicy.fromAwsManagedPolicyName("AmazonSSMManagedInstanceCore")))
                .build();
        Validations.of(role).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-IAM4[Policy::arn:<AWS::Partition>:iam::aws:policy/AmazonSSMManagedInstanceCore]")
                .reason("AmazonSSMManagedInstanceCore is the AWS managed policy for the SSM Agent; it lets the instance register and carry sessions, and nothing in this stack gives the role any data access.")
                .build());
        tunnel = Instance.Builder.create(this, "KlDbTunnel")
                .instanceName("kl-db-tunnel")
                .vpc(vpc)
                .vpcSubnets(SubnetSelection.builder().subnets(List.of(first)).build())
                .instanceType(InstanceType.of(InstanceClass.T4G, InstanceSize.MICRO))
                .machineImage(MachineImage.latestAmazonLinux2023(AmazonLinux2023ImageSsmParameterProps.builder()
                        .cpuType(AmazonLinuxCpuType.ARM_64).build()))
                .securityGroup(appSg)
                .role(role)
                .requireImdsv2(true)
                .associatePublicIpAddress(false)
                .blockDevices(List.of(BlockDevice.builder()
                        .deviceName("/dev/xvda")
                        .volume(BlockDeviceVolume.ebs(8, EbsDeviceOptions.builder()
                                .encrypted(true).volumeType(EbsDeviceVolumeType.GP3).deleteOnTermination(true).build()))
                        .build()))
                .build();
        Validations.of(tunnel).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-EC28")
                .reason("Detailed monitoring bills seven extra metrics per instance; the tunnel only forwards a few SQL sessions for half an hour.")
                .build());
        Validations.of(tunnel).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-EC29")
                .reason("The tunnel holds no data and cleanup.sh must delete it with the stack, so termination protection and an Auto Scaling group would only get in the way.")
                .build());

        // The DB subnet group the learner names in create-db-instance and restore-db-instance-from-db-snapshot.
        SubnetGroup subnets = SubnetGroup.Builder.create(this, "KlDbSubnets")
                .subnetGroupName(DB_SUBNET_GROUP)
                .description("KiranaLoop isolated data subnets (Module 7 lab)")
                .vpc(vpc)
                .vpcSubnets(SubnetSelection.builder().subnetGroupName(DATA_SUBNETS).build())
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();

        CfnOutput.Builder.create(this, "VpcId").value(vpc.getVpcId()).build();
        CfnOutput.Builder.create(this, "DbSubnetGroup").value(subnets.getSubnetGroupName()).build();
        CfnOutput.Builder.create(this, "DbSecurityGroup").value(dbSg.getSecurityGroupId()).build();
        CfnOutput.Builder.create(this, "TunnelInstance").value(tunnel.getInstanceId()).build();
    }

    private static SubnetConfiguration reserved(String name, int mask) {
        return SubnetConfiguration.builder().name(name).subnetType(SubnetType.PRIVATE_ISOLATED).cidrMask(mask).reserved(true).build();
    }

    private static InterfaceVpcEndpointOptions endpoint(InterfaceVpcEndpointAwsService service, ISubnet subnet, SecurityGroup sg) {
        return InterfaceVpcEndpointOptions.builder()
                .service(service)
                .subnets(SubnetSelection.builder().subnets(List.of(subnet)).build())
                .securityGroups(List.of(sg))
                .privateDnsEnabled(true)
                .open(false)
                .build();
    }

    public Vpc getVpc() {
        return vpc;
    }

    public SecurityGroup getDbSg() {
        return dbSg;
    }

    public Instance getTunnel() {
        return tunnel;
    }
}
