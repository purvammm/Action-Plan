import java.math.BigDecimal;

class Pricing {
    static BigDecimal lineTotal(String unitPrice, int quantity) {
        return new BigDecimal(unitPrice).multiply(BigDecimal.valueOf(quantity));
    }
}
