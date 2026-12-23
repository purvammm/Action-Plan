package in.seatsaathi.booking;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/**
 * booking-api: holds a seat in Valkey, stores the booking in PostgreSQL and queues the ticket PDF.
 *
 * <p>Port 8080 serves {@code POST /api/bookings} and {@code GET /api/bookings/{id}}; Actuator
 * listens on 8081.
 */
@SpringBootApplication
@ConfigurationPropertiesScan
public class BookingApiApplication {

    public static void main(String[] args) {
        SpringApplication.run(BookingApiApplication.class, args);
    }
}
