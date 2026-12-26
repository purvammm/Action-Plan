package com.kiranaloop.cdk;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import software.amazon.awscdk.App;
import software.amazon.awscdk.Stack;
import software.amazon.awscdk.assertions.Annotations;
import software.amazon.awscdk.assertions.Match;
import software.amazon.awscdk.assertions.Template;

/** The whole app: cdk-nag, the course tags, and a dev stage that cdk destroy --all can delete completely. */
class KlAppTest {
    @Test
    void cdkNagPassesWithJustifiedAcknowledgements() {
        App app = TestApps.app();
        KlApp.createStacks(app, TestApps.ENV, false);
        KlApp.tagEverything(app, TestApps.EXPIRES);
        KlApp.checkWithCdkNag(app);
        // Policy validation runs during synthesis; an error without an acknowledgement makes synth() throw.
        assertDoesNotThrow(() -> app.synth());
    }

    @Test
    void aSynthWithoutExpiresReportsEveryUntaggedResource() {
        App app = TestApps.app();
        KlStacks stacks = KlApp.createStacks(app, TestApps.ENV, false);
        KlApp.tagEverything(app, null);
        Annotations.fromStack(stacks.data()).hasError("*", Match.stringLikeRegexp("No expires tag.*"));
    }

    @Test
    void devStageRetainsNothingSoDestroyLeavesNoResourceBehind() {
        for (Stack stack : all(TestApps.stacks(false))) {
            List<String> retained = new ArrayList<>();
            resources(stack).forEach((id, resource) -> {
                if ("Retain".equals(resource.get("DeletionPolicy")) || "Retain".equals(resource.get("UpdateReplacePolicy"))) {
                    retained.add(id);
                }
            });
            assertEquals(List.of(), retained, stack.getStackName() + " retains resources in dev");
        }
    }

    @Test
    void everyLogGroupHasARetentionPeriodAndEveryResourceTheCourseTags() {
        for (Stack stack : all(TestApps.stacks(false))) {
            Template template = Template.fromStack(stack);
            if (!template.findResources("AWS::Logs::LogGroup").isEmpty()) {
                template.allResourcesProperties("AWS::Logs::LogGroup", Map.of("RetentionInDays", 7));
            }
            Annotations.fromStack(stack).hasNoError("*", Match.anyValue());
            for (String type : List.of("AWS::DynamoDB::Table", "AWS::SQS::Queue", "AWS::Lambda::Function", "AWS::EC2::VPC")) {
                if (template.findResources(type).isEmpty()) {
                    continue;
                }
                template.allResourcesProperties(type, Map.of("Tags", Match.arrayWith(List.of(
                        Map.of("Key", "expires", "Value", TestApps.EXPIRES), Map.of("Key", "lab", "Value", "m11"),
                        Map.of("Key", "owner", "Value", "purvam"), Map.of("Key", "project", "Value", "kiranaloop")))));
            }
        }
    }

    @Test
    void prodProtectsTheDataStackFromDeletion() {
        KlStacks prod = TestApps.stacks(true);
        assertTrue(prod.data().getTerminationProtection());
        assertTrue(!prod.api().getTerminationProtection() && !prod.async().getTerminationProtection());
    }

    private static List<Stack> all(final KlStacks s) {
        return List.of(s.network(), s.data(), s.api(), s.async());
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Map<String, Object>> resources(final Stack stack) {
        return (Map<String, Map<String, Object>>) ((Map<String, Object>) Template.fromStack(stack).toJSON()).get("Resources");
    }
}
