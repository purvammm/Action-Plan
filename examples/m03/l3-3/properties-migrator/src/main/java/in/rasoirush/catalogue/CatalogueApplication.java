package in.rasoirush.catalogue;

import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;

@SpringBootApplication
public class CatalogueApplication {

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApplication.class, args).close();
    }

    /** Reads the Boot 4 names of the two settings the old file meant to change. */
    @Bean
    ApplicationRunner effectiveSettings(Environment env) {
        return args -> System.out.println(">> spring.web.error.include-message="
                + env.getProperty("spring.web.error.include-message")
                + ", spring.servlet.encoding.force=" + env.getProperty("spring.servlet.encoding.force"));
    }
}
