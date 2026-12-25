import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.Map;

import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.KeyUse;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.PlainJWT;
import com.nimbusds.jwt.SignedJWT;

// Plays the identity provider for the demo: two RSA keys, a JWK Set, and a set of test tokens.
// Run with the app's classpath (Nimbus comes with the resource-server starter):
//   java -cp "$(cat target/cp.txt)" tools/TokenMint.java target/issuer
public class TokenMint {

    static final String ISSUER = "https://auth.rasoirush.in/realms/rasoi-rush";

    public static void main(String[] args) throws Exception {
        Path out = Files.createDirectories(Path.of(args[0]));
        RSAKey current = new RSAKeyGenerator(2048).keyID("rr-2026-12").keyUse(KeyUse.SIGNATURE).generate();
        RSAKey next = new RSAKeyGenerator(2048).keyID("rr-2027-01").keyUse(KeyUse.SIGNATURE).generate();
        Files.writeString(out.resolve("jwks-current.json"), new JWKSet(current.toPublicJWK()).toString());
        Files.writeString(out.resolve("jwks-rotated.json"),
                new JWKSet(List.of(current.toPublicJWK(), next.toPublicJWK())).toString());

        Instant now = Instant.now();
        write(out, "valid", rs256(current, claims("ananya", "openid orders:read", "customer", "order-service", ISSUER, now.plusSeconds(300))));
        write(out, "expired-30s", rs256(current, claims("ananya", "openid orders:read", "customer", "order-service", ISSUER, now.minusSeconds(30))));
        write(out, "expired-2m", rs256(current, claims("ananya", "openid orders:read", "customer", "order-service", ISSUER, now.minusSeconds(120))));
        write(out, "wrong-aud", rs256(current, claims("ananya", "openid orders:read", "customer", "catalogue-service", ISSUER, now.plusSeconds(300))));
        write(out, "wrong-iss", rs256(current, claims("ananya", "openid orders:read", "customer", "order-service", "https://login.example.com/realms/rasoi-rush", now.plusSeconds(300))));
        write(out, "no-scope", rs256(current, claims("ananya", "openid profile", "customer", "order-service", ISSUER, now.plusSeconds(300))));
        write(out, "next-key", rs256(next, claims("ananya", "openid orders:read", "customer", "order-service", ISSUER, now.plusSeconds(300))));
        write(out, "alg-none", new PlainJWT(claims("ananya", "openid orders:read", "staff", "order-service", ISSUER, now.plusSeconds(300))).serialize());

        // HS256 "signed" with the RSA public key as the HMAC secret: the classic algorithm-confusion forgery
        SignedJWT confused = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.HS256).keyID("rr-2026-12").build(),
                claims("ananya", "openid orders:read", "staff", "order-service", ISSUER, now.plusSeconds(300)));
        confused.sign(new MACSigner(current.toRSAPublicKey().getEncoded()));
        write(out, "hs256-public-key", confused.serialize());

        // A valid token whose payload is edited afterwards (customer -> staff); the signature no longer fits
        String[] parts = rs256(current, claims("ananya", "openid orders:read", "customer", "order-service", ISSUER, now.plusSeconds(300))).split("\\.");
        String payload = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8).replace("\"customer\"", "\"staff\"");
        write(out, "edited-payload", parts[0] + "." + Base64.getUrlEncoder().withoutPadding()
                .encodeToString(payload.getBytes(StandardCharsets.UTF_8)) + "." + parts[2]);
    }

    static JWTClaimsSet claims(String user, String scope, String role, String audience, String issuer, Instant expiresAt) {
        return new JWTClaimsSet.Builder()
                .issuer(issuer)
                .subject("8d3e3c5a-6f1b-4f7e-9a51-2c0f4b7e0042")
                .audience(audience)
                .issueTime(Date.from(expiresAt.minusSeconds(300)))
                .expirationTime(Date.from(expiresAt))
                .claim("azp", "rasoi-web")
                .claim("scope", scope)
                .claim("preferred_username", user)
                .claim("realm_access", Map.of("roles", List.of(role)))
                .build();
    }

    static String rs256(RSAKey key, JWTClaimsSet claims) throws Exception {
        SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(key.getKeyID())
                .type(JOSEObjectType.JWT).build(), claims);
        jwt.sign(new RSASSASigner(key));
        return jwt.serialize();
    }

    static void write(Path dir, String name, String token) throws Exception {
        Files.writeString(dir.resolve(name + ".jwt"), token);
    }
}
