package com.kiranaloop.cdk;

import io.github.cdklabs.cdknag.AwsSolutionsChecks;
import io.github.cdklabs.cdknag.NagPackProps;
import software.amazon.awscdk.App;
import software.amazon.awscdk.Environment;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Tags;
import software.amazon.awscdk.Validations;

/**
 * Entry point for the Module 4 base stack. Like every KiranaLoop CDK app it applies the course tags and
 * the cdk-nag AWS Solutions rule pack, so a synth fails if a rule is broken without a written reason.
 *
 * <pre>
 *   cdk deploy -c expires=2026-12-31 --parameters OriginVerifyValue=$(openssl rand -hex 16)
 * </pre>
 */
public final class KlApp {
    public static void main(final String[] args) {
        App app = new App();

        String lab = (String) app.getNode().tryGetContext("lab");
        String expires = (String) app.getNode().tryGetContext("expires");

        Environment env = Environment.builder()
                .account(System.getenv("CDK_DEFAULT_ACCOUNT"))
                .region(System.getenv().getOrDefault("CDK_DEFAULT_REGION", "ap-south-1"))
                .build();

        new EdgeBaseStack(app, "KlEdgeBase", StackProps.builder()
                .env(env)
                .description("KiranaLoop Module 4 lab base: kl-vpc, kl-alb with a Lambda target for /api/*, "
                        + "and the private storefront bucket")
                .build());

        Tags.of(app).add("project", "kiranaloop");
        Tags.of(app).add("owner", "purvam");
        Tags.of(app).add("lab", lab != null ? lab : "m04");
        if (expires != null) {
            Tags.of(app).add("expires", expires);
        }

        Validations.of(app).addPlugins(new AwsSolutionsChecks(app, NagPackProps.builder().verbose(true).build()));
        app.synth();
    }

    private KlApp() { }
}
