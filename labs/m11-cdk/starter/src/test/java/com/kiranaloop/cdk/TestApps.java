package com.kiranaloop.cdk;

import java.util.List;
import java.util.Map;
import software.amazon.awscdk.App;
import software.amazon.awscdk.AppProps;
import software.amazon.awscdk.Environment;

/** The app as KlApp builds it, for tests: in memory, no AWS account, no Maven build of the function. */
final class TestApps {
    static final String EXPIRES = "2026-12-28";
    static final Environment ENV = Environment.builder().region("ap-south-1").build();

    /** A new app. Bundling is skipped (aws:cdk:bundling-stacks = []), so mvn test never starts a nested build. */
    static App app() {
        return new App(AppProps.builder()
                .context(Map.of("aws:cdk:bundling-stacks", List.of(), "expires", EXPIRES))
                .build());
    }

    /** The four stacks with the course tags, as cdk synth builds them for the dev stage (or prod with keepData). */
    static KlStacks stacks(final boolean keepData) {
        App app = app();
        KlStacks stacks = KlApp.createStacks(app, ENV, keepData);
        KlApp.tagEverything(app, EXPIRES);
        return stacks;
    }

    private TestApps() { }
}
