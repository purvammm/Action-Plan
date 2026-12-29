package in.rasoirush.catalogue.validation;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.ReportAsSingleViolation;
import jakarta.validation.constraints.Pattern;

/**
 * A Rasoi Rush SKU such as RR-SKU-0042: a composed constraint (lesson 4.3). No code runs; the
 * pattern does the work and reports one violation with this message. null is valid: add @NotNull.
 */
@Documented
@Pattern(regexp = "RR-SKU-[0-9]{4}")
@ReportAsSingleViolation
@Constraint(validatedBy = {})
@Target({ ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.TYPE_USE })
@Retention(RetentionPolicy.RUNTIME)
public @interface Sku {

    String message() default "must be a SKU such as RR-SKU-0042";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
