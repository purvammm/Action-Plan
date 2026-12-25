package in.rasoirush.validation;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

/** A GST identification number: format and check character. Null is valid. */
@Constraint(validatedBy = GstinValidator.class)
@Target({ ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.TYPE_USE })
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface Gstin {
    String message() default "{in.rasoirush.validation.Gstin.message}";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
