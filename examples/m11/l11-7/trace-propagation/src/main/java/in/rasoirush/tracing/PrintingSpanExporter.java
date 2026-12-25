package in.rasoirush.tracing;

import io.opentelemetry.api.common.AttributeKey;
import io.opentelemetry.sdk.common.CompletableResultCode;
import io.opentelemetry.sdk.trace.data.SpanData;
import io.opentelemetry.sdk.trace.export.SpanExporter;
import java.util.Collection;
import org.springframework.stereotype.Component;

// Boot adds every SpanExporter bean to the tracer's batch processor, next to the OTLP exporter.
// This one prints one line per finished span, so run.sh can rebuild the trace tree.
@Component
class PrintingSpanExporter implements SpanExporter {

    @Override
    public CompletableResultCode export(Collection<SpanData> spans) {
        for (SpanData s : spans) {
            System.out.println(String.join("|", "SPAN", s.getResource().getAttribute(AttributeKey.stringKey("service.name")),
                    s.getTraceId(), s.getSpanId(), s.getParentSpanId(), s.getKind().name(), s.getName(),
                    Long.toString(s.getStartEpochNanos())));
        }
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
}
