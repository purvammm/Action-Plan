package in.rasoirush.catalogue;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.http.client.InetAddressFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class OutboundHttpConfig {

    // Boot 4.1+: one InetAddressFilter bean applies to every auto-configured HTTP client.
    // Only addresses that match may be called; everything else fails with FilteredHostException.
    @Bean
    @ConditionalOnProperty(name = "rr.ssrf-filter", havingValue = "on")
    InetAddressFilter outboundAddresses() {
        return InetAddressFilter.externalAddresses()   // public, routable, not special-purpose
                .or("127.0.0.2");                       // demo only: 127.0.0.2 plays the merchant's image CDN
    }
}
