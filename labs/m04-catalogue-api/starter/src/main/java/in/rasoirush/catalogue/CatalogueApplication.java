package in.rasoirush.catalogue;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.info.Contact;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.servers.Server;
import io.swagger.v3.oas.annotations.tags.Tag;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@OpenAPIDefinition(
        info = @Info(title = "Rasoi Rush catalogue API", version = "2.0",
                description = "Products and prices for the Rasoi Rush dark stores. Send the API version in the "
                        + "API-Version header; without it, version 1.0 answers.",
                contact = @Contact(name = "Catalogue team", email = "catalogue@rasoirush.in")),
        servers = @Server(url = "https://api.rasoirush.in", description = "Production"),
        tags = @Tag(name = "products", description = "The product catalogue"))
public class CatalogueApplication {

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApplication.class, args);
    }
}
