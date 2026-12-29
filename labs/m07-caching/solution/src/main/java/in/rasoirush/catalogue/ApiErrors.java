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

/** Maps every failure to the catalogue (lesson 4.4), as in lab 4. */
@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {

    record InvalidField(String pointer, String detail) {
    }

    record InvalidParameter(String parameter, String detail) {
    }

    @Override
    protected @Nullable ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return handleExceptionInternal(ex, validationFailed(fields(ex.getBindingResult().getFieldErrors()), List.of()),
                headers, status, request);
    }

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
        return handleExceptionInternal(ex, validationFailed(fields, parameters), headers, status, request);
    }

    @ExceptionHandler
    ProblemDetail productNotFound(ProductNotFoundException ex) {
        ProblemDetail problem = ProblemType.PRODUCT_NOT_FOUND.problem("No product with SKU " + ex.sku);
        problem.setProperty("sku", ex.sku);
        return problem;
    }

    @ExceptionHandler
    ProblemDetail preconditionRequired(PreconditionRequiredException ex) {
        return ProblemType.PRECONDITION_REQUIRED.problem("Send If-Match with the ETag you read");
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

    @ExceptionHandler
    ResponseEntity<ProblemDetail> idempotency(IdempotencyException ex) {
        ProblemType type = switch (ex.kind) {
            case MISSING -> ProblemType.IDEMPOTENCY_KEY_MISSING;
            case REUSED -> ProblemType.IDEMPOTENCY_KEY_REUSED;
            case IN_PROGRESS -> ProblemType.REQUEST_IN_PROGRESS;
        };
        ResponseEntity.BodyBuilder response = ResponseEntity.status(type.status());
        if (ex.kind == IdempotencyException.Kind.IN_PROGRESS) {
            response.header(HttpHeaders.RETRY_AFTER, "1");
        }
        return response.body(type.problem(ex.getMessage()));
    }

    private static ProblemDetail validationFailed(List<InvalidField> fields, List<InvalidParameter> parameters) {
        String detail = fields.isEmpty() ? parameters.size() + " parameter(s) are invalid" : fields.size() + " field(s) are invalid";
        ProblemDetail problem = ProblemType.VALIDATION_FAILED.problem(detail);
        List<Object> errors = new ArrayList<>(fields);
        errors.addAll(parameters);
        problem.setProperty("errors", errors);
        return problem;
    }

    private static List<InvalidField> fields(List<FieldError> errors) {
        return errors.stream().map((e) -> new InvalidField(pointer(e.getField()), String.valueOf(e.getDefaultMessage())))
                .sorted(Comparator.comparing(InvalidField::pointer)).toList();
    }

    static String pointer(String field) {
        return "#/" + field.replace("[", "/").replace("]", "").replace('.', '/');
    }
}
