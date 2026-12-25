package in.rasoirush.paysetu.autoconfigure;

import static org.assertj.core.api.Assertions.assertThat;

import in.rasoirush.paysetu.HttpPaySetuClient;
import in.rasoirush.paysetu.PaySetuClient;
import io.micrometer.core.instrument.MeterRegistry;
import org.junit.jupiter.api.Test;

import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.micrometer.metrics.autoconfigure.CompositeMeterRegistryAutoConfiguration;
import org.springframework.boot.micrometer.metrics.autoconfigure.MetricsAutoConfiguration;
import org.springframework.boot.micrometer.metrics.autoconfigure.export.simple.SimpleMetricsExportAutoConfiguration;
import org.springframework.boot.test.context.FilteredClassLoader;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

class PaySetuAutoConfigurationTest {

    // A small context per test: only the auto-configuration under test, no application.
    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withConfiguration(AutoConfigurations.of(PaySetuAutoConfiguration.class))
            .withPropertyValues("rasoi.paysetu.base-url=https://sandbox.paysetu.example/v1",
                    "rasoi.paysetu.merchant-id=RASOI-PNQ-01");

    @Test
    void createsTheClientFromProperties() {
        this.runner.run((context) -> assertThat(context).getBean(PaySetuClient.class)
                .isInstanceOf(HttpPaySetuClient.class)
                .extracting(PaySetuClient::describe).asString().contains("timeout PT3S"));
    }

    @Test
    void backsOffWhenTheApplicationDefinesAClient() {
        this.runner.withBean("fakePaySetuClient", PaySetuClient.class, FakeClient::new)
                .run((context) -> assertThat(context).hasSingleBean(PaySetuClient.class)
                        .doesNotHaveBean(HttpPaySetuClient.class));
    }

    @Test
    void createsNothingWhenSwitchedOffOrNotConfigured() {
        this.runner.withPropertyValues("rasoi.paysetu.enabled=false")
                .run((context) -> assertThat(context).doesNotHaveBean(PaySetuClient.class));
        new ApplicationContextRunner().withConfiguration(AutoConfigurations.of(PaySetuAutoConfiguration.class))
                .run((context) -> assertThat(context).doesNotHaveBean(PaySetuClient.class));
    }

    @Test
    void addsMetricsOnlyWhenMicrometerIsUsed() {
        this.runner.withClassLoader(new FilteredClassLoader(MeterRegistry.class))
                .run((context) -> assertThat(context).hasSingleBean(PaySetuClient.class)
                        .doesNotHaveBean(PaySetuMetrics.class));
        // AutoConfigurations.of sorts the classes by the same rules as a real application.
        this.runner.withConfiguration(AutoConfigurations.of(MetricsAutoConfiguration.class,
                        SimpleMetricsExportAutoConfiguration.class, CompositeMeterRegistryAutoConfiguration.class))
                .run((context) -> assertThat(context).hasSingleBean(PaySetuMetrics.class));
    }

    static class FakeClient implements PaySetuClient {

        @Override
        public String collect(String orderId, long amountPaise, String vpa) {
            return "FAKE-" + orderId;
        }

        @Override
        public String describe() {
            return "FakeClient";
        }
    }
}
