import java.math.BigInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

class Brute {
    // A regular expression finds the spaces, the optional sign and the digits; BigInteger does the
    // arithmetic, so nothing can overflow; the value is clamped once at the end.
    public int myAtoi(String s) {
        Matcher m = Pattern.compile("^ *([+-]?[0-9]+)").matcher(s);
        if (!m.find()) return 0;
        BigInteger value = new BigInteger(m.group(1));
        BigInteger lo = BigInteger.valueOf(Integer.MIN_VALUE), hi = BigInteger.valueOf(Integer.MAX_VALUE);
        return value.max(lo).min(hi).intValue();
    }
}
