package in.rasoirush.testing;

import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.KeyUse;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.PlainJWT;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;

/**
 * Plays Keycloak for the tests, so they need no running identity provider.
 *
 * <p>It generates an RSA key pair, publishes the public key as a JWK Set on a local port (the same
 * path Keycloak uses), and signs access tokens shaped like the ones the rasoi-rush realm issues.
 * A second key is generated but never published: tokens signed with it must be refused. The keys
 * live only in memory, so no private key is ever committed.
 */
public final class TestIssuer implements AutoCloseable {

    /** The realm URL in application.properties; tokens carry it as "iss". */
    public static final String ISSUER = "http://localhost:8180/realms/rasoi-rush";

    /** Keycloak user IDs ("sub") fixed in labs/infra/keycloak/rasoi-rush-realm.json. */
    public static final String ANANYA = "8d3e3c5a-6f1b-4f7e-9a51-2c0f4b7e0042";
    public static final String ROHAN = "5b1f0e2c-3d4a-4c8e-8f6b-7a2d9c0b0456";
    public static final String MEERA = "c7a4e9d1-2b3f-4e6a-9d8c-1f5e3a7b0789";

    private static final Map<String, String> USERNAMES = Map.of(ANANYA, "ananya", ROHAN, "rohan", MEERA, "meera");

    private final RSAKey published;
    private final RSAKey unpublished;
    private final HttpServer server;
    private final AtomicInteger downloads = new AtomicInteger();

    private TestIssuer() throws JOSEException, IOException {
        published = new RSAKeyGenerator(2048).keyID("rr-test-" + UUID.randomUUID().toString().substring(0, 8))
                .keyUse(KeyUse.SIGNATURE).generate();
        unpublished = new RSAKeyGenerator(2048).keyID("rr-unknown").keyUse(KeyUse.SIGNATURE).generate();
        byte[] jwks = new JWKSet(published.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/realms/rasoi-rush/protocol/openid-connect/certs", exchange -> {
            downloads.incrementAndGet();
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, jwks.length);
            try (OutputStream body = exchange.getResponseBody()) {
                body.write(jwks);
            }
        });
        server.start();
    }

    /** Generates the keys and starts serving the JWK Set on a free loopback port. */
    public static TestIssuer start() {
        try {
            return new TestIssuer();
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** What spring.security.oauth2.resourceserver.jwt.jwk-set-uri must point at in tests. */
    public String jwkSetUri() {
        return "http://127.0.0.1:" + server.getAddress().getPort() + "/realms/rasoi-rush/protocol/openid-connect/certs";
    }

    /** How often a resource server has downloaded the JWK Set (it caches it). */
    public int jwkSetDownloads() {
        return downloads.get();
    }

    /**
     * A user's token as the rasoi-web client receives it from Keycloak: audiences order-service and
     * catalogue-service, scopes openid, profile, orders:read and orders:write, realm role customer,
     * valid for five minutes.
     */
    public Token token(String subject) {
        return new Token(subject)
                .audience("order-service", "catalogue-service")
                .scope("openid profile orders:read orders:write")
                .roles("customer")
                .claim("azp", "rasoi-web")
                .claim("preferred_username", USERNAMES.getOrDefault(subject, subject));
    }

    /** The catalogue back office's token (client credentials): audience catalogue-service, scope catalogue:write. */
    public Token catalogueAdminToken() {
        return new Token("2f0c5a1e-9b7d-4e3a-8c6f-5d4b3a2c1e0f")
                .audience("catalogue-service")
                .scope("catalogue:write")
                .claim("azp", "catalogue-admin");
    }

    @Override
    public void close() {
        server.stop(0);
    }

    /** A token being built; every setter returns this, and {@link #sign()} produces the compact JWT. */
    public final class Token {

        private final JWTClaimsSet.Builder claims = new JWTClaimsSet.Builder();
        private Instant expiresAt = Instant.now().plus(Duration.ofMinutes(5));
        private RSAKey signingKey = published;

        private Token(String subject) {
            claims.subject(subject).issuer(ISSUER).jwtID(UUID.randomUUID().toString()).claim("typ", "Bearer");
        }

        public Token audience(String... audiences) {
            claims.audience(List.of(audiences));
            return this;
        }

        public Token issuer(String issuer) {
            claims.issuer(issuer);
            return this;
        }

        public Token scope(String scope) {
            claims.claim("scope", scope);
            return this;
        }

        /** Realm roles, where Keycloak puts them: realm_access.roles. */
        public Token roles(String... roles) {
            claims.claim("realm_access", Map.of("roles", List.of(roles)));
            return this;
        }

        public Token claim(String name, Object value) {
            claims.claim(name, value);
            return this;
        }

        /** Expired this long ago. Spring Security allows 60 seconds of clock skew, so use more. */
        public Token expiredAgo(Duration ago) {
            expiresAt = Instant.now().minus(ago);
            return this;
        }

        /** Signed with a key the JWK Set never published, as a forger or a misconfigured issuer would. */
        public Token signedWithUnpublishedKey() {
            signingKey = unpublished;
            return this;
        }

        /** RS256, with the kid and typ headers Keycloak sends. */
        public String sign() {
            SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(signingKey.getKeyID())
                    .type(JOSEObjectType.JWT).build(), build());
            try {
                jwt.sign(new RSASSASigner(signingKey));
            } catch (JOSEException e) {
                throw new IllegalStateException(e);
            }
            return jwt.serialize();
        }

        /** The same claims with "alg": "none" and no signature at all. */
        public String unsigned() {
            return new PlainJWT(build()).serialize();
        }

        /**
         * Signs the token, then edits its payload: every occurrence of {@code from} becomes {@code to}.
         * The signature still belongs to the original payload, so the result must be refused.
         */
        public String signThenEdit(String from, String to) {
            String[] parts = sign().split("\\.");
            String payload = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8).replace(from, to);
            return parts[0] + "." + Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(payload.getBytes(StandardCharsets.UTF_8)) + "." + parts[2];
        }

        private JWTClaimsSet build() {
            return claims.issueTime(Date.from(expiresAt.minus(Duration.ofMinutes(5))))
                    .expirationTime(Date.from(expiresAt))
                    .build();
        }
    }
}
