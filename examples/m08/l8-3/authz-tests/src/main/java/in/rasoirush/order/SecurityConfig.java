package in.rasoirush.order;

import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.http.HttpMethod.PUT;
import static org.springframework.security.config.Customizer.withDefaults;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableMethodSecurity
class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http, OrderOwnerAuthorizationManager orderOwner) {
        http.authorizeHttpRequests(auth -> auth
                // First match wins: specific rules first, the catch-all last.
                .requestMatchers(GET, "/products/**").permitAll()
                .requestMatchers(PUT, "/products/**").hasAuthority("SCOPE_catalogue:write")
                .requestMatchers(POST, "/orders/*/refund").hasRole("STAFF")
                .requestMatchers(GET, "/orders/{orderNumber}").access(orderOwner)
                .anyRequest().authenticated())
            .oauth2ResourceServer(oauth2 -> oauth2.jwt(withDefaults()))
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(csrf -> csrf.disable());   // bearer tokens only: no cookie for a forged request to ride on (lesson 8.6)
        return http.build();
    }
}
