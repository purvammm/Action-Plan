package in.rasoirush.dispatch;

import java.time.Clock;

import org.springframework.beans.factory.BeanRegistrar;
import org.springframework.beans.factory.BeanRegistry;
import org.springframework.core.env.Environment;

// One DispatchQueue bean per dark store, decided by configuration at start-up.
class DarkStoreRegistrar implements BeanRegistrar {

    @Override
    public void register(BeanRegistry registry, Environment env) {
        for (String code : env.getRequiredProperty("rasoi.stores", String[].class)) {
            registry.registerBean("dispatchQueue-" + code, DispatchQueue.class, spec -> spec
                    .description("Dispatch queue for " + code)
                    .supplier(context -> new DispatchQueue(code, context.bean(Clock.class))));
        }
        if (env.matchesProfiles("drone-pilot") && !registry.containsBean("droneQueue")) {
            registry.registerBean("droneQueue", DispatchQueue.class, spec -> spec
                    .lazyInit()
                    .supplier(context -> new DispatchQueue("PNQ-BANER-DRONE", context.bean(Clock.class))));
        }
    }
}
