package in.rasoirush.dispatch;

import java.time.Clock;
import java.util.Arrays;

import org.springframework.context.annotation.AnnotationConfigApplicationContext;

public class DispatchApp {

    public static void main(String[] args) {
        boolean registrarOnly = args.length > 0 && args[0].equals("registrar-only");
        if (!registrarOnly) {
            System.out.println("== @Configuration (proxyBeanMethods = true)");
            try (var ctx = new AnnotationConfigApplicationContext(StoreConfig.class)) {
                System.out.println("config bean class: " + ctx.getBean(StoreConfig.class).getClass().getSimpleName());
                System.out.println("slaTimer uses the Clock bean: " + (ctx.getBean(SlaTimer.class).clock() == ctx.getBean(Clock.class)));
            }
            System.out.println("== @Configuration(proxyBeanMethods = false)");
            try (var ctx = new AnnotationConfigApplicationContext(LiteStoreConfig.class)) {
                Clock bean = ctx.getBean(Clock.class);
                System.out.println("config bean class: " + ctx.getBean(LiteStoreConfig.class).getClass().getSimpleName());
                System.out.println("slaTimer uses the Clock bean: " + (ctx.getBean("slaTimer", SlaTimer.class).clock() == bean));
                System.out.println("injectedSlaTimer uses the Clock bean: " + (ctx.getBean("injectedSlaTimer", SlaTimer.class).clock() == bean));
            }
        }
        try (var ctx = new AnnotationConfigApplicationContext(StoreConfig.class)) {
            System.out.println("== BeanRegistrar, active profiles " + Arrays.toString(ctx.getEnvironment().getActiveProfiles()));
            System.out.println("dispatch queues: " + ctx.getBeansOfType(DispatchQueue.class).keySet());
            System.out.println("dispatchQueue-BLR-HSR = " + ctx.getBean("dispatchQueue-BLR-HSR"));
        }
    }
}
