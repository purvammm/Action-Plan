package in.rasoirush.catalogue;

import java.net.URI;
import java.time.ZonedDateTime;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.accept.ApiVersionDeprecationHandler;
import org.springframework.web.accept.StandardApiVersionDeprecationHandler;

/**
 * Version 1.0 is deprecated now that 2.0 exists (RFC 9745 and RFC 8594, lesson 4.6). Boot passes
 * an ApiVersionDeprecationHandler bean to the MVC API versioning configuration.
 */
@Configuration(proxyBeanMethods = false)
class VersionDeprecation {

    @Bean
    ApiVersionDeprecationHandler deprecationHandler() {
        StandardApiVersionDeprecationHandler handler = new StandardApiVersionDeprecationHandler();
        handler.configureVersion("1.0")
                .setDeprecationDate(ZonedDateTime.parse("2027-01-15T00:00:00+05:30[Asia/Kolkata]"))
                .setDeprecationLink(URI.create("https://developer.rasoirush.in/catalogue/migrate-to-v2"))
                .setSunsetDate(ZonedDateTime.parse("2027-07-01T00:00:00+05:30[Asia/Kolkata]"));
        return handler;
    }
}
