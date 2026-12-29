package in.rasoirush.order;

import java.net.URI;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.client.RestClientException;

/** Business failures as RFC 9457 problem details (lesson 4.4). */
@RestControllerAdvice
class ApiErrors {

    private static final Logger log = LoggerFactory.getLogger(ApiErrors.class);

    @ExceptionHandler(UnknownSkuException.class)
    ProblemDetail unknownSku(UnknownSkuException e) {
        ProblemDetail problem = problem(HttpStatus.UNPROCESSABLE_CONTENT, "unknown-sku", e.getMessage());
        problem.setProperty("skus", e.skus());
        return problem;
    }

    /** catalogue-service or PaySetu failed or could not be reached. */
    @ExceptionHandler(RestClientException.class)
    ProblemDetail downstream(RestClientException e) {
        log.warn("checkout failed downstream: {}", e.toString());
        return problem(HttpStatus.BAD_GATEWAY, "downstream-unavailable", "A service that checkout needs did not answer");
    }

    private static ProblemDetail problem(HttpStatus status, String type, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create("https://api.rasoirush.in/problems/" + type));
        return problem;
    }
}
