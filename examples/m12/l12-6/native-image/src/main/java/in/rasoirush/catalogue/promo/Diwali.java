package in.rasoirush.catalogue.promo;

/** ₹5 off during Diwali week. */
public class Diwali implements PromoRule {
    @Override
    public long apply(long pricePaise) {
        return pricePaise - 500;
    }
}
