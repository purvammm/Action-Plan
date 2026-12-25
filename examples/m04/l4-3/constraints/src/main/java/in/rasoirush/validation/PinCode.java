package in.rasoirush.validation;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.ReportAsSingleViolation;
import jakarta.validation.constraints.Pattern;

/** A composed constraint: six digits, the first one 1 to 9. Null is valid; add @NotNull if required. */
@Pattern(regexp = "[1-9][0-9]{5}")
@ReportAsSingleViolation
@Constraint(validatedBy = {})
@Target({ ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.TYPE_USE })
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface PinCode {
    String message() default "must be a 6-digit PIN code";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
