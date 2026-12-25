package in.rasoirush.inventory.report;

import in.rasoirush.inventory.Sku;
import in.rasoirush.inventory.StockCounter;

import java.util.List;

import org.apache.commons.lang3.StringUtils;

/** The shelf report a store manager reads at the start of a shift. */
public final class ShelfReport {

    private ShelfReport() {}

    public static String render(String store, StockCounter counter, List<Sku> skus) {
        StringBuilder report = new StringBuilder(store).append('\n');
        for (Sku sku : skus) {
            int left = counter.available(sku);
            report.append(StringUtils.rightPad(sku.code(), 14))
                    .append(StringUtils.leftPad(Integer.toString(left), 4))
                    .append(left == 0 ? " left: RESTOCK" : " left")
                    .append('\n');
        }
        return report.toString();
    }
}
