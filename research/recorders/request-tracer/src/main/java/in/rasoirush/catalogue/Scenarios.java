package in.rasoirush.catalogue;

import java.io.File;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.KeyPair;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringBootVersion;
import org.springframework.boot.web.server.context.WebServerApplicationContext;
import org.springframework.core.SpringVersion;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.SpringSecurityCoreVersion;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * The client side of the recording: one request per scenario, sent over real HTTP to this
 * application, with the response and the trace of stages written to --out.
 */
@Component
class Scenarios implements ApplicationRunner {

    private static final String PATH = "/products/RR-SKU-0042/stock-adjustments";
    private static final String GOOD_BODY = "{\"delta\":12,\"reason\":\"morning delivery\"}";
    /** Response headers that change from run to run or only describe the connection. */
    private static final Set<String> DROPPED = Set.of("date", "keep-alive", "connection", "transfer-encoding");

    private final WebServerApplicationContext context;
    private final JwtEncoder encoder;

    Scenarios(WebServerApplicationContext context, KeyPair tokenKeys) {
        this.context = context;
        this.encoder = NimbusJwtEncoder.withKeyPair((RSAPublicKey) tokenKeys.getPublic(), (RSAPrivateKey) tokenKeys.getPrivate())
                .algorithm(SignatureAlgorithm.RS256).build();
    }

    /** One request: what differs from the good request is set by the scenario. */
    record Req(String method, String path, String apiVersion, String token, String contentType, String accept, String body) {
        Req with(String field, String value) {
            return switch (field) {
                case "method" -> new Req(value, path, apiVersion, token, contentType, accept, body);
                case "path" -> new Req(method, value, apiVersion, token, contentType, accept, body);
                case "apiVersion" -> new Req(method, path, value, token, contentType, accept, body);
                case "token" -> new Req(method, path, apiVersion, value, contentType, accept, body);
                case "contentType" -> new Req(method, path, apiVersion, token, value, accept, body);
                case "accept" -> new Req(method, path, apiVersion, token, contentType, value, body);
                case "body" -> new Req(method, path, apiVersion, token, contentType, accept, value);
                default -> throw new IllegalArgumentException(field);
            };
        }
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        Req good = new Req("POST", PATH, "1.0", "write", "application/json", "application/json", GOOD_BODY);
        Map<String, Req> scenarios = new LinkedHashMap<>();
        scenarios.put("ok", good);
        scenarios.put("no-token", good.with("token", null));
        scenarios.put("expired-token", good.with("token", "expired"));
        scenarios.put("wrong-audience", good.with("token", "other-audience"));
        scenarios.put("read-only-token", good.with("token", "read"));
        scenarios.put("unknown-version", good.with("apiVersion", "3.0"));
        scenarios.put("version-2", good.with("apiVersion", "2.0"));
        scenarios.put("wrong-method", good.with("method", "DELETE").with("body", null).with("contentType", null));
        scenarios.put("path-typo", good.with("path", "/product/RR-SKU-0042/stock-adjustments"));
        scenarios.put("wrong-content-type", good.with("contentType", "text/plain"));
        scenarios.put("not-acceptable", good.with("accept", "application/xml"));
        scenarios.put("malformed-json", good.with("body", "{\"delta\":12,\"reason\":\"morning delivery\""));
        scenarios.put("missing-int", good.with("body", "{\"reason\":\"recount\"}"));
        scenarios.put("trailing-text", good.with("body", GOOD_BODY + " xyz"));
        scenarios.put("unknown-field", good.with("body", "{\"delta\":12,\"reason\":\"morning delivery\",\"pricePaise\":100}"));
        scenarios.put("blank-reason", good.with("body", "{\"delta\":12,\"reason\":\" \"}"));
        scenarios.put("unknown-sku", good.with("path", "/products/RR-SKU-9999/stock-adjustments"));
        scenarios.put("below-zero", good.with("body", "{\"delta\":-100,\"reason\":\"damaged stock\"}"));

        int port = context.getWebServer().getPort();
        HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        List<Object> results = new ArrayList<>();
        for (Map.Entry<String, Req> s : scenarios.entrySet()) {
            Req r = s.getValue();
            Trace.reset();
            HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + r.path()))
                    .method(r.method(), r.body() == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(r.body()));
            List<List<String>> sentHeaders = new ArrayList<>();
            header(request, sentHeaders, "API-Version", r.apiVersion());
            header(request, sentHeaders, "X-Correlation-Id", "rr-4f2a9c01");
            header(request, sentHeaders, "Accept", r.accept());
            header(request, sentHeaders, "Content-Type", r.contentType());
            if (r.token() != null) {
                request.header("Authorization", "Bearer " + token(r.token()));
                sentHeaders.add(List.of("Authorization", "Bearer <" + r.token() + " token>"));
            }
            HttpResponse<String> response = client.send(request.build(), HttpResponse.BodyHandlers.ofString());
            List<Map<String, String>> trace = Trace.await();
            List<List<String>> headers = new ArrayList<>();
            response.headers().map().forEach((name, values) -> {
                if (!DROPPED.contains(name.toLowerCase())) values.forEach((v) -> headers.add(List.of(name, v)));
            });
            Map<String, Object> req = new LinkedHashMap<>();
            req.put("method", r.method());
            req.put("path", r.path());
            req.put("headers", sentHeaders);
            req.put("body", r.body());
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("status", response.statusCode());
            res.put("reason", HttpStatus.valueOf(response.statusCode()).getReasonPhrase());
            res.put("headers", headers);
            res.put("body", response.body());
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("id", s.getKey());
            result.put("request", req);
            result.put("response", res);
            result.put("trace", trace);
            results.add(result);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        Map<String, Object> versions = new LinkedHashMap<>();
        versions.put("springBoot", SpringBootVersion.getVersion());
        versions.put("springFramework", SpringVersion.getVersion());
        versions.put("springSecurity", SpringSecurityCoreVersion.getVersion());
        versions.put("tomcat", org.apache.catalina.util.ServerInfo.getServerNumber());
        versions.put("java", System.getProperty("java.vendor.version", System.getProperty("java.version")));
        out.put("versions", versions);
        out.put("tokens", tokenDescriptions());
        out.put("scenarios", results);
        JsonMapper.builder().build().writeValue(new File(args.getOptionValues("out").getFirst()), out);
    }

    private static void header(HttpRequest.Builder request, List<List<String>> sent, String name, String value) {
        if (value == null) return;
        request.header(name, value);
        sent.add(List.of(name, value));
    }

    /** The expired token has fixed times, so its error message is the same in every run. */
    private static final Instant EXPIRED_AT = Instant.parse("2026-12-18T10:00:00Z");

    private String token(String kind) {
        Instant now = Instant.now();
        JwtClaimsSet.Builder claims = JwtClaimsSet.builder().issuer(SecurityConfig.ISSUER).subject("store-ops-baner")
                .audience(List.of(SecurityConfig.AUDIENCE)).issuedAt(now).expiresAt(now.plusSeconds(300))
                .claim("scope", "catalogue:read catalogue:write");
        switch (kind) {
            case "write" -> { }
            case "read" -> claims.claim("scope", "catalogue:read");
            case "other-audience" -> claims.audience(List.of("order-service"));
            case "expired" -> claims.issuedAt(EXPIRED_AT.minusSeconds(300)).expiresAt(EXPIRED_AT);
            default -> throw new IllegalArgumentException(kind);
        }
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(SignatureAlgorithm.RS256).build(), claims.build())).getTokenValue();
    }

    private static Map<String, Object> tokenDescriptions() {
        Map<String, Object> t = new LinkedHashMap<>();
        t.put("write", claims(SecurityConfig.AUDIENCE, "catalogue:read catalogue:write", "5 minutes after it was signed"));
        t.put("read", claims(SecurityConfig.AUDIENCE, "catalogue:read", "5 minutes after it was signed"));
        t.put("other-audience", claims("order-service", "catalogue:read catalogue:write", "5 minutes after it was signed"));
        t.put("expired", claims(SecurityConfig.AUDIENCE, "catalogue:read catalogue:write", EXPIRED_AT.toString()));
        return t;
    }

    /** In a fixed order (Map.of iterates in a different order in every JVM). */
    private static Map<String, String> claims(String aud, String scope, String exp) {
        Map<String, String> c = new LinkedHashMap<>();
        c.put("iss", SecurityConfig.ISSUER);
        c.put("sub", "store-ops-baner");
        c.put("aud", aud);
        c.put("scope", scope);
        c.put("exp", exp);
        return c;
    }
}
