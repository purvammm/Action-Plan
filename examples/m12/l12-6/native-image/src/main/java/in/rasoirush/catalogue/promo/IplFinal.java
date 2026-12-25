package in.rasoirush.catalogue.promo;

/** 10% off during the IPL final. */
public class IplFinal implements PromoRule {
    @Override
    public long apply(long pricePaise) {
        return pricePaise * 90 / 100;
    }
}
