import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.time.format.DateTimeFormatter;

public class MoneyAndTime {

    // The delivery promise depends on "now", so the clock is injected.
    record DeliveryPromise(Clock clock) {
        boolean late(Instant placedAt) {
            return Duration.between(placedAt, clock.instant()).toMinutes() > 20;
        }
    }

    public static void main(String[] args) {
        // 1. double cannot represent most decimal fractions exactly
        System.out.println("0.1 + 0.2 as double  = " + (0.1 + 0.2));
        System.out.println("new BigDecimal(0.1)  = " + new BigDecimal(0.1));
        System.out.println("BigDecimal(\"0.1\")    = " + new BigDecimal("0.1"));

        // 2. equals compares scale too; compareTo compares the value
        System.out.println("30.0 equals 30.00    = " + new BigDecimal("30.0").equals(new BigDecimal("30.00")));
        System.out.println("30.0 compareTo 30.00 = " + new BigDecimal("30.0").compareTo(new BigDecimal("30.00")));

        // 3. an illustrative 5% tax on Rs 30.10, three rounding modes
        BigDecimal tax = new BigDecimal("30.10").multiply(new BigDecimal("0.05"));
        System.out.println("raw tax              = " + tax);
        for (RoundingMode m : new RoundingMode[] {RoundingMode.HALF_UP, RoundingMode.HALF_EVEN, RoundingMode.DOWN}) {
            System.out.println("tax " + String.format("%-9s", m) + "        = " + tax.setScale(2, m));
        }
        System.out.println("1.005 HALF_UP -> " + new BigDecimal("1.005").setScale(2, RoundingMode.HALF_UP)
                + ", HALF_EVEN -> " + new BigDecimal("1.005").setScale(2, RoundingMode.HALF_EVEN)
                + "; 1.015 HALF_EVEN -> " + new BigDecimal("1.015").setScale(2, RoundingMode.HALF_EVEN));
        try {
            new BigDecimal("100").divide(new BigDecimal("3"));
        } catch (ArithmeticException e) {
            System.out.println("100 / 3 without a scale: " + e.getMessage());
        }

        // 4. one instant, two time zones
        Instant placed = Instant.parse("2027-03-14T18:25:00Z");
        System.out.println("placed (UTC)         = " + placed);
        System.out.println("placed (Pune)        = " + placed.atZone(ZoneId.of("Asia/Kolkata")).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME));
        System.out.println("placed (Amsterdam)   = " + placed.atZone(ZoneId.of("Europe/Amsterdam")).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME));

        // 5. a fixed clock makes "is it late?" testable
        Clock at19 = Clock.fixed(Instant.parse("2027-03-14T18:46:00Z"), ZoneOffset.UTC);
        Clock at18 = Clock.offset(at19, Duration.ofMinutes(-2));
        System.out.println("late at 18:46 UTC?   = " + new DeliveryPromise(at19).late(placed));
        System.out.println("late at 18:44 UTC?   = " + new DeliveryPromise(at18).late(placed));
    }
}
