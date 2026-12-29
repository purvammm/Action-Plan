package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.validation.autoconfigure.ValidationAutoConfiguration;
import org.springframework.context.annotation.Configuration;

/** Secrets: the PaySetu key lives outside the repository, and nothing starts without it. */
class SecretsTest {

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withConfiguration(AutoConfigurations.of(ValidationAutoConfiguration.class))
            .withUserConfiguration(PaySetuConfig.class)
            .withPropertyValues("paysetu.merchant-id=RASOIRUSH-PNQ");

    @Test
    void theSigningKeyComesFromTheEnvironmentOnly() throws Exception {
        assertThat(Files.readAllLines(Path.of("src/main/resources/application.properties")))
                .as("application.properties").contains("paysetu.signing-key=${PAYSETU_SIGNING_KEY}");
    }

    /** Boot binds a placeholder it cannot resolve as literal text: "${...}" must not pass as a key. */
    @Test
    void startUpFailsWhenTheVariableIsMissing() {
        runner.withPropertyValues("paysetu.signing-key=${A_VARIABLE_THAT_IS_NOT_SET}")
                .run(context -> assertThat(context).as("a context whose signing key variable is not set").hasFailed());
    }

    @Test
    void startUpFailsWithABlankKey() {
        runner.withPropertyValues("paysetu.signing-key= ")
                .run(context -> assertThat(context).as("a context with a blank PaySetu signing key").hasFailed());
    }

    @Configuration(proxyBeanMethods = false)
    @EnableConfigurationProperties(PaySetuProperties.class)
    static class PaySetuConfig {
    }
}
