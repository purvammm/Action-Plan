package in.rasoirush.correlation.autoconfigure;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.List;

import in.rasoirush.correlation.CorrelationIdFilter;
import org.junit.jupiter.api.Test;

import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.test.context.runner.WebApplicationContextRunner;
import org.springframework.core.io.ClassPathResource;

/** Each test starts a tiny context with only this auto-configuration: milliseconds, no server. */
class CorrelationIdAutoConfigurationTest {

    private final WebApplicationContextRunner web = new WebApplicationContextRunner()
            .withConfiguration(AutoConfigurations.of(CorrelationIdAutoConfiguration.class));

    @Test
    void isListedInTheImportsFile() throws Exception {
        ClassPathResource imports = new ClassPathResource(
                "META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports");

        assertThat(imports.exists()).as("the imports file exists").isTrue();
        List<String> lines = imports.getContentAsString(StandardCharsets.UTF_8).lines().map(String::strip).toList();
        assertThat(lines).contains(CorrelationIdAutoConfiguration.class.getName());
    }

    @Test
    void registersTheFilterInAServletApplication() {
        this.web.run((context) -> assertThat(context).hasSingleBean(CorrelationIdFilter.class)
                .getBean(CorrelationIdFilter.class).extracting(CorrelationIdFilter::getHeaderName)
                .isEqualTo("X-Correlation-Id"));
    }

    @Test
    void takesTheHeaderNameFromProperties() {
        this.web.withPropertyValues("rasoi.correlation-id.header=X-Request-Id")
                .run((context) -> assertThat(context.getBean(CorrelationIdFilter.class).getHeaderName())
                        .isEqualTo("X-Request-Id"));
    }

    @Test
    void backsOffWhenTheApplicationDefinesItsOwnFilter() {
        this.web.withBean("gatewayCorrelationFilter", CorrelationIdFilter.class, () -> new CorrelationIdFilter("X-Trace"))
                .run((context) -> assertThat(context).hasSingleBean(CorrelationIdFilter.class)
                        .hasBean("gatewayCorrelationFilter"));
    }

    @Test
    void createsNothingWhenSwitchedOff() {
        this.web.withPropertyValues("rasoi.correlation-id.enabled=false")
                .run((context) -> assertThat(context).doesNotHaveBean(CorrelationIdFilter.class));
    }

    @Test
    void createsNothingOutsideAServletApplication() {
        new ApplicationContextRunner().withConfiguration(AutoConfigurations.of(CorrelationIdAutoConfiguration.class))
                .run((context) -> assertThat(context).doesNotHaveBean(CorrelationIdFilter.class));
    }
}
