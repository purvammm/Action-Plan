package in.rasoirush.catalogue;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import org.jspecify.annotations.Nullable;

import org.springframework.context.MessageSourceResolvable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.validation.method.ParameterErrors;
import org.springframework.validation.method.ParameterValidationResult;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Maps every failure to the catalogue (lesson 4.4). Framework exceptions come from
 * ResponseEntityExceptionHandler; anything unmapped is rendered by Framework 7.1's
 * ProblemDetailExceptionHandler as a 500 without detail (see ProblemConfig).
 */
@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {

    /** RFC 9457, section 3 style: where the problem is, and what it is. */
    record InvalidField(String pointer, String detail) {
    }

    record InvalidParameter(String parameter, String detail) {
    }

    /** A @Valid body on a method without constraints on its other parameters (POST /products). */
    @Override
    protected @Nullable ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<InvalidField> fields = fields(ex.getBindingResult().getFieldErrors());
        return handleExceptionInternal(ex, validationFailed(fields, List.of()), headers, status, request);
    }

    /**
     * Constraints on path variables and query parameters (lesson 4.3). When a method has them, as
     * PUT /products/{sku} does, Spring MVC validates its @Valid body in the same step and reports the
     * body's errors here too, as ParameterErrors: those keep their JSON Pointers.
     */
    @Override
    protected @Nullable ResponseEntity<Object> handleHandlerMethodValidationException(HandlerMethodValidationException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<InvalidField> fields = new ArrayList<>();
        List<InvalidParameter> parameters = new ArrayList<>();
        for (ParameterValidationResult result : ex.getParameterValidationResults()) {
            if (result instanceof ParameterErrors errors) {
                fields.addAll(fields(errors.getFieldErrors()));
                continue;
            }
            for (MessageSourceResolvable error : result.getResolvableErrors()) {
                parameters.add(new InvalidParameter(String.valueOf(result.getMethodParameter().getParameterName()),
                        String.valueOf(error.getDefaultMessage())));
            }
        }
        parameters.sort(Comparator.comparing(InvalidParameter::parameter));
        return handleExceptionInternal(ex, validationFailed(fields, parameters), headers, status, request);
    }

    @ExceptionHandler
    ProblemDetail productNotFound(ProductNotFoundException ex) {
        ProblemDetail problem = ProblemType.PRODUCT_NOT_FOUND.problem("No product with SKU " + ex.sku);
        problem.setProperty("sku", ex.sku);
        return problem;
    }

    @ExceptionHandler
    ProblemDetail productExists(ProductExistsException ex) {
        ProblemDetail problem = ProblemType.PRODUCT_EXISTS.problem("A product with SKU " + ex.sku + " already exists");
        problem.setProperty("sku", ex.sku);
        return problem;
    }

    @ExceptionHandler
    ProblemDetail invalidCursor(InvalidCursorException ex) {
        return ProblemType.INVALID_CURSOR.problem(ex.getMessage());
    }

    @ExceptionHandler
    ProblemDetail preconditionRequired(PreconditionRequiredException ex) {
        ProblemDetail problem = ProblemType.PRECONDITION_REQUIRED.problem(
                "Send If-Match with the ETag you read, so that an update never overwrites a change you have not seen");
        problem.setProperty("sku", ex.sku);
        return problem;
    }

    @ExceptionHandler
    ResponseEntity<ProblemDetail> preconditionFailed(PreconditionFailedException ex) {
        ProblemDetail problem = ProblemType.PRECONDITION_FAILED.problem(
                "Product " + ex.sku + " changed since you read it; read it again and reapply your change");
        problem.setProperty("sku", ex.sku);
        ResponseEntity.BodyBuilder response = ResponseEntity.status(ProblemType.PRECONDITION_FAILED.status());
        if (ex.currentEtag != null) {
            problem.setProperty("currentEtag", ex.currentEtag);
            response.eTag(ex.currentEtag);
        }
        return response.body(problem);
    }

    private static ProblemDetail validationFailed(List<InvalidField> fields, List<InvalidParameter> parameters) {
        String detail = fields.isEmpty() ? parameters.size() + " parameter(s) are invalid"
                : parameters.isEmpty() ? fields.size() + " field(s) are invalid"
                : fields.size() + " field(s) and " + parameters.size() + " parameter(s) are invalid";
        ProblemDetail problem = ProblemType.VALIDATION_FAILED.problem(detail);
        List<Object> errors = new ArrayList<>(fields);
        errors.addAll(parameters);
        problem.setProperty("errors", errors);
        return problem;
    }

    private static List<InvalidField> fields(List<FieldError> errors) {
        return errors.stream()
                .map((e) -> new InvalidField(pointer(e.getField()), String.valueOf(e.getDefaultMessage())))
                .sorted(Comparator.comparing(InvalidField::pointer))
                .toList();
    }

    /** "lines[0].quantity" becomes the JSON Pointer "#/lines/0/quantity". */
    static String pointer(String field) {
        return "#/" + field.replace("[", "/").replace("]", "").replace('.', '/');
    }
}
