package in.rasoirush.inventory;

import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.SpringBootVersion;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.core.SpringVersion;

@SpringBootApplication
public class LifecycleApp {

    @Bean
    static DefinitionCounter definitionCounter() { return new DefinitionCounter(); }   // static: no config instance needed

    @Bean
    static TracingPostProcessor tracingPostProcessor() { return new TracingPostProcessor(); }

    @Bean
    StoreCode storeCode() { return new StoreCode("PNQ-BANER"); }

    @Bean(initMethod = "connect", destroyMethod = "disconnect")
    StockCache stockCache(StockRepository repository) { return new StockCache(repository); }

    // Boot runs ApplicationRunner beans after ApplicationStartedEvent and before ApplicationReadyEvent.
    @Bean
    ApplicationRunner useTheCache(StockCache cache) {
        return args -> {
            Log.step("runner", "runner", "ApplicationRunner: the bean you get is " + cache.getClass().getSimpleName());
            cache.units("RR-SKU-0042");
        };
    }

    public static void main(String[] args) {
        ConfigurableApplicationContext context = SpringApplication.run(LifecycleApp.class, args);
        Log.step("close", "close", "context.close()");
        context.close();
        Log.meta("springBoot", SpringBootVersion.getVersion());
        Log.meta("springFramework", SpringVersion.getVersion());
        Log.meta("java", System.getProperty("java.vendor.version", System.getProperty("java.version")));
    }
}
