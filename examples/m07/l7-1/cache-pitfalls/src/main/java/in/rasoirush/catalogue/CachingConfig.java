package in.rasoirush.catalogue;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.Configuration;

/** Pitfall 3: without @EnableCaching, no cache interceptor exists and the annotations do nothing. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "rr.caching", havingValue = "on", matchIfMissing = true)
@EnableCaching
class CachingConfig {
}
