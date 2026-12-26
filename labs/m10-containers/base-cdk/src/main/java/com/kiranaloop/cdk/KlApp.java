package com.kiranaloop.cdk;

import io.github.cdklabs.cdknag.AwsSolutionsChecks;
import io.github.cdklabs.cdknag.NagPackProps;
import software.amazon.awscdk.App;
import software.amazon.awscdk.Environment;
import software.amazon.awscdk.StackProps;
import software.amazon.awscdk.Tags;
import software.amazon.awscdk.Validations;

/**
 * Entry point for the Module 10 base stack. Like every KiranaLoop CDK app it applies the course tags and
 * the cdk-nag AWS Solutions rule pack, so a synth fails if a rule is broken without a written reason.
 *
 * <pre>
 *   cdk deploy -c expires=2026-12-31 -c allowedCidr="$(curl -s https://checkip.amazonaws.com)/32"
 * </pre>
 *
 * Context values: {@code expires} (the expires tag), {@code allowedCidr} (who may call kl-alb on port 80;
 * default 0.0.0.0/0, the whole internet).
 */
public final class KlApp {
    public static void main(final String[] args) {
        App app = new App();

        String lab = (String) app.getNode().tryGetContext("lab");
        String expires = (String) app.getNode().tryGetContext("expires");
        String allowedCidr = (String) app.getNode().tryGetContext("allowedCidr");

        Environment env = Environment.builder()
                .account(System.getenv("CDK_DEFAULT_ACCOUNT"))
                .region(System.getenv().getOrDefault("CDK_DEFAULT_REGION", "ap-south-1"))
                .build();

        new ContainersBaseStack(app, "KlContainersBase", StackProps.builder()
                .env(env)
                .description("KiranaLoop Module 10 lab base: kl-vpc with isolated app subnets and the ECR, S3 and "
                        + "CloudWatch Logs endpoints, kl-alb with the ip target group kl-catalogue-tg, the log group "
                        + "/ecs/kl-catalogue and the task execution role kl-ecs-execution-role")
                .build(), allowedCidr);

        Tags.of(app).add("project", "kiranaloop");
        Tags.of(app).add("owner", "purvam");
        Tags.of(app).add("lab", lab != null ? lab : "m10");
        if (expires != null) {
            Tags.of(app).add("expires", expires);
        }

        Validations.of(app).addPlugins(new AwsSolutionsChecks(app, NagPackProps.builder().verbose(true).build()));
        app.synth();
    }

    private KlApp() { }
}
