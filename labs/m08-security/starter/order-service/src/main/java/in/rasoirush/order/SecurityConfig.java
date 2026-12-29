package in.rasoirush.order;

import static org.springframework.security.config.Customizer.withDefaults;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

/**
 * order-service as an OAuth 2 resource server for the rasoi-rush realm. The first draft: every
 * request needs a token whose signature matches the realm's JWK Set, and that is all.
 */
@Configuration
class SecurityConfig {

    // STEP 6: add a second SecurityFilterChain, @Order(1), for the Actuator only:
    //   securityMatcher(EndpointRequest.toAnyEndpoint()), health and info permitAll(),
    //   anything else hasRole("OPS"); then give the chain below @Order(2).

    @Bean
    SecurityFilterChain api(HttpSecurity http) {
        http.authorizeHttpRequests(auth -> auth
                // STEP 3: one rule per endpoint instead of this catch-all:
                //   GET /orders/mine and /orders/{orderNumber} need SCOPE_orders:read,
                //   PATCH /orders/{orderNumber}/delivery-note needs SCOPE_orders:write,
                //   /error is open, and anything else is denied.
                .anyRequest().authenticated())
            // STEP 3: map Keycloak's realm_access.roles to ROLE_ authorities with a JwtAuthenticationConverter.
            .oauth2ResourceServer(oauth2 -> oauth2.jwt(withDefaults()))
            // Bearer tokens only, no cookies: a forged cross-site request has nothing to ride on (lesson 8.6).
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        return http.build();
    }

    // STEP 5: declare a UrlBasedCorsConfigurationSource bean that allows the web shop's origin
    //   (property rasoi.web-origin) to call /orders/** with GET and PATCH and the headers
    //   Authorization and Content-Type, and lets browsers cache the preflight for 30 minutes.
}
