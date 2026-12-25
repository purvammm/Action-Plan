package in.rasoirush.catalogue;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.info.Contact;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.servers.Server;

import org.springdoc.core.models.GroupedOpenApi;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
@OpenAPIDefinition(
        info = @Info(title = "Rasoi Rush catalogue API", version = "1.0",
                description = "Products and prices for the Rasoi Rush dark stores.",
                contact = @Contact(name = "Catalogue team", email = "catalogue@rasoirush.in")),
        servers = @Server(url = "https://api.rasoirush.in"))
public class CatalogueApplication {

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApplication.class, args);
    }

    // Two documents from one service, so the lint run can compare them: /v3/api-docs/{group}
    @Bean
    GroupedOpenApi bare() {
        return GroupedOpenApi.builder().group("bare").pathsToMatch("/bare/**").build();
    }

    @Bean
    GroupedOpenApi documented() {
        return GroupedOpenApi.builder().group("documented").pathsToMatch("/v1/**").build();
    }
}
