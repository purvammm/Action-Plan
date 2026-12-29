package in.rasoirush.saga;

import java.util.Collection;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import io.opentelemetry.sdk.common.CompletableResultCode;
import io.opentelemetry.sdk.trace.data.SpanData;
import io.opentelemetry.sdk.trace.export.SpanExporter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * An in-memory span exporter for all three contexts. Boot adds every SpanExporter bean to the tracer's
 * batch processor, so each service's finished spans land in one list that the tests can rebuild traces from.
 */
@Configuration(proxyBeanMethods = false)
class Spans {

    static final List<SpanData> FINISHED = new CopyOnWriteArrayList<>();

    @Bean
    SpanExporter inMemorySpans() {
        return new SpanExporter() {
            @Override
            public CompletableResultCode export(Collection<SpanData> spans) {
                FINISHED.addAll(spans);
                return CompletableResultCode.ofSuccess();
            }

            @Override
            public CompletableResultCode flush() {
                return CompletableResultCode.ofSuccess();
            }

            @Override
            public CompletableResultCode shutdown() {
                return CompletableResultCode.ofSuccess();
            }
        };
    }
}
