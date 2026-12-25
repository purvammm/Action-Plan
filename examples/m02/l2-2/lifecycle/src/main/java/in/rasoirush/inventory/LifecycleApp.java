package in.rasoirush.inventory;

import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.EnableAspectJAutoProxy;

@Configuration
@ComponentScan
@EnableAspectJAutoProxy
public class LifecycleApp {

    @Bean
    static DefinitionCounter definitionCounter() { return new DefinitionCounter(); }   // static: no config instance needed

    @Bean
    static TracingPostProcessor tracingPostProcessor() { return new TracingPostProcessor(); }

    @Bean
    StoreCode storeCode() { return new StoreCode("PNQ-BANER"); }

    @Bean(initMethod = "connect", destroyMethod = "disconnect")
    StockCache stockCache(StockRepository repository) { return new StockCache(repository); }

    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(LifecycleApp.class);
        StockCache cache = ctx.getBean(StockCache.class);
        System.out.println("-- running: the bean you get is " + cache.getClass().getSimpleName());
        cache.units("RR-SKU-0042");
        System.out.println("-- ctx.close()");
        ctx.close();
    }
}
