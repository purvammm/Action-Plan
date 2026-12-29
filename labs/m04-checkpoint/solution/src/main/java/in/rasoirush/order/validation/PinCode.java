package in.rasoirush.order.validation;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.ReportAsSingleViolation;
import jakarta.validation.constraints.Pattern;

/** An Indian PIN code: six digits, not starting with 0 (lesson 4.3). null is valid: add @NotNull. */
@Documented
@Pattern(regexp = "[1-9][0-9]{5}")
@ReportAsSingleViolation
@Constraint(validatedBy = {})
@Target({ ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.TYPE_USE })
@Retention(RetentionPolicy.RUNTIME)
public @interface PinCode {

    String message() default "must be a 6-digit PIN code";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
