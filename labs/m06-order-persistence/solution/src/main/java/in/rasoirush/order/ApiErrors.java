package in.rasoirush.order;

import java.net.URI;

import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** The order part of the Rasoi Rush error catalogue (lesson 4.4). */
@RestControllerAdvice
class ApiErrors {

    static final String TYPES = "https://api.rasoirush.in/problems/";

    @ExceptionHandler
    ProblemDetail orderNotFound(OrderNotFoundException e) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "No order " + e.orderNumber());
        problem.setType(URI.create(TYPES + "order-not-found"));
        problem.setTitle("Order not found");
        problem.setProperty("orderNumber", e.orderNumber());
        return problem;
    }

    /**
     * STEP 6: both conflict paths end here, the explicit version check and Hibernate's versioned
     * UPDATE that matched no row (ObjectOptimisticLockingFailureException is a subclass).
     */
    @ExceptionHandler
    ProblemDetail versionConflict(OptimisticLockingFailureException e) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                "The order was changed by someone else. Reload it and try again.");
        problem.setType(URI.create(TYPES + "order-version-conflict"));
        problem.setTitle("Order version conflict");
        return problem;
    }
}
