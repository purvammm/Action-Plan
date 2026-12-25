package in.rasoirush.admin;

import static org.springframework.security.config.Customizer.withDefaults;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authorization.AuthorizationManagerFactories;
import org.springframework.security.config.annotation.authorization.EnableMultiFactorAuthentication;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.authority.FactorGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.ott.OneTimeTokenGenerationSuccessHandler;
import org.springframework.security.web.authentication.ott.RedirectOneTimeTokenGenerationSuccessHandler;

@Configuration
@EnableMultiFactorAuthentication(authorities = {})   // MFA support on, but no global requirement
class SecurityConfig {

    private static final Logger log = LoggerFactory.getLogger("SmsGateway");

    @Bean
    SecurityFilterChain console(HttpSecurity http) {
        var mfa = AuthorizationManagerFactories.multiFactor()
                .requireFactors(FactorGrantedAuthority.PASSWORD_AUTHORITY, FactorGrantedAuthority.OTT_AUTHORITY)
                .build();
        http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/admin/refunds/**").access(mfa.hasRole("STAFF"))   // refunds need both factors
                .anyRequest().authenticated())
            .formLogin(withDefaults())
            .oneTimeTokenLogin(withDefaults());
        return http.build();
    }

    // Stand-in for the SMS provider: log the one-time token, then send the browser to the submit page.
    @Bean
    OneTimeTokenGenerationSuccessHandler sendCode() {
        var redirect = new RedirectOneTimeTokenGenerationSuccessHandler("/login/ott");
        return (request, response, token) -> {
            log.info("SMS to {}'s phone: your Rasoi Rush sign-in code is {} (valid until {})",
                    token.getUsername(), token.getTokenValue(), token.getExpiresAt());
            redirect.handle(request, response, token);
        };
    }

    @Bean
    UserDetailsService users() {
        return new InMemoryUserDetailsManager(User.withUsername("kavya")
                .password("{bcrypt}$2a$10$IAe5JhjT0sgh7PMK4dz2NOhFA0WEiPnB1LfTaLmYdNPip.jvyaGge")   // rasoi-demo-2027
                .roles("STAFF").build());
    }
}
