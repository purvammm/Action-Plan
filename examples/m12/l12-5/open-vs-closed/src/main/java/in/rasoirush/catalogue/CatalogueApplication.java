package in.rasoirush.catalogue;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication
@RestController
public class CatalogueApplication {

    private volatile long frozenUntil;

    /** A product search that takes about 20 ms, unless the service is frozen. */
    @GetMapping("/products/search")
    String search(@RequestParam String q) throws InterruptedException {
        while (System.currentTimeMillis() < frozenUntil) {
            Thread.sleep(5);                    // a stop-the-world pause, a failover, a slow dependency
        }
        Thread.sleep(20);
        return "[{\"sku\":\"RR-SKU-0042\",\"name\":\"Toned milk 500 ml\"}]";
    }

    @PostMapping("/admin/freeze")
    String freeze(@RequestParam long ms) {
        frozenUntil = System.currentTimeMillis() + ms;
        return "frozen for " + ms + " ms";
    }

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApplication.class, args);
    }
}
