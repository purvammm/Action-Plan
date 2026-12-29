package in.rasoirush.catalogue;

import java.net.URI;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;

/**
 * The catalogue API's error catalogue (lesson 4.4): one stable type URI, title and status per
 * problem. A type is permanent: never reuse it for another meaning, never change its title.
 * Framework exceptions get their types from messages.properties.
 */
enum ProblemType {

    VALIDATION_FAILED("validation-failed", "Request validation failed", HttpStatus.BAD_REQUEST),
    INVALID_CURSOR("invalid-cursor", "Invalid page cursor", HttpStatus.BAD_REQUEST),
    PRODUCT_NOT_FOUND("product-not-found", "Product not found", HttpStatus.NOT_FOUND),
    PRODUCT_EXISTS("product-exists", "Product already exists", HttpStatus.CONFLICT),
    PRECONDITION_FAILED("precondition-failed", "Product changed since you read it", HttpStatus.PRECONDITION_FAILED),
    PRECONDITION_REQUIRED("precondition-required", "If-Match required", HttpStatus.PRECONDITION_REQUIRED),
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

    URI type() {
        return this.type;
    }

    String title() {
        return this.title;
    }

    HttpStatus status() {
        return this.status;
    }

    ProblemDetail problem(String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(this.status, detail);
        problem.setType(this.type);
        problem.setTitle(this.title);
        return problem;
    }
}
