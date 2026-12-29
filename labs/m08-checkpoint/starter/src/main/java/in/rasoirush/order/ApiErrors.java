package in.rasoirush.order;

import java.net.URI;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** The order part of the Rasoi Rush error catalogue (lesson 4.4). */
@RestControllerAdvice
class ApiErrors {

    @ExceptionHandler
    ProblemDetail orderNotFound(OrderNotFoundException e) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
        problem.setType(URI.create("https://api.rasoirush.in/problems/order-not-found"));
        problem.setTitle("Order not found");
        return problem;
    }
}
