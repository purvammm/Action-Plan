package in.rasoirush.order;

import java.net.URI;

import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;

/** Builds the problem details of the catalogue in openapi.yaml: one type URI, title and status each. */
final class Problems {

    static final String TYPES = "https://api.rasoirush.in/problems/";

    private Problems() {
    }

    /** For example problem(HttpStatus.NOT_FOUND, "store-not-found", "Store not found", "No store with code ..."). */
    static ProblemDetail problem(HttpStatusCode status, String slug, String title, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create(TYPES + slug));
        problem.setTitle(title);
        return problem;
    }
}
