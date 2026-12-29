package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.logging.LoggingSystem;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.validation.autoconfigure.ValidationAutoConfiguration;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Configuration;

/** application.yaml and the validated settings, without a database or a web server. */
class ConfigurationTest {

    @Test
    void theProdGroupActivatesJsonLogsAndTheLargerPool() {
        // Only config data is processed: no auto-configuration, no logging reconfiguration.
        System.setProperty(LoggingSystem.SYSTEM_PROPERTY, LoggingSystem.NONE);
        try (ConfigurableApplicationContext context = new SpringApplicationBuilder(NoBeans.class)
                .web(WebApplicationType.NONE).profiles("prod").logStartupInfo(false)
                .run("--spring.main.banner-mode=off")) {
            assertThat(context.getEnvironment().getActiveProfiles()).containsExactly("prod", "json-logs", "pg-large-pool");
            assertThat(context.getEnvironment().getProperty("logging.structured.format.console")).isEqualTo("ecs");
            assertThat(context.getEnvironment().getProperty("spring.datasource.hikari.maximum-pool-size")).isEqualTo("20");
        }
        finally {
            System.clearProperty(LoggingSystem.SYSTEM_PROPERTY);
        }
    }

    @Test
    void aPageSizeOutOfRangeStopsStartUp() {
        new ApplicationContextRunner()
                .withConfiguration(AutoConfigurations.of(ValidationAutoConfiguration.class))
                .withUserConfiguration(SettingsOnly.class)
                .withPropertyValues("rasoi.catalogue.page-size=500")
                .run((context) -> assertThat(context).hasFailed().getFailure().rootCause()
                        .hasMessageContaining("rasoi.catalogue.page-size"));
    }

    @Test
    void thePageSizeDefaultsToTwenty() {
        new ApplicationContextRunner()
                .withConfiguration(AutoConfigurations.of(ValidationAutoConfiguration.class))
                .withUserConfiguration(SettingsOnly.class)
                .run((context) -> assertThat(context.getBean(CatalogueProperties.class).pageSize()).isEqualTo(20));
    }

    @Configuration(proxyBeanMethods = false)
    static class NoBeans {
    }

    @Configuration(proxyBeanMethods = false)
    @EnableConfigurationProperties(CatalogueProperties.class)
    static class SettingsOnly {
    }
}
