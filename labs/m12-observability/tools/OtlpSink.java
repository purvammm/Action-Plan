import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.PrintWriter;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.HexFormat;
import java.util.zip.GZIPInputStream;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

/**
 * A stand-in for the OpenTelemetry Collector, for verify.sh: it accepts OTLP/HTTP protobuf and
 * writes one line per span, "traceId service kind name", to a file. Metrics and logs are ignored.
 *
 *   java tools/OtlpSink.java 14318 spans.txt
 */
public class OtlpSink {

    private static final String[] KINDS = {"UNSPECIFIED", "INTERNAL", "SERVER", "CLIENT", "PRODUCER", "CONSUMER"};
    private static PrintWriter out;

    public static void main(String[] args) throws IOException {
        out = new PrintWriter(Files.newBufferedWriter(Path.of(args[1]), StandardCharsets.UTF_8,
                StandardOpenOption.CREATE, StandardOpenOption.APPEND), true);
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", Integer.parseInt(args[0])), 100);
        server.createContext("/", OtlpSink::receive);
        server.start();
        System.out.println("OTLP sink on port " + args[0] + ", spans to " + args[1]);
    }

    private static void receive(HttpExchange exchange) throws IOException {
        try (InputStream raw = exchange.getRequestBody()) {
            byte[] body = raw.readAllBytes();
            if ("gzip".equalsIgnoreCase(exchange.getRequestHeaders().getFirst("Content-Encoding"))) {
                body = new GZIPInputStream(new ByteArrayInputStream(body)).readAllBytes();
            }
            if (exchange.getRequestURI().getPath().endsWith("/v1/traces")) {
                traces(new Pb(body, 0, body.length));
            }
        } catch (RuntimeException e) {
            System.err.println("could not decode an OTLP request: " + e);
        }
        exchange.getResponseHeaders().set("Content-Type", "application/x-protobuf");
        exchange.sendResponseHeaders(200, -1);                  // an empty Export...ServiceResponse
        exchange.close();
    }

    /** ExportTraceServiceRequest: 1 resource_spans { 1 resource, 2 scope_spans { 2 spans } }. */
    private static synchronized void traces(Pb request) {
        while (request.more()) {
            int tag = request.tag();
            if (tag >>> 3 != 1) { request.skip(tag & 7); continue; }
            Pb resourceSpans = request.sub();
            String service = "unknown";
            java.util.List<Pb> scopes = new java.util.ArrayList<>();
            while (resourceSpans.more()) {
                int t = resourceSpans.tag();
                if (t >>> 3 == 1) service = serviceName(resourceSpans.sub(), service);
                else if (t >>> 3 == 2) scopes.add(resourceSpans.sub());
                else resourceSpans.skip(t & 7);
            }
            for (Pb scope : scopes) {
                while (scope.more()) {
                    int t = scope.tag();
                    if (t >>> 3 == 2) span(scope.sub(), service);
                    else scope.skip(t & 7);
                }
            }
        }
    }

    /** Resource: 1 attributes (KeyValue: 1 key, 2 value { 1 string_value }). */
    private static String serviceName(Pb resource, String fallback) {
        String service = fallback;
        while (resource.more()) {
            int t = resource.tag();
            if (t >>> 3 != 1) { resource.skip(t & 7); continue; }
            Pb kv = resource.sub();
            String key = null, value = null;
            while (kv.more()) {
                int k = kv.tag();
                if (k >>> 3 == 1) key = kv.string();
                else if (k >>> 3 == 2) {
                    Pb any = kv.sub();
                    while (any.more()) {
                        int a = any.tag();
                        if (a >>> 3 == 1) value = any.string(); else any.skip(a & 7);
                    }
                } else kv.skip(k & 7);
            }
            if ("service.name".equals(key) && value != null) service = value;
        }
        return service;
    }

    /** Span: 1 trace_id, 5 name, 6 kind. */
    private static void span(Pb span, String service) {
        String traceId = "", name = "";
        int kind = 0;
        while (span.more()) {
            int t = span.tag();
            switch (t >>> 3) {
                case 1 -> traceId = HexFormat.of().formatHex(span.bytes());
                case 5 -> name = span.string();
                case 6 -> kind = (int) span.varint();
                default -> span.skip(t & 7);
            }
        }
        out.println(traceId + " " + service + " " + KINDS[Math.min(kind, 5)] + " " + name.replace(' ', '_'));
    }

    /** The part of the protobuf wire format that OTLP spans need. */
    private static final class Pb {
        private final byte[] b;
        private final int end;
        private int pos;

        Pb(byte[] b, int pos, int end) { this.b = b; this.pos = pos; this.end = end; }

        boolean more() { return pos < end; }

        long varint() {
            long value = 0;
            for (int shift = 0; ; shift += 7) {
                byte x = b[pos++];
                value |= (long) (x & 0x7f) << shift;
                if (x >= 0) return value;
            }
        }

        int tag() { return (int) varint(); }

        Pb sub() { int len = (int) varint(); Pb p = new Pb(b, pos, pos + len); pos += len; return p; }

        byte[] bytes() { int len = (int) varint(); byte[] r = java.util.Arrays.copyOfRange(b, pos, pos + len); pos += len; return r; }

        String string() { return new String(bytes(), StandardCharsets.UTF_8); }

        void skip(int wireType) {
            switch (wireType) {
                case 0 -> varint();
                case 1 -> pos += 8;
                case 2 -> {
                    int len = (int) varint();                  // not "pos += varint()": that adds to the old pos
                    pos += len;
                }
                case 5 -> pos += 4;
                default -> throw new IllegalStateException("wire type " + wireType);
            }
        }
    }
}
