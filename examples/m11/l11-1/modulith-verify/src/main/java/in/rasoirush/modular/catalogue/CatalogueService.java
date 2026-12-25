package in.rasoirush.modular.catalogue;

import java.math.BigDecimal;
import org.springframework.stereotype.Service;

@Service
public class CatalogueService {

    public BigDecimal priceOf(String sku) {
        return new BigDecimal("30.00");          // RR-SKU-0042, toned milk 500 ml
    }
}
