package in.seatsaathi.booking;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.ErrorResponseException;

/**
 * An error for the client, sent as an RFC 9457 problem detail with a short code in {@code error}:
 * {@code invalid_request} (400), {@code payment_declined} (402), {@code not_found} (404),
 * {@code seat_held} and {@code seat_taken} (409), {@code payment_unavailable} (502),
 * {@code holds_unavailable} and {@code database_unavailable} (503).
 */
class BookingProblem extends ErrorResponseException {

    BookingProblem(HttpStatus status, String code, String detail) {
        super(status, problem(status, code, detail), null);
    }

    private static ProblemDetail problem(HttpStatus status, String code, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setProperty("error", code);
        return problem;
    }

    String code() {
        Object code = getBody().getProperties() == null ? null : getBody().getProperties().get("error");
        return String.valueOf(code);
    }
}
