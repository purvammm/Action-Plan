package in.rasoirush.catalogue;

import java.net.URI;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** The catalogue's problem details (RFC 9457); module 4 grows this into a full error catalogue. */
@RestControllerAdvice
class ApiErrors {

    private static final Logger log = LoggerFactory.getLogger(ApiErrors.class);
    static final String TYPES = "https://api.rasoirush.in/problems/";

    @ExceptionHandler
    ProblemDetail productNotFound(ProductNotFoundException e) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "No product with SKU " + e.sku());
        problem.setType(URI.create(TYPES + "product-not-found"));
        problem.setTitle("Product not found");
        problem.setProperty("sku", e.sku());
        return problem;
    }

    /**
     * PostgreSQL unreachable: answer 503 at once instead of a 500 with a stack trace. The log line
     * keeps the cause for the on-call engineer; the client sees no host name or SQL.
     */
    @ExceptionHandler
    ResponseEntity<ProblemDetail> databaseUnavailable(DataAccessException e) {
        log.atWarn().setMessage("catalogue database unavailable")
                .addKeyValue("cause", e.getMostSpecificCause().getClass().getName()).log();
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE,
                "The catalogue is temporarily unavailable; try again in a few seconds");
        problem.setType(URI.create(TYPES + "catalogue-unavailable"));
        problem.setTitle("Catalogue unavailable");
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).header(HttpHeaders.RETRY_AFTER, "5").body(problem);
    }
}
