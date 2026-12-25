package in.rasoirush.config;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class DeliveryPricing {

    private final BigDecimal fee;
    private final BigDecimal freeAbove;
    private final int promiseMinutes;
    private final String[] storeArray;
    private final List<String> storeList;

    public DeliveryPricing(@Value("${rasoi.delivery.fee}") BigDecimal fee,
                           @Value("${rasoi.delivery.free-above}") BigDecimal freeAbove,
                           @Value("${rasoi.delivery.promise-minutes:20}") int promiseMinutes,   // default after the colon
                           @Value("${rasoi.stores}") String[] storeArray,
                           @Value("${rasoi.stores}") List<String> storeList) {
        this.fee = fee;
        this.freeAbove = freeAbove;
        this.promiseMinutes = promiseMinutes;
        this.storeArray = storeArray;
        this.storeList = storeList;
    }

    public BigDecimal feeFor(BigDecimal basket) {
        return basket.compareTo(freeAbove) >= 0 ? new BigDecimal("0.00") : fee;
    }

    @Override
    public String toString() {
        return "promise " + promiseMinutes + " min, free above ₹" + freeAbove
                + ", stores as String[]: " + storeArray.length + " entries, as List<String>: " + storeList.size() + " entry";
    }
}
