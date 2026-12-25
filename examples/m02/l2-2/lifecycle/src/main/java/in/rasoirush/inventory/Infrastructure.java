package in.rasoirush.inventory;

import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.ContextRefreshedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

// Works on bean definitions, before any application bean exists.
class DefinitionCounter implements BeanFactoryPostProcessor {
    @Override
    public void postProcessBeanFactory(org.springframework.beans.factory.config.ConfigurableListableBeanFactory factory) {
        Log.step("BFPP", factory.getBeanDefinitionCount() + " bean definitions; stockCache created yet? "
                + factory.containsSingleton("stockCache"));
    }
}

// Sees every bean instance around its init callbacks.
class TracingPostProcessor implements BeanPostProcessor {
    @Override
    public Object postProcessBeforeInitialization(Object bean, String name) {
        if (name.equals("stockCache")) Log.step("BPP", "before init: " + bean.getClass().getSimpleName());
        return bean;
    }

    @Override
    public Object postProcessAfterInitialization(Object bean, String name) {
        if (name.equals("stockCache")) Log.step("BPP", "after init: " + bean.getClass().getSimpleName());
        return bean;
    }
}

@Aspect
@Component
class AuditAspect {   // advises StockCache, so the container must hand out a proxy
    @Before("execution(* in.rasoirush.inventory.StockCache.units(..))")
    void audit() { Log.step("advice", "@Before units(..) on the proxy"); }
}

@Component
class LifecycleEvents implements SmartInitializingSingleton {
    @Override
    public void afterSingletonsInstantiated() { Log.step("ready", "SmartInitializingSingleton: all singletons created"); }

    @EventListener
    void on(ContextRefreshedEvent e) { Log.step("event", "ContextRefreshedEvent"); }

    @EventListener
    void on(ContextClosedEvent e) { Log.step("event", "ContextClosedEvent"); }
}
