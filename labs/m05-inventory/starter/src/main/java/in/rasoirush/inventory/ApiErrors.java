package in.rasoirush.inventory;

import java.net.URI;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import in.rasoirush.inventory.ReservationOutcome.Rejected;

/** The inventory part of the Rasoi Rush error catalogue (lesson 4.4). */
@RestControllerAdvice
class ApiErrors {

    static final String TYPES = "https://api.rasoirush.in/problems/";

    static ProblemDetail insufficientStock(Rejected rejected) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                "Only %d of %s left at %s".formatted(rejected.available(), rejected.sku(), rejected.storeCode()));
        problem.setType(URI.create(TYPES + "insufficient-stock"));
        problem.setTitle("Not enough stock");
        problem.setProperty("storeCode", rejected.storeCode());
        problem.setProperty("sku", rejected.sku());
        problem.setProperty("requested", rejected.requested());
        problem.setProperty("available", rejected.available());
        return problem;
    }

    @ExceptionHandler
    ProblemDetail unknownStock(UnknownStockException e) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND,
                "Store %s does not stock %s".formatted(e.storeCode(), e.sku()));
        problem.setType(URI.create(TYPES + "stock-not-found"));
        problem.setTitle("Stock not found");
        problem.setProperty("storeCode", e.storeCode());
        problem.setProperty("sku", e.sku());
        return problem;
    }
}
