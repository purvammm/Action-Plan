package in.rasoirush.catalogue;

import java.io.IOException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.NoSuchAlgorithmException;
import java.security.interfaces.RSAPublicKey;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.JwtAudienceValidator;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.web.BearerTokenAuthenticationEntryPoint;
import org.springframework.security.oauth2.server.resource.web.access.BearerTokenAccessDeniedHandler;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * catalogue-service as a JWT resource server, shaped like the M08 lab: tokens from the rasoi-rush
 * realm, for this service, and a stock adjustment needs the catalogue:write scope. Instead of
 * Keycloak, the recorder signs its tokens with an RSA key pair generated at start-up; the
 * validation (signature, exp, iss, aud, scope) is Spring Security's own.
 */
@Configuration(proxyBeanMethods = false)
class SecurityConfig {

    static final String ISSUER = "http://localhost:8180/realms/rasoi-rush";
    static final String AUDIENCE = "catalogue-service";

    @Bean
    KeyPair tokenKeys() throws NoSuchAlgorithmException {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        return generator.generateKeyPair();
    }

    @Bean
    JwtDecoder jwtDecoder(KeyPair tokenKeys) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withPublicKey((RSAPublicKey) tokenKeys.getPublic()).build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(ISSUER), new JwtAudienceValidator(AUDIENCE)));
        return decoder;
    }

    @Bean
    SecurityFilterChain api(HttpSecurity http) {
        AuthenticationEntryPoint bearer = new BearerTokenAuthenticationEntryPoint();
        AccessDeniedHandler denied = new BearerTokenAccessDeniedHandler();
        http.authorizeHttpRequests((auth) -> auth
                .requestMatchers("/error").permitAll()
                .requestMatchers(HttpMethod.POST, "/products/*/stock-adjustments").hasAuthority("SCOPE_catalogue:write")
                .anyRequest().authenticated())
            .oauth2ResourceServer((oauth2) -> oauth2.jwt((jwt) -> {})
                .authenticationEntryPoint((request, response, ex) -> {
                    Trace.log("security", "BearerTokenAuthenticationEntryPoint: " + ex.getClass().getSimpleName() + ": " + ex.getMessage());
                    bearer.commence(request, response, ex);
                })
                .accessDeniedHandler((request, response, ex) -> {
                    Trace.log("security", "BearerTokenAccessDeniedHandler: " + ex.getClass().getSimpleName() + ": " + ex.getMessage());
                    denied.handle(request, response, ex);
                }))
            .csrf((csrf) -> csrf.disable())
            .sessionManagement((session) -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            // Trace points inside the chain (plain objects, not beans, so Boot does not register them twice).
            .addFilterAfter(new After("BearerTokenAuthenticationFilter"), BearerTokenAuthenticationFilter.class)
            .addFilterAfter(new After("AuthorizationFilter"), AuthorizationFilter.class);
        return http.build();
    }

    /** Runs right after the named filter let the request through, and says who the caller is. */
    static final class After extends OncePerRequestFilter {
        private final String filter;

        After(String filter) { this.filter = filter; }

        @Override
        protected String getAlreadyFilteredAttributeName() { return super.getAlreadyFilteredAttributeName() + "." + filter; }

        @Override
        protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
                throws ServletException, IOException {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (filter.equals("BearerTokenAuthenticationFilter")) {
                Trace.log("security", auth == null
                        ? "BearerTokenAuthenticationFilter: no bearer token, so no authentication yet"
                        : "BearerTokenAuthenticationFilter: valid JWT for " + auth.getName() + ", authorities "
                                + auth.getAuthorities().stream().map(GrantedAuthority::getAuthority).sorted().toList());
            } else {
                Trace.log("security", "AuthorizationFilter: access granted to " + (auth == null ? "nobody" : auth.getName()));
            }
            chain.doFilter(request, response);
        }
    }
}
