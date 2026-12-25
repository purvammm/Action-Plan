package in.rasoirush.catalogue;

import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class CatalogueApplication {

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(CatalogueApplication.class);
        // Registered before run(): a @Bean listener would miss every event before the refresh.
        app.addListeners(new StartupTrace());
        app.run(args).close();   // start, then close at once so the shutdown steps show too
    }

    @Bean
    ProductCatalogue productCatalogue() {
        return new ProductCatalogue();
    }

    @Bean
    ApplicationRunner warmUp(ProductCatalogue catalogue) {
        return args -> System.out.println(">>    ApplicationRunner: warm-up loaded " + catalogue.size() + " products");
    }

    static final class ProductCatalogue {
        ProductCatalogue() {
            System.out.println(">>    bean created: ProductCatalogue");
        }

        int size() {
            return 1;   // RR-SKU-0042, toned milk 500 ml
        }
    }
}
