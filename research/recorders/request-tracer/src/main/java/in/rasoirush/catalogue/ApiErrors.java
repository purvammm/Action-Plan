package in.rasoirush.catalogue;

import java.util.Comparator;
import java.util.List;

import org.jspecify.annotations.Nullable;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Maps failures to problem details, as the M04 lab does: framework exceptions through
 * ResponseEntityExceptionHandler, the catalogue's own exceptions through @ExceptionHandler methods.
 */
@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {

    record InvalidField(String pointer, String detail) {}

    @Override
    protected @Nullable ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<InvalidField> fields = ex.getBindingResult().getFieldErrors().stream()
                .map((e) -> new InvalidField("#/" + e.getField().replace('.', '/'), String.valueOf(e.getDefaultMessage())))
                .sorted(Comparator.comparing(InvalidField::pointer)).toList();
        ProblemDetail problem = ProblemType.VALIDATION_FAILED.problem(fields.size() + " field(s) are invalid");
        problem.setProperty("errors", fields);
        return handleExceptionInternal(ex, problem, headers, status, request);
    }

    /** Every framework exception passes here; the trace names the handler that built the answer. */
    @Override
    protected @Nullable ResponseEntity<Object> handleExceptionInternal(Exception ex, @Nullable Object body,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        Trace.log("resolvers", "ApiErrors (ResponseEntityExceptionHandler) answers " + ex.getClass().getSimpleName() + " with " + status.value());
        return super.handleExceptionInternal(ex, body, headers, status, request);
    }

    @ExceptionHandler
    ProblemDetail productNotFound(ProductNotFoundException ex) {
        Trace.log("resolvers", "ApiErrors.productNotFound answers ProductNotFoundException with 404");
        ProblemDetail problem = ProblemType.PRODUCT_NOT_FOUND.problem("No product with SKU " + ex.sku);
        problem.setProperty("sku", ex.sku);
        return problem;
    }

    @ExceptionHandler
    ProblemDetail insufficientStock(InsufficientStockException ex) {
        Trace.log("resolvers", "ApiErrors.insufficientStock answers InsufficientStockException with 422");
        ProblemDetail problem = ProblemType.INSUFFICIENT_STOCK.problem(
                "Stock of " + ex.sku + " at PNQ-BANER would go below zero: " + ex.onHand + " on hand, change " + ex.delta);
        problem.setProperty("sku", ex.sku);
        problem.setProperty("onHand", ex.onHand);
        return problem;
    }
}
