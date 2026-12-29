package in.rasoirush.catalogue.validation;

import java.util.regex.Pattern;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

/**
 * Checks the shape of a GSTIN, then recomputes its check character. The shape is a two-digit
 * state code (27 for Maharashtra), a ten-character PAN, an entity number, the letter Z and the
 * check character.
 */
public class GstinValidator implements ConstraintValidator<Gstin, String> {

    private static final Pattern SHAPE = Pattern.compile("[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]");
    private static final String CHARACTERS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null) {
            return true;   // "required" is @NotNull's job
        }
        if (!SHAPE.matcher(value).matches()) {
            return false;  // the default message: "must be a 15-character GSTIN"
        }
        if (value.charAt(14) != checkCharacter(value)) {
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate("check character does not match").addConstraintViolation();
            return false;
        }
        return true;
    }

    /** Each of the first 14 characters is worth 0 to 35, weighted 1, 2, 1, 2, ... */
    static char checkCharacter(String gstin) {
        // STEP 2: recompute the check character from the first 14 characters (lesson 4.3):
        //   1. each character's value is its position in CHARACTERS (0 to 35);
        //   2. multiply the values alternately by 1 and 2, starting with 1;
        //   3. add up the quotient and the remainder of each product divided by 36;
        //   4. the check character is CHARACTERS.charAt((36 - sum % 36) % 36).
        // Until then the validator trusts whatever the 15th character is.
        return gstin.charAt(14);
    }
}
