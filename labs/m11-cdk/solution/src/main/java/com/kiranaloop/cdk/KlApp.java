package com.kiranaloop.cdk;

import io.github.cdklabs.cdknag.AwsSolutionsChecks;
import io.github.cdklabs.cdknag.NagPackProps;
import software.amazon.awscdk.App;
import software.amazon.awscdk.AspectOptions;
import software.amazon.awscdk.AspectPriority;
import software.amazon.awscdk.Aspects;
import software.amazon.awscdk.Environment;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Tags;
import software.amazon.awscdk.Validations;

/**
 * The KiranaLoop platform as one CDK app (Module 11 lab): four stacks, wired with typed props.
 * <pre>
 *   KlNetwork  kl-vpc: two AZs, public, private and isolated subnets, S3 and DynamoDB gateway endpoints, no NAT
 *   KlData     kl-orders (GSI1, sparse GSI2, PITR, TTL, stream) and the user pool kl-store-users
 *   KlApi      kl-orders-api with its JWT authorizer, kl-place-order (Java 25, SnapStart), kl-order-saga
 *   KlAsync    kl-orders-bus, its archive, and the inventory, notifications and analytics queues with DLQs
 * </pre>
 * Context: {@code expires} (in cdk.json, or {@code -c expires=YYYY-MM-DD}) and {@code -c stage=prod}, which keeps the
 * table and the user pool when a stack is deleted.
 */
public final class KlApp {
    public static void main(final String[] args) {
        App app = new App();
        boolean keepData = "prod".equals(app.getNode().tryGetContext("stage"));
        String expires = (String) app.getNode().tryGetContext("expires");

        // The Region is pinned; the account comes from the credentials at deploy time. With no account in the
        // environment the app needs no lookups, so the pipeline's build job (no AWS access) and your laptop
        // synthesise exactly the same templates.
        Environment env = Environment.builder()
                .region(System.getenv().getOrDefault("CDK_DEFAULT_REGION", "ap-south-1"))
                .build();

        createStacks(app, env, keepData);
        tagEverything(app, expires);
        checkWithCdkNag(app);
        app.synth();
    }

    /** Creates the four stacks. References flow one way: from KlData (changes rarely) to KlApi and KlAsync. */
    static KlStacks createStacks(final App app, final Environment env, final boolean keepData) {
        KlNetworkStack network = new KlNetworkStack(app, "KlNetwork", props(env,
                "KiranaLoop network (Module 11): kl-vpc with public, private and isolated subnets in two AZs, "
                        + "S3 and DynamoDB gateway endpoints, no NAT gateway", false));
        KlDataStack data = new KlDataStack(app, "KlData", props(env,
                "KiranaLoop data (Module 11): the single table kl-orders and the user pool kl-store-users", keepData),
                keepData);
        KlApiStack api = new KlApiStack(app, "KlApi", new KlApiProps(props(env,
                "KiranaLoop order API (Module 11): kl-orders-api, kl-place-order and kl-order-saga", false),
                data.getOrders(), data.getStoreUsers(), data.getStoreApp()));
        KlAsyncStack async = new KlAsyncStack(app, "KlAsync", new KlAsyncProps(props(env,
                "KiranaLoop events (Module 11): kl-orders-bus, kl-orders-archive and one queue per consumer", false),
                data.getOrders(), keepData));
        return new KlStacks(network, data, api, async);
    }

    /** The course tags on every resource, as aspects, and the check that the expires tag is there. */
    static void tagEverything(final App app, final String expires) {
        Tags.of(app).add("project", "kiranaloop");
        Tags.of(app).add("owner", "purvam");
        Tags.of(app).add("lab", "m11");
        if (expires != null && !expires.isBlank()) {
            Tags.of(app).add("expires", expires);
        }
        // A check, not a change: READONLY priority runs it after every aspect that changes the tree, tags included.
        Aspects.of(app).add(new RequireExpiresTag(), AspectOptions.builder().priority(AspectPriority.READONLY).build());
    }

    /** The cdk-nag AWS Solutions rule pack: an error without a written acknowledgement fails the synth. */
    static void checkWithCdkNag(final App app) {
        Validations.of(app).addPlugins(new AwsSolutionsChecks(app, NagPackProps.builder().verbose(true).build()));
    }

    private static StackProps props(final Environment env, final String description, final boolean protect) {
        return StackProps.builder().env(env).description(description).terminationProtection(protect).build();
    }

    private KlApp() { }
}
