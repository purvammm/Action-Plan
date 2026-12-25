package in.rasoirush.basket;

import java.util.Map;

import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

/** A tool the model may ask for. In the capstone it calls inventory-service's HTTP interface client. */
@Component
public class StockTools {

    private final Map<String, Integer> units = Map.of("PNQ-BANER/RR-SKU-0042", 42, "PNQ-KOTHRUD/RR-SKU-0042", 0);

    @Tool(description = "Units of a SKU available now at one Rasoi Rush dark store")
    int checkStock(@ToolParam(description = "SKU, for example RR-SKU-0042") String sku,
                   @ToolParam(description = "Store code, for example PNQ-BANER") String store) {
        int available = units.getOrDefault(store + "/" + sku, 0);
        System.out.printf("  [tool] checkStock(%s, %s) -> %d%n", sku, store, available);
        return available;
    }
}
