package in.rasoirush.catalogue;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.actuate.info.InfoEndpoint;
import org.springframework.boot.health.actuate.endpoint.HealthEndpoint;
import org.springframework.boot.security.autoconfigure.actuate.web.servlet.EndpointRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * catalogue-service as an OAuth 2 resource server for the rasoi-rush realm. Anyone may browse the
 * catalogue; changing a price needs a token with the catalogue:write scope.
 */
@Configuration
class SecurityConfig {

    /** STEP 6: the Actuator gets its own chain: health and info for everyone, the rest for operators. */
    @Bean
    @Order(1)
    SecurityFilterChain actuator(HttpSecurity http) {
        http.securityMatcher(EndpointRequest.toAnyEndpoint())
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(EndpointRequest.to(HealthEndpoint.class, InfoEndpoint.class)).permitAll()
                .anyRequest().hasRole("OPS"))
            .oauth2ResourceServer(oauth2 -> oauth2.jwt(jwt -> jwt.jwtAuthenticationConverter(keycloakConverter())))
            // Bearer tokens only, no cookies: a forged cross-site request has nothing to ride on (lesson 8.6).
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        return http.build();
    }

    /** STEP 3: public reads, scoped writes, and nothing open by accident. */
    @Bean
    @Order(2)
    SecurityFilterChain api(HttpSecurity http) {
        http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/error").permitAll()   // the error dispatch after a 400 or 404
                .requestMatchers(HttpMethod.GET, "/products", "/products/{sku}").permitAll()
                .requestMatchers(HttpMethod.PUT, "/products/{sku}/price").hasAuthority("SCOPE_catalogue:write")
                .anyRequest().denyAll())
            .oauth2ResourceServer(oauth2 -> oauth2.jwt(jwt -> jwt.jwtAuthenticationConverter(keycloakConverter())))
            // Bearer tokens only, no cookies: a forged cross-site request has nothing to ride on (lesson 8.6).
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        return http.build();
    }

    /** STEP 5: the web shop at rasoi.web-origin may read the catalogue from the browser. */
    @Bean
    UrlBasedCorsConfigurationSource corsConfigurationSource(@Value("${rasoi.web-origin}") String webOrigin) {
        CorsConfiguration web = new CorsConfiguration();
        web.setAllowedOrigins(List.of(webOrigin));   // exact origins, never "*"
        web.setAllowedMethods(List.of("GET"));
        web.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        web.setMaxAge(Duration.ofMinutes(30));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/products/**", web);
        return source;
    }

    /** STEP 3: scopes become SCOPE_ authorities; Keycloak realm roles become ROLE_ authorities. */
    static JwtAuthenticationConverter keycloakConverter() {
        JwtGrantedAuthoritiesConverter scopes = new JwtGrantedAuthoritiesConverter();
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            Collection<GrantedAuthority> authorities = new ArrayList<>(scopes.convert(jwt));
            Map<String, Object> realmAccess = jwt.getClaimAsMap("realm_access");
            if (realmAccess != null && realmAccess.get("roles") instanceof Collection<?> roles) {
                roles.forEach(role -> authorities.add(new SimpleGrantedAuthority("ROLE_" + role.toString().toUpperCase())));
            }
            return authorities;
        });
        return converter;
    }
}
