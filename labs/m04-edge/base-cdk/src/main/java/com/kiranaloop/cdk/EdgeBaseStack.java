package com.kiranaloop.cdk;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import software.amazon.awscdk.Acknowledgment;
import software.amazon.awscdk.Aws;
import software.amazon.awscdk.CfnOutput;
import software.amazon.awscdk.CfnParameter;
import software.amazon.awscdk.Duration;
import software.amazon.awscdk.Fn;
import software.amazon.awscdk.RemovalPolicy;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Validations;
import software.amazon.awscdk.services.ec2.IpAddresses;
import software.amazon.awscdk.services.ec2.Peer;
import software.amazon.awscdk.services.ec2.Port;
import software.amazon.awscdk.services.ec2.SecurityGroup;
import software.amazon.awscdk.services.ec2.SubnetConfiguration;
import software.amazon.awscdk.services.ec2.SubnetSelection;
import software.amazon.awscdk.services.ec2.SubnetType;
import software.amazon.awscdk.services.ec2.Vpc;
import software.amazon.awscdk.services.elasticloadbalancingv2.AddApplicationActionProps;
import software.amazon.awscdk.services.elasticloadbalancingv2.ApplicationListener;
import software.amazon.awscdk.services.elasticloadbalancingv2.ApplicationLoadBalancer;
import software.amazon.awscdk.services.elasticloadbalancingv2.ApplicationProtocol;
import software.amazon.awscdk.services.elasticloadbalancingv2.ApplicationTargetGroup;
import software.amazon.awscdk.services.elasticloadbalancingv2.BaseApplicationListenerProps;
import software.amazon.awscdk.services.elasticloadbalancingv2.FixedResponseOptions;
import software.amazon.awscdk.services.elasticloadbalancingv2.ListenerAction;
import software.amazon.awscdk.services.elasticloadbalancingv2.ListenerCondition;
import software.amazon.awscdk.services.elasticloadbalancingv2.TargetType;
import software.amazon.awscdk.services.elasticloadbalancingv2.targets.LambdaTarget;
import software.amazon.awscdk.services.iam.PolicyDocument;
import software.amazon.awscdk.services.iam.PolicyStatement;
import software.amazon.awscdk.services.iam.Role;
import software.amazon.awscdk.services.iam.ServicePrincipal;
import software.amazon.awscdk.services.lambda.Architecture;
import software.amazon.awscdk.services.lambda.Code;
import software.amazon.awscdk.services.lambda.Function;
import software.amazon.awscdk.services.lambda.Runtime;
import software.amazon.awscdk.services.logs.LogGroup;
import software.amazon.awscdk.services.logs.RetentionDays;
import software.amazon.awscdk.services.s3.BlockPublicAccess;
import software.amazon.awscdk.services.s3.Bucket;
import software.amazon.awscdk.services.s3.BucketEncryption;
import software.amazon.awscdk.services.s3.ObjectOwnership;
import software.amazon.awscdk.services.s3.deployment.BucketDeployment;
import software.amazon.awscdk.services.s3.deployment.CacheControl;
import software.amazon.awscdk.services.s3.deployment.Source;
import software.constructs.Construct;
import software.constructs.IConstruct;

/**
 * The part of the Module 4 lab that is not its topic, ready-made:
 * <ul>
 *   <li>kl-vpc 10.20.0.0/16 with one public subnet in each of two AZs and no NAT gateway;</li>
 *   <li>kl-alb, internet-facing, one HTTP listener on port 80 that answers 403 by default and forwards
 *       /api/* to the Lambda target kl-catalogue-fn only when the request carries the X-KL-Origin-Verify
 *       header with the value given at deploy time (CloudFront adds it; a direct caller does not know it);</li>
 *   <li>the private storefront bucket kl-storefront-&lt;suffix&gt; with the page in site/.</li>
 * </ul>
 * The learner builds the CloudFront distribution, its origin access control, the bucket policy and the
 * WAF web ACL by hand, so this stack creates no bucket policy and nothing in us-east-1.
 */
public class EdgeBaseStack extends Stack {
    /** Header that CloudFront adds to requests for the ALB origin. */
    public static final String ORIGIN_HEADER = "X-KL-Origin-Verify";

    private final Bucket storefront;
    private final ApplicationLoadBalancer alb;

    public EdgeBaseStack(final Construct scope, final String id, final StackProps props) {
        super(scope, id, props);

        // The shared value for X-KL-Origin-Verify. It is a deploy-time parameter so that it is never in the
        // repository: cdk deploy --parameters OriginVerifyValue=$(openssl rand -hex 16)
        CfnParameter originVerify = CfnParameter.Builder.create(this, "OriginVerifyValue")
                .type("String")
                .noEcho(true)
                .minLength(16)
                .maxLength(64)
                .allowedPattern("[A-Za-z0-9]+")
                .description("Value CloudFront sends in the X-KL-Origin-Verify header; kl-alb forwards /api/* only when it matches.")
                .build();

        // kl-vpc: two AZs, public subnets for the load balancer only. The Lambda target runs outside the VPC,
        // so nothing here needs a NAT gateway or an endpoint.
        Vpc vpc = Vpc.Builder.create(this, "KlVpc")
                .vpcName("kl-vpc")
                .ipAddresses(IpAddresses.cidr("10.20.0.0/16"))
                .maxAzs(2)
                .natGateways(0)
                .subnetConfiguration(List.of(SubnetConfiguration.builder()
                        .name("kl-public")
                        .subnetType(SubnetType.PUBLIC)
                        .cidrMask(24)
                        .mapPublicIpOnLaunch(false)
                        .build()))
                .build();
        Validations.of(vpc).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-VPC7")
                .reason("The lab VPC carries only load balancer traffic for one session; flow logs to CloudWatch Logs would add ingestion cost and nothing in this lab reads them.")
                .build());

        SecurityGroup albSg = SecurityGroup.Builder.create(this, "KlAlbSg")
                .vpc(vpc)
                .securityGroupName("kl-alb-sg")
                .description("kl-alb: HTTP 80 from CloudFront edge locations")
                .build();
        albSg.addIngressRule(Peer.anyIpv4(), Port.tcp(80), "CloudFront edge locations connect from many changing addresses");
        Validations.of(albSg).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-EC23")
                .reason("CloudFront reaches kl-alb from edge addresses that change. The listener answers 403 to any request without the X-KL-Origin-Verify value, so a direct caller gets nothing; production would also allow only the com.amazonaws.global.cloudfront.origin-facing managed prefix list.")
                .build());

        // kl-catalogue-fn: a small Python function that returns the catalogue as JSON. It writes only to its
        // own log group, which keeps logs for a week and is deleted with the stack.
        LogGroup fnLogs = LogGroup.Builder.create(this, "KlCatalogueFnLogs")
                .logGroupName("/aws/lambda/kl-catalogue-fn")
                .retention(RetentionDays.ONE_WEEK)
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();
        Role fnRole = Role.Builder.create(this, "KlCatalogueFnRole")
                .assumedBy(new ServicePrincipal("lambda.amazonaws.com"))
                .description("kl-catalogue-fn: write to its own log group, nothing else")
                .inlinePolicies(Map.of("write-own-logs", PolicyDocument.Builder.create()
                        .statements(List.of(PolicyStatement.Builder.create()
                                .actions(List.of("logs:CreateLogStream", "logs:PutLogEvents"))
                                .resources(List.of(fnLogs.getLogGroupArn()))
                                .build()))
                        .build()))
                .build();
        Function fn = Function.Builder.create(this, "KlCatalogueFn")
                .functionName("kl-catalogue-fn")
                .description("KiranaLoop catalogue API behind kl-alb (/api/*)")
                .runtime(Runtime.PYTHON_3_15)
                .architecture(Architecture.ARM_64)
                .handler("index.handler")
                .code(Code.fromInline(readFile("lambda/catalogue.py")))
                .memorySize(128)
                .timeout(Duration.seconds(5))
                .role(fnRole)
                .logGroup(fnLogs)
                .build();

        // kl-alb: one HTTP listener. CloudFront talks to it over HTTP because the lab has no domain of its own,
        // so there is no certificate that matches the load balancer's name (see the lab text).
        alb = ApplicationLoadBalancer.Builder.create(this, "KlAlb")
                .loadBalancerName("kl-alb")
                .vpc(vpc)
                .internetFacing(true)
                .securityGroup(albSg)
                .vpcSubnets(SubnetSelection.builder().subnetType(SubnetType.PUBLIC).build())
                .dropInvalidHeaderFields(true)
                .build();
        Validations.of(alb).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-ELB2")
                .reason("Access logs need a second bucket with a log delivery policy; this one-session lab reads the WAF metrics and sampled requests instead.")
                .build());
        ApplicationListener http = alb.addListener("Http", BaseApplicationListenerProps.builder()
                .port(80)
                .protocol(ApplicationProtocol.HTTP)
                .open(false)
                .defaultAction(ListenerAction.fixedResponse(403, FixedResponseOptions.builder()
                        .contentType("application/json")
                        .messageBody("{\"error\":\"Use the CloudFront address.\"}")
                        .build()))
                .build());
        ApplicationTargetGroup catalogueTg = ApplicationTargetGroup.Builder.create(this, "KlCatalogueTg")
                .targetGroupName("kl-catalogue-tg")
                .targetType(TargetType.LAMBDA)
                .targets(List.of(new LambdaTarget(fn)))
                .build();
        http.addAction("ApiFromCloudFront", AddApplicationActionProps.builder()
                .priority(10)
                .conditions(List.of(
                        ListenerCondition.pathPatterns(List.of("/api/*")),
                        ListenerCondition.httpHeader(ORIGIN_HEADER, List.of(originVerify.getValueAsString()))))
                .action(ListenerAction.forward(List.of(catalogueTg)))
                .build());

        // The private storefront bucket. The suffix is the first part of this stack's own ID, so the global
        // bucket name is unique without putting the account ID in it.
        String suffix = Fn.select(0, Fn.split("-", Fn.select(2, Fn.split("/", Aws.STACK_ID))));
        storefront = Bucket.Builder.create(this, "KlStorefront")
                .bucketName("kl-storefront-" + suffix)
                .blockPublicAccess(BlockPublicAccess.BLOCK_ALL)
                .objectOwnership(ObjectOwnership.BUCKET_OWNER_ENFORCED)
                .encryption(BucketEncryption.S3_MANAGED)
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();
        Validations.of(storefront).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-S1")
                .reason("The bucket lives for one session and is read only through CloudFront; server access logs would need a second bucket.")
                .build());
        Validations.of(storefront).acknowledge(Acknowledgment.builder()
                .id("AwsSolutions-S10")
                .reason("The bucket policy is the lab's by-hand part: build-edge.sh writes it with the OAC statement and an aws:SecureTransport deny statement, so the stack creates no policy that the learner's would overwrite.")
                .build());

        // The page, uploaded by the CDK-managed BucketDeployment custom resource (deleted with the stack).
        LogGroup deployLogs = LogGroup.Builder.create(this, "StorefrontDeployLogs")
                .retention(RetentionDays.ONE_WEEK)
                .removalPolicy(RemovalPolicy.DESTROY)
                .build();
        BucketDeployment.Builder.create(this, "StorefrontPage")
                .sources(List.of(Source.asset("site")))
                .destinationBucket(storefront)
                .cacheControl(List.of(CacheControl.maxAge(Duration.minutes(5))))
                .retainOnDelete(false)
                .logGroup(deployLogs)
                .build();
        // BucketDeployment runs a CDK-managed function (a singleton at stack level) that copies the page from
        // the CDK assets bucket. Its role and runtime come from aws-cdk-lib, so acknowledge them on that construct only.
        for (IConstruct child : getNode().getChildren()) {
            if (child.getNode().getId().startsWith("Custom::CDKBucketDeployment")) {
                Validations.of(child).acknowledge(Acknowledgment.builder()
                        .id("AwsSolutions-IAM4[Policy::arn:<AWS::Partition>:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole]")
                        .reason("The CDK-managed BucketDeployment function writes its logs with the AWSLambdaBasicExecutionRole managed policy.")
                        .build());
                Validations.of(child).acknowledge(Acknowledgment.builder()
                        .id("AwsSolutions-IAM5")
                        .reason("The CDK-managed BucketDeployment function gets the wildcard actions aws-cdk-lib generates (s3:GetObject*, s3:GetBucket*, s3:List*, s3:DeleteObject*, s3:Abort*), scoped to the CDK assets bucket and the storefront bucket.")
                        .build());
                Validations.of(child).acknowledge(Acknowledgment.builder()
                        .id("AwsSolutions-L1")
                        .reason("The runtime of the CDK-managed BucketDeployment function is set by the pinned aws-cdk-lib version, not by this app.")
                        .build());
            }
        }

        CfnOutput.Builder.create(this, "StorefrontBucket").value(storefront.getBucketName()).build();
        CfnOutput.Builder.create(this, "AlbDnsName").value(alb.getLoadBalancerDnsName()).build();
    }

    public Bucket getStorefront() {
        return storefront;
    }

    public ApplicationLoadBalancer getAlb() {
        return alb;
    }

    private static String readFile(final String path) {
        try {
            return Files.readString(Path.of(path));
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot read " + path + ": run cdk from the base-cdk folder", e);
        }
    }
}
