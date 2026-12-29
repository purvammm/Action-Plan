package in.rasoirush.inventory;

import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.beans.factory.annotation.AnnotatedBeanDefinition;
import org.springframework.beans.factory.config.BeanDefinition;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.beans.factory.config.ConfigurableListableBeanFactory;
import org.springframework.beans.factory.config.SingletonBeanRegistry;
import org.springframework.beans.factory.support.BeanDefinitionRegistry;
import org.springframework.beans.factory.support.BeanDefinitionRegistryPostProcessor;
import org.springframework.boot.availability.AvailabilityChangeEvent;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.boot.context.event.ApplicationStartedEvent;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.ContextRefreshedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.type.MethodMetadata;
import org.springframework.stereotype.Component;
import org.springframework.util.ClassUtils;

// Sees the definitions after configuration classes and auto-configuration have registered them,
// then works on the bean factory, both before any application bean exists.
class DefinitionCounter implements BeanDefinitionRegistryPostProcessor {
    @Override
    public void postProcessBeanDefinitionRegistry(BeanDefinitionRegistry registry) {
        BeanDefinition definition = registry.getBeanDefinition("stockCache");
        MethodMetadata method = definition instanceof AnnotatedBeanDefinition annotated ? annotated.getFactoryMethodMetadata() : null;
        String source = method != null
                ? "@Bean " + ClassUtils.getShortName(method.getDeclaringClassName()) + "." + method.getMethodName() + "()"
                : String.valueOf(definition.getBeanClassName());
        boolean created = registry instanceof SingletonBeanRegistry singletons && singletons.containsSingleton("stockCache");
        Log.step("register", "register", "definition 'stockCache' from " + source + ", scope "
                + (definition.getScope() == null || definition.getScope().isEmpty() ? "singleton" : definition.getScope())
                + "; instance exists? " + created);
    }

    @Override
    public void postProcessBeanFactory(ConfigurableListableBeanFactory factory) {
        Log.step("bfpp", "BFPP", factory.getBeanDefinitionCount() + " bean definitions; stockCache created yet? "
                + factory.containsSingleton("stockCache"));
    }
}

// Sees every bean instance around its init callbacks.
class TracingPostProcessor implements BeanPostProcessor {
    @Override
    public Object postProcessBeforeInitialization(Object bean, String name) {
        if (name.equals("stockCache")) Log.step("bpp-before", "BPP", "before init: " + bean.getClass().getSimpleName());
        return bean;
    }

    @Override
    public Object postProcessAfterInitialization(Object bean, String name) {
        if (name.equals("stockCache")) Log.step("bpp-after", "BPP", "after init: " + bean.getClass().getSimpleName());
        return bean;
    }
}

@Aspect
@Component
class AuditAspect {   // advises StockCache, so the container must hand out a proxy
    @Before("execution(* in.rasoirush.inventory.StockCache.units(..))")
    void audit() { Log.step("advice", "advice", "@Before units(..) on the proxy"); }
}

@Component
class LifecycleEvents implements SmartInitializingSingleton {
    @Override
    public void afterSingletonsInstantiated() { Log.step("smart-init", "ready", "SmartInitializingSingleton: all singletons created"); }

    @EventListener
    void on(ContextRefreshedEvent e) { Log.step("context-refreshed", "event", "ContextRefreshedEvent"); }

    @EventListener
    void on(ApplicationStartedEvent e) { Log.step("app-started", "event", "ApplicationStartedEvent (Boot)"); }

    @EventListener
    void on(AvailabilityChangeEvent<?> e) { Log.step("availability-" + e.getState().toString().toLowerCase().replace('_', '-'), "event", "AvailabilityChangeEvent: " + e.getState().getClass().getSimpleName() + "." + e.getState()); }

    @EventListener
    void on(ApplicationReadyEvent e) { Log.step("app-ready", "event", "ApplicationReadyEvent (Boot)"); }

    @EventListener
    void on(ContextClosedEvent e) { Log.step("context-closed", "event", "ContextClosedEvent"); }
}
