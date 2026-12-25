package in.rasoirush.order;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.availability.AvailabilityChangeEvent;
import org.springframework.context.event.EventListener;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication
@RestController
public class OrderApplication {

    private static final Logger log = LoggerFactory.getLogger(OrderApplication.class);

    public static void main(String[] args) {
        SpringApplication.run(OrderApplication.class, args);
    }

    /** A slow request: building the GST invoice PDF takes about three seconds. */
    @GetMapping("/orders/{id}/invoice")
    String invoice(@PathVariable String id) throws InterruptedException {
        log.info("building invoice for {}", id);
        Thread.sleep(3000);
        log.info("invoice for {} done", id);
        return "invoice " + id;
    }

    @GetMapping("/orders/{id}")
    String order(@PathVariable String id) {
        return "order " + id;
    }

    @EventListener
    void availability(AvailabilityChangeEvent<?> event) {
        log.info("availability: {}", event.getState());
    }
}
