package in.rasoirush.packing;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Scope;
import org.springframework.context.annotation.ScopedProxyMode;

// Not scanned (no @Configuration); ScopesApp registers it in a context of its own.
class ScopedProxyDemo {

    @Bean
    @Scope(value = "prototype", proxyMode = ScopedProxyMode.TARGET_CLASS)
    PickList pickList() { return new PickList(); }

    @Bean
    SharedListStation proxiedStation(PickList pickList) {   // receives a proxy, not a PickList
        return new SharedListStation(pickList);
    }
}
