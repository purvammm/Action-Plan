package in.rasoirush.order;

import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.security.config.Customizer.withDefaults;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;

// The launch-week rules: a broad matcher placed above the specific ones.
@Configuration
class ShadowedSecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http, OrderOwnerAuthorizationManager orderOwner) {
        http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/orders/**").authenticated()                      // matches first, every time
                .requestMatchers(POST, "/orders/*/refund").hasRole("STAFF")          // never reached
                .requestMatchers(GET, "/orders/{orderNumber}").access(orderOwner)    // never reached
                .anyRequest().authenticated())
            .oauth2ResourceServer(oauth2 -> oauth2.jwt(withDefaults()))
            .csrf(csrf -> csrf.disable());
        return http.build();
    }
}
