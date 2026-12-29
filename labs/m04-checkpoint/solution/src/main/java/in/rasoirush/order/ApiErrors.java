package in.rasoirush.order;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import org.jspecify.annotations.Nullable;

import org.springframework.context.MessageSourceResolvable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.validation.method.ParameterErrors;
import org.springframework.validation.method.ParameterValidationResult;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Every failure as the problem detail openapi.yaml specifies (RFC 9457, lesson 4.4). */
@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {

    record InvalidField(String pointer, String detail) {
    }

    record InvalidParameter(String parameter, String detail) {
    }

    @ExceptionHandler
    ProblemDetail storeNotFound(UnknownStoreException e) {
        ProblemDetail problem = Problems.problem(HttpStatus.NOT_FOUND, "store-not-found", "Store not found",
                "No store with code " + e.storeCode());
        problem.setProperty("storeCode", e.storeCode());
        return problem;
    }

    @ExceptionHandler
    ProblemDetail slotNotFound(UnknownSlotException e) {
        ProblemDetail problem = Problems.problem(HttpStatus.NOT_FOUND, "slot-not-found", "Slot not found",
                "Store " + e.storeCode() + " has no slot " + e.slotId() + " today");
        problem.setProperty("storeCode", e.storeCode());
        problem.setProperty("slotId", e.slotId());
        return problem;
    }

    @ExceptionHandler
    ProblemDetail slotFull(SlotFullException e) {
        ProblemDetail problem = Problems.problem(HttpStatus.CONFLICT, "slot-full", "Slot full",
                "Slot " + e.slotId() + " has no place left");
        problem.setProperty("slotId", e.slotId());
        return problem;
    }

    @ExceptionHandler
    ProblemDetail deliveryNotAvailable(DeliveryNotAvailableException e) {
        ProblemDetail problem = Problems.problem(HttpStatus.UNPROCESSABLE_CONTENT, "delivery-not-available",
                "Delivery not available", "Store " + e.storeCode() + " does not deliver to PIN code " + e.pinCode());
        problem.setProperty("storeCode", e.storeCode());
        problem.setProperty("pinCode", e.pinCode());
        return problem;
    }

    /** @Valid @RequestBody without method validation on the same method. */
    @Override
    protected @Nullable ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<InvalidField> fields = fields(ex.getBindingResult().getFieldErrors());
        return handleExceptionInternal(ex, validationFailed(fields, List.of()), headers, status, request);
    }

    /**
     * Constraints on path variables and query parameters. When a method has them, Spring MVC
     * validates its @Valid body in the same step and reports the body's errors here as well.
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

    @Override
    protected @Nullable ResponseEntity<Object> handleMissingServletRequestParameter(MissingServletRequestParameterException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        ProblemDetail problem = validationFailed(List.of(), List.of(new InvalidParameter(ex.getParameterName(), "is required")));
        return handleExceptionInternal(ex, problem, headers, status, request);
    }

    @Override
    protected @Nullable ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        ProblemDetail problem = Problems.problem(HttpStatus.BAD_REQUEST, "malformed-body", "Malformed request body",
                "The request body is not valid JSON for this operation");
        return handleExceptionInternal(ex, problem, headers, status, request);
    }

    private static ProblemDetail validationFailed(List<InvalidField> fields, List<InvalidParameter> parameters) {
        String detail = fields.isEmpty() ? parameters.size() + " parameter(s) are invalid"
                : parameters.isEmpty() ? fields.size() + " field(s) are invalid"
                : fields.size() + " field(s) and " + parameters.size() + " parameter(s) are invalid";
        ProblemDetail problem = Problems.problem(HttpStatus.BAD_REQUEST, "validation-failed", "Request validation failed", detail);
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

    /** "deliverTo.pinCode" becomes the JSON Pointer "#/deliverTo/pinCode". */
    static String pointer(String field) {
        return "#/" + field.replace("[", "/").replace("]", "").replace('.', '/');
    }
}
