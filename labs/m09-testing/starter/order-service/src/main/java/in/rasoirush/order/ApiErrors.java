package in.rasoirush.order;

import java.net.URI;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import in.rasoirush.order.domain.Checkout.OutOfStockException;
import in.rasoirush.order.domain.Checkout.PaymentDeclinedException;
import in.rasoirush.order.domain.Checkout.UnknownOrderException;

/** The order part of the Rasoi Rush error catalogue (lesson 4.4). */
@RestControllerAdvice
class ApiErrors {

    static final String TYPES = "https://api.rasoirush.in/problems/";

    @ExceptionHandler
    ProblemDetail unknownOrder(UnknownOrderException e) {
        return problem(HttpStatus.NOT_FOUND, "order-not-found", "Order not found", e.getMessage());
    }

    @ExceptionHandler
    ProblemDetail outOfStock(OutOfStockException e) {
        return problem(HttpStatus.CONFLICT, "out-of-stock", "Out of stock", e.getMessage());
    }

    @ExceptionHandler
    ProblemDetail declined(PaymentDeclinedException e) {
        return problem(HttpStatus.UNPROCESSABLE_CONTENT, "payment-declined", "Payment declined", e.getMessage());
    }

    private static ProblemDetail problem(HttpStatus status, String type, String title, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create(TYPES + type));
        problem.setTitle(title);
        return problem;
    }
}
