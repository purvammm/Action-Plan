package in.seatsaathi.booking;

import java.net.URI;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * {@code POST /api/bookings} answers 201 with the booking and a {@code Location} header;
 * {@code GET /api/bookings/SS-BLR-2027-000481} answers 200 or 404. Errors are problem details.
 */
@RestController
@RequestMapping("/api/bookings")
class BookingController {

    private static final Logger log = LoggerFactory.getLogger(BookingController.class);

    private final BookingService service;

    BookingController(BookingService service) {
        this.service = service;
    }

    @PostMapping
    ResponseEntity<Booking> create(@RequestBody(required = false) BookingRequest request) {
        Booking booking = service.book(request);
        return ResponseEntity.created(URI.create("/api/bookings/" + booking.id())).body(booking);
    }

    @GetMapping("/{id}")
    Booking get(@PathVariable String id) {
        return service.find(id).orElseThrow(() -> new BookingProblem(HttpStatus.NOT_FOUND, "not_found",
                "No booking " + id + ". IDs look like SS-BLR-2027-000481."));
    }

    /** PostgreSQL down or timing out: say so, rather than a bare 500. */
    @ExceptionHandler(DataAccessException.class)
    ResponseEntity<ProblemDetail> databaseUnavailable(DataAccessException e) {
        log.error("Bookings database error: {}", e.getMostSpecificCause().getMessage());
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE,
                "The bookings database is unavailable. Try again shortly.");
        problem.setProperty("error", "database_unavailable");
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(problem);
    }
}
