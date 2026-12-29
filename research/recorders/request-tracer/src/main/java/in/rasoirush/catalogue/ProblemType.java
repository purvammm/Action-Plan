package in.rasoirush.catalogue;

import java.net.URI;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;

/** The part of the M04 lab's error catalogue (lesson 4.4) that this endpoint can report. */
enum ProblemType {

    VALIDATION_FAILED("validation-failed", "Request validation failed", HttpStatus.BAD_REQUEST),
    PRODUCT_NOT_FOUND("product-not-found", "Product not found", HttpStatus.NOT_FOUND),
    INSUFFICIENT_STOCK("insufficient-stock", "Not enough stock", HttpStatus.UNPROCESSABLE_CONTENT),
    INTERNAL_ERROR("internal-error", "Internal error", HttpStatus.INTERNAL_SERVER_ERROR);

    static final String BASE = "https://api.rasoirush.in/problems/";

    private final URI type;
    private final String title;
    private final HttpStatus status;

    ProblemType(String slug, String title, HttpStatus status) {
        this.type = URI.create(BASE + slug);
        this.title = title;
        this.status = status;
    }

    URI type() { return this.type; }

    String title() { return this.title; }

    ProblemDetail problem(String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(this.status, detail);
        problem.setType(this.type);
        problem.setTitle(this.title);
        return problem;
    }
}
