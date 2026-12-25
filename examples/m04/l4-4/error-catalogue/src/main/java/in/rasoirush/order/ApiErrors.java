package in.rasoirush.order;

import java.util.Comparator;
import java.util.List;

import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

import in.rasoirush.order.OrderController.DeliveryNotAvailableException;
import in.rasoirush.order.OrderController.ProductNotFoundException;

/** Maps exceptions to the catalogue. Framework exceptions come from ResponseEntityExceptionHandler. */
@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {

    record InvalidField(String pointer, String detail) {}

    @Override
    protected @Nullable ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<InvalidField> errors = ex.getBindingResult().getFieldErrors().stream()
                .sorted(Comparator.comparing(FieldError::getField))
                .map(e -> new InvalidField(pointer(e.getField()), e.getDefaultMessage()))
                .toList();
        ProblemDetail problem = ProblemType.VALIDATION_FAILED.problem(errors.size() + " field(s) are invalid");
        problem.setProperty("errors", errors);                         // RFC 9457, section 3 style
        return handleExceptionInternal(ex, problem, headers, status, request);
    }

    @ExceptionHandler
    ProblemDetail productNotFound(ProductNotFoundException ex) {
        ProblemDetail problem = ProblemType.PRODUCT_NOT_FOUND.problem("No product with SKU " + ex.sku);
        problem.setProperty("sku", ex.sku);
        return problem;
    }

    @ExceptionHandler
    ProblemDetail deliveryNotAvailable(DeliveryNotAvailableException ex) {
        ProblemDetail problem = ProblemType.DELIVERY_NOT_AVAILABLE.problem(
                "Store " + ex.storeCode + " does not deliver to PIN code " + ex.pinCode);
        problem.setProperty("storeCode", ex.storeCode);
        problem.setProperty("pinCode", ex.pinCode);
        return problem;
    }

    /** "lines[0].quantity" becomes the JSON Pointer "#/lines/0/quantity". */
    static String pointer(String field) {
        return "#/" + field.replace("[", "/").replace("]", "").replace('.', '/');
    }
}
