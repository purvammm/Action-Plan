package in.rasoirush.catalogue.validation;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

/**
 * An Indian GST identification number: 15 characters, the last one a check character computed
 * from the other 14 (lesson 4.3). null is valid: add @NotNull.
 */
@Documented
@Constraint(validatedBy = GstinValidator.class)
@Target({ ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.TYPE_USE })
@Retention(RetentionPolicy.RUNTIME)
public @interface Gstin {

    String message() default "{in.rasoirush.catalogue.validation.Gstin.message}";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
