package com.kiranaloop.cdk;

import io.github.cdklabs.cdknag.AwsSolutionsChecks;
import io.github.cdklabs.cdknag.NagPackProps;
import software.amazon.awscdk.App;
import software.amazon.awscdk.Environment;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Tags;
import software.amazon.awscdk.Validations;

/**
 * Entry point of the Module 12 lab base: the stack KlOrdersBase with the table kl-orders and the user pool
 * kl-store-users, the same base as in Module 8. The lab's scripts deploy the order path on top of it (the function,
 * the saga and the API), and the learner adds the topic of the lab by hand: logs, metrics, alarms, traces, a dashboard.
 * <pre>
 *   cdk deploy -c expires=2026-12-31
 * </pre>
 * Every resource gets the course tags, and the cdk-nag AWS Solutions rule pack fails the synth if a rule is broken
 * without a written reason.
 */
public final class KlApp {
    public static void main(final String[] args) {
        App app = new App();

        String expires = (String) app.getNode().tryGetContext("expires");

        Environment env = Environment.builder()
                .account(System.getenv("CDK_DEFAULT_ACCOUNT"))
                .region(System.getenv().getOrDefault("CDK_DEFAULT_REGION", "ap-south-1"))
                .build();

        new OrdersBaseStack(app, "KlOrdersBase", StackProps.builder()
                .env(env)
                .description("KiranaLoop Module 12 lab base: the table kl-orders (GSI1, sparse GSI2, TTL) and the user pool "
                        + "kl-store-users with its app client kl-store-app")
                .build());

        Tags.of(app).add("project", "kiranaloop");
        Tags.of(app).add("owner", "purvam");
        Tags.of(app).add("lab", "m12");
        if (expires != null) {
            Tags.of(app).add("expires", expires);
        }

        Validations.of(app).addPlugins(new AwsSolutionsChecks(app, NagPackProps.builder().verbose(true).build()));
        app.synth();
    }

    private KlApp() { }
}
