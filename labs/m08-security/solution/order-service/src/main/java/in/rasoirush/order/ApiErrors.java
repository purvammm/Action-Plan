package in.rasoirush.order;

import java.net.URI;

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
        return problem;
    }
}
