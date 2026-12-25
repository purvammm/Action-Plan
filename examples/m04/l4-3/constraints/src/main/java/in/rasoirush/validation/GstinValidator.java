package in.rasoirush.validation;

import java.util.regex.Pattern;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

/**
 * 2-digit state code, 10-character PAN, entity number, the letter Z, then a check character
 * computed from the first 14 characters (mod 36, alternating weights 1 and 2).
 */
public class GstinValidator implements ConstraintValidator<Gstin, String> {

    private static final Pattern FORMAT = Pattern.compile("[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]");
    private static final String CODE_POINTS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null) {
            return true;                                   // leave "required" to @NotNull
        }
        if (!FORMAT.matcher(value).matches()) {
            return false;
        }
        if (checkCharacter(value.substring(0, 14)) != value.charAt(14)) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate("check character does not match").addConstraintViolation();
            return false;
        }
        return true;
    }

    static char checkCharacter(String first14) {
        int sum = 0;
        for (int i = 0; i < first14.length(); i++) {
            int product = CODE_POINTS.indexOf(first14.charAt(i)) * (i % 2 == 0 ? 1 : 2);
            sum += product / 36 + product % 36;
        }
        return CODE_POINTS.charAt((36 - sum % 36) % 36);
    }
}
