package in.rasoirush.catalogue;

import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.context.properties.source.ConfigurationProperty;
import org.springframework.boot.context.properties.source.ConfigurationPropertyName;
import org.springframework.boot.context.properties.source.ConfigurationPropertySource;
import org.springframework.boot.context.properties.source.ConfigurationPropertySources;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;

@SpringBootApplication
@EnableConfigurationProperties(CatalogueApplication.CatalogueProperties.class)
public class CatalogueApplication {

    @ConfigurationProperties("rasoi.catalogue")
    record CatalogueProperties(int pageSize) {}

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApplication.class, args).close();
    }

    /** Prints the bound value and the first property source that holds it, with its origin. */
    @Bean
    ApplicationRunner whereFrom(CatalogueProperties catalogue, Environment env) {
        ConfigurationPropertyName name = ConfigurationPropertyName.of("rasoi.catalogue.page-size");
        return args -> {
            for (ConfigurationPropertySource source : ConfigurationPropertySources.get(env)) {
                ConfigurationProperty property = source.getConfigurationProperty(name);
                if (property != null) {
                    System.out.println(">> page-size=" + catalogue.pageSize() + " from " + property.getOrigin());
                    return;
                }
            }
        };
    }
}
