package in.rasoirush.catalogue;

import static org.springframework.security.config.Customizer.withDefaults;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

/**
 * catalogue-service as an OAuth 2 resource server for the rasoi-rush realm. The first draft: every
 * request needs a token whose signature matches the realm's JWK Set, and that is all.
 */
@Configuration
class SecurityConfig {

    // STEP 6: add the same Actuator chain as in order-service, @Order(1).

    @Bean
    SecurityFilterChain api(HttpSecurity http) {
        http.authorizeHttpRequests(auth -> auth
                // STEP 3: GET /products and /products/{sku} are public, PUT /products/{sku}/price
                //   needs SCOPE_catalogue:write, /error is open, and anything else is denied.
                .anyRequest().authenticated())
            // STEP 3: the same Keycloak role mapping as in order-service.
            .oauth2ResourceServer(oauth2 -> oauth2.jwt(withDefaults()))
            // Bearer tokens only, no cookies: a forged cross-site request has nothing to ride on (lesson 8.6).
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        return http.build();
    }

    // STEP 5: a UrlBasedCorsConfigurationSource bean that lets the web shop's origin
    //   (property rasoi.web-origin) GET /products/**.
}
