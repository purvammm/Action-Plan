package com.kiranaloop.cdk;

import io.github.cdklabs.cdknag.AwsSolutionsChecks;
import io.github.cdklabs.cdknag.NagPackProps;
import software.amazon.awscdk.App;
import software.amazon.awscdk.Environment;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Tags;
import software.amazon.awscdk.Validations;

/**
 * Entry point for the Module 7 base stack. Like every KiranaLoop CDK app it applies the course tags and the cdk-nag
 * AWS Solutions rule pack, so a synth fails if a rule is broken without a written reason.
 *
 * <pre>
 *   cdk deploy -c expires=2026-12-31
 * </pre>
 *
 * Context values: {@code expires} (the expires tag; the lab text sets it to the day after tomorrow).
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

        new DataBaseStack(app, "KlDataBase", StackProps.builder()
                .env(env)
                .description("KiranaLoop Module 7 lab base: kl-vpc with isolated app and data subnets, kl-db-subnets, "
                        + "kl-app-sg, kl-db-sg, kl-vpce-sg, Session Manager endpoints and the tunnel instance kl-db-tunnel")
                .build());

        Tags.of(app).add("project", "kiranaloop");
        Tags.of(app).add("owner", "purvam");
        Tags.of(app).add("lab", lab != null ? lab : "m07");
        if (expires != null) {
            Tags.of(app).add("expires", expires);
        }

        Validations.of(app).addPlugins(new AwsSolutionsChecks(app, NagPackProps.builder().verbose(true).build()));
        app.synth();
    }

    private KlApp() { }
}
