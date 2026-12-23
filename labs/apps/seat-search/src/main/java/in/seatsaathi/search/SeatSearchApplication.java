package in.seatsaathi.search;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * seat-search: SeatSaathi's read-heavy seat availability API.
 *
 * <p>Port 8080 serves {@code GET /api/seats}; Actuator listens on 8081. Valkey is optional:
 * without it the service still answers, it just cannot see seat holds or bookings.
 */
@SpringBootApplication
public class SeatSearchApplication {

    public static void main(String[] args) {
        SpringApplication.run(SeatSearchApplication.class, args);
    }
}
