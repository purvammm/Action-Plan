package in.rasoirush.order;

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
 * order-service as an OAuth 2 resource server for the rasoi-rush realm. The token checks
 * (signature, iss, aud, exp) are configured in application.properties; this class decides who may
 * call what.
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

    /** STEP 3: one rule per endpoint, most specific first, and nothing open by accident. */
    @Bean
    @Order(2)
    SecurityFilterChain api(HttpSecurity http) {
        http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/error").permitAll()   // the error dispatch after a 400 or 404
                .requestMatchers(HttpMethod.GET, "/orders/mine", "/orders/{orderNumber}").hasAuthority("SCOPE_orders:read")
                .requestMatchers(HttpMethod.PATCH, "/orders/{orderNumber}/delivery-note").hasAuthority("SCOPE_orders:write")
                .anyRequest().denyAll())
            .oauth2ResourceServer(oauth2 -> oauth2.jwt(jwt -> jwt.jwtAuthenticationConverter(keycloakConverter())))
            // Bearer tokens only, no cookies: a forged cross-site request has nothing to ride on (lesson 8.6).
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        return http.build();
    }

    /**
     * STEP 5: the web shop at rasoi.web-origin may call the order API from the browser. Spring
     * Security 7 finds this bean and answers preflights in its CorsFilter, before authentication.
     */
    @Bean
    UrlBasedCorsConfigurationSource corsConfigurationSource(@Value("${rasoi.web-origin}") String webOrigin) {
        CorsConfiguration web = new CorsConfiguration();
        web.setAllowedOrigins(List.of(webOrigin));   // exact origins, never "*"
        web.setAllowedMethods(List.of("GET", "PATCH"));
        web.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        web.setMaxAge(Duration.ofMinutes(30));      // browsers cache the preflight answer
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/orders/**", web);
        return source;
    }

    /**
     * STEP 3: scope "openid orders:read" becomes SCOPE_openid and SCOPE_orders:read (the default), and
     * Keycloak's realm_access.roles [customer] becomes ROLE_CUSTOMER. The principal name stays the
     * "sub" claim, the stable user ID that ownership is checked against.
     */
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
