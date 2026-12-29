package in.rasoirush.saga;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;

import io.opentelemetry.api.common.AttributeKey;
import io.opentelemetry.api.trace.SpanKind;
import io.opentelemetry.sdk.trace.data.SpanData;

/** Rebuilds traces from the finished spans of all three services. */
final class Traces {

    record Injected(String traceId, String parentSpanId) {
        String traceparent() {
            return "00-" + traceId + "-" + parentSpanId + "-01";
        }
    }

    record Verdict(boolean connected, Set<String> services, int spans, int orphans) {}

    private Traces() {
    }

    /** What the gateway would send: a new trace for each order, sampled. */
    static Injected newTrace() {
        var random = ThreadLocalRandom.current();
        return new Injected(String.format("%016x%016x", random.nextLong(), random.nextLong()), String.format("%016x", random.nextLong()));
    }

    static Map<String, List<SpanData>> byTrace(List<SpanData> spans) {
        return spans.stream().collect(Collectors.groupingBy(SpanData::getTraceId));
    }

    static String service(SpanData span) {
        return span.getResource().getAttribute(AttributeKey.stringKey("service.name"));
    }

    /** Connected: every span's parent is in the trace, except the root's, which is the gateway's span. */
    static Verdict verdict(Injected injected, List<SpanData> spans) {
        if (spans == null || spans.isEmpty()) {
            return new Verdict(false, Set.of(), 0, 0);
        }
        Set<String> ids = spans.stream().map(SpanData::getSpanId).collect(Collectors.toSet());
        int orphans = 0;
        for (SpanData s : spans) {
            if (!ids.contains(s.getParentSpanId()) && !s.getParentSpanId().equals(injected.parentSpanId())) {
                orphans++;
            }
        }
        Set<String> services = new HashSet<>();
        spans.forEach(s -> services.add(service(s)));
        return new Verdict(orphans == 0, services, spans.size(), orphans);
    }

    /** Kafka and HTTP spans that belong to none of the given traces: a broken hop starts a trace of its own. */
    static long stray(List<SpanData> spans, Set<String> traceIds) {
        return strays(spans, traceIds).size();
    }

    static List<String> strays(List<SpanData> spans, Set<String> traceIds) {
        return spans.stream().filter(s -> !traceIds.contains(s.getTraceId()))
                .filter(s -> s.getKind() == SpanKind.CONSUMER || s.getKind() == SpanKind.PRODUCER || s.getKind() == SpanKind.CLIENT)
                .map(s -> service(s) + " " + s.getKind() + " " + s.getName() + " " + s.getAttributes().asMap().entrySet().stream()
                        .filter(e -> e.getKey().getKey().matches("messaging.destination.name|http.url|uri|url.full"))
                        .map(e -> e.getKey().getKey() + "=" + e.getValue()).toList())
                .toList();
    }
}
