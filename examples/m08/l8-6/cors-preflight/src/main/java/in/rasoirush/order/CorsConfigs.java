package in.rasoirush.order;

import java.time.Duration;
import java.util.List;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

class CorsConfigs {

    // The launch-week attempt: CORS declared to Spring MVC only. Security answers the preflight first.
    @Configuration
    @ConditionalOnProperty(name = "rr.cors", havingValue = "mvc")
    static class MvcOnly implements WebMvcConfigurer {
        @Override
        public void addCorsMappings(CorsRegistry registry) {
            registry.addMapping("/orders/**").allowedOrigins("http://localhost:5173")
                    .allowedMethods("GET", "POST", "PATCH").allowedHeaders("Authorization", "Content-Type");
        }
    }

    // The fix: one CorsConfigurationSource bean, used by Spring Security's CorsFilter before authentication.
    @Configuration
    @ConditionalOnProperty(name = "rr.cors", havingValue = "security")
    static class ForSecurity {
        @Bean
        UrlBasedCorsConfigurationSource corsConfigurationSource() {
            CorsConfiguration web = new CorsConfiguration();
            web.setAllowedOrigins(List.of("http://localhost:5173"));          // exact origins, never "*" with credentials
            web.setAllowedMethods(List.of("GET", "POST", "PATCH"));
            web.setAllowedHeaders(List.of("Authorization", "Content-Type"));
            web.setMaxAge(Duration.ofMinutes(30));                            // browsers cache the preflight
            UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
            source.registerCorsConfiguration("/orders/**", web);
            return source;
        }
    }
}
