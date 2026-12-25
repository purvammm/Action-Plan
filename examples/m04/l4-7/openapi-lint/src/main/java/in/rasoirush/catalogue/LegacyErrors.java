package in.rasoirush.catalogue;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** An older handler for the bare controller: a home-made error body instead of a problem detail. */
@RestControllerAdvice(assignableTypes = BareProductController.class)
class LegacyErrors {

    record ErrorBody(String error, String message) {}

    @ExceptionHandler(IllegalStateException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    ErrorBody conflict(IllegalStateException ex) {
        return new ErrorBody("CONFLICT", "SKU already exists");
    }
}
