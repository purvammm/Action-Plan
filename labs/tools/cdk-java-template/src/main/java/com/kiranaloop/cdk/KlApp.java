package com.kiranaloop.cdk;

import io.github.cdklabs.cdknag.AwsSolutionsChecks;
import io.github.cdklabs.cdknag.NagPackProps;
import software.amazon.awscdk.App;
import software.amazon.awscdk.Environment;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Tags;
import software.amazon.awscdk.Validations;

/**
 * Entry point. Every KiranaLoop CDK app applies the course tags and the cdk-nag
 * AWS Solutions rule pack, so a synth fails if a rule is broken without a written reason.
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

        new TemplateStack(app, "KlTemplate", StackProps.builder().env(env).build());

        Tags.of(app).add("project", "kiranaloop");
        Tags.of(app).add("owner", "purvam");
        Tags.of(app).add("lab", lab != null ? lab : "template");
        if (expires != null) {
            Tags.of(app).add("expires", expires);
        }

        Validations.of(app).addPlugins(new AwsSolutionsChecks(app, NagPackProps.builder().verbose(true).build()));
        app.synth();
    }

    private KlApp() { }
}
