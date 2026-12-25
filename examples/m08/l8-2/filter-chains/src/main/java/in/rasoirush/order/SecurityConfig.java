package in.rasoirush.order;

import static org.springframework.security.config.Customizer.withDefaults;

import org.springframework.boot.health.actuate.endpoint.HealthEndpoint;
import org.springframework.boot.security.autoconfigure.actuate.web.servlet.EndpointRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfig {

    // Chain 1: only requests that match /actuator/** come here. Machines call it: no sessions.
    @Bean
    @Order(1)
    SecurityFilterChain actuatorChain(HttpSecurity http) {
        http.securityMatcher(EndpointRequest.toAnyEndpoint())
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(EndpointRequest.to(HealthEndpoint.class)).permitAll()
                .anyRequest().hasRole("OPS"))
            .httpBasic(withDefaults())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        return http.build();
    }

    // Chain 2: no securityMatcher, so it takes every request that chain 1 did not.
    // Form login plus HTTP Basic, like Boot's default chain.
    @Bean
    @Order(2)
    SecurityFilterChain appChain(HttpSecurity http) {
        http.authorizeHttpRequests(auth -> auth.anyRequest().authenticated())
            .formLogin(withDefaults())
            .httpBasic(withDefaults());
        return http.build();
    }

    @Bean
    UserDetailsService users() {
        // bcrypt hash of the demo password, as the password-storage example produces it
        return new InMemoryUserDetailsManager(
            User.withUsername("ananya")
                .password("{bcrypt}$2a$10$IAe5JhjT0sgh7PMK4dz2NOhFA0WEiPnB1LfTaLmYdNPip.jvyaGge")
                .roles("CUSTOMER").build(),
            User.withUsername("oncall")
                .password("{bcrypt}$2a$10$IAe5JhjT0sgh7PMK4dz2NOhFA0WEiPnB1LfTaLmYdNPip.jvyaGge")
                .roles("OPS").build());
    }
}
