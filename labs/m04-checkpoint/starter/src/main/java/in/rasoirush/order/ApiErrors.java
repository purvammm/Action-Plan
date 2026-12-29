package in.rasoirush.order;

import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Every failure as the problem detail openapi.yaml specifies (RFC 9457, lesson 4.4).
 * ResponseEntityExceptionHandler already renders Spring MVC's own exceptions as problem details;
 * override its methods where the specification asks for a different type or body, and add an
 * @ExceptionHandler for each exception that SlotBook throws. Problems.problem(...) builds one.
 */
@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {

    /** One entry of "errors" for a body field: a JSON Pointer and a message. */
    record InvalidField(String pointer, String detail) {
    }

    /** One entry of "errors" for a path variable or a query parameter. */
    record InvalidParameter(String parameter, String detail) {
    }

    /** "deliverTo.pinCode" becomes the JSON Pointer "#/deliverTo/pinCode". */
    static String pointer(String field) {
        return "#/" + field.replace("[", "/").replace("]", "").replace('.', '/');
    }
}
