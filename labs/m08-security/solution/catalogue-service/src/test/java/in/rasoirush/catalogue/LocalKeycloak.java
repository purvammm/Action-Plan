package in.rasoirush.catalogue;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.DynamicPropertyRegistrar;

import in.rasoirush.testing.TestIssuer;

/**
 * Keycloak's stand-in for the tests: a TestIssuer serves the JWK Set on a local port, and only the
 * jwk-set-uri property is pointed at it. Issuer, audience and algorithm checks keep the values from
 * application.properties, so the tests exercise the real decoder configuration.
 */
@TestConfiguration(proxyBeanMethods = false)
class LocalKeycloak {

    @Bean(destroyMethod = "close")
    TestIssuer testIssuer() {
        return TestIssuer.start();
    }

    @Bean
    DynamicPropertyRegistrar jwkSetUri(TestIssuer issuer) {
        return registry -> registry.add("spring.security.oauth2.resourceserver.jwt.jwk-set-uri", issuer::jwkSetUri);
    }
}
