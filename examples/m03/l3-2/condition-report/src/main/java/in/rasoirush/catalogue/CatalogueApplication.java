package in.rasoirush.catalogue;

import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Profile;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.json.JsonMapper;

@SpringBootApplication
public class CatalogueApplication {

    record Product(String sku, String name, long pricePaise) {}

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApplication.class, args).close();
    }

    @Bean
    ApplicationRunner printProduct(JsonMapper mapper) {
        return args -> System.out.println(">> GET /products/RR-SKU-0042 -> "
                + mapper.writeValueAsString(new Product("RR-SKU-0042", "Toned milk 500 ml", 3000)));
    }

    // The bug: a hand-made mapper, added to switch one feature on.
    // Boot's JsonMapper backs off, and every spring.jackson.* property goes with it.
    @Bean
    @Profile("own-mapper")
    JsonMapper catalogueJsonMapper() {
        return JsonMapper.builder().enable(SerializationFeature.INDENT_OUTPUT).build();
    }

    // The fix: customise Boot's builder instead of replacing the mapper.
    @Bean
    @Profile("customizer")
    JsonMapperBuilderCustomizer indentOutput() {
        return builder -> builder.enable(SerializationFeature.INDENT_OUTPUT);
    }
}
