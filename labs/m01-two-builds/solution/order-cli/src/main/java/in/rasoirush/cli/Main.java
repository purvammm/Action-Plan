package in.rasoirush.cli;

import in.rasoirush.rules.Bill;
import in.rasoirush.rules.OrderLine;
import in.rasoirush.rules.Pricing;
import in.rasoirush.rules.PricingRules;

import java.util.Arrays;
import java.util.List;

import tools.jackson.databind.json.JsonMapper;

/**
 * Prints the bill for a basket as JSON, for example
 * {@code RR-SKU-0042=2 RR-SKU-0107=1} for Ananya's basket.
 */
public final class Main {

    record LineJson(String sku, String name, int quantity, String amount) {}

    record BillJson(List<LineJson> lines, String subtotal, String gst, String delivery, String total) {}

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private Main() {}

    static String billJson(List<String> arguments) {
        List<OrderLine> lines = arguments.stream().map(Catalogue::line).toList();
        Bill bill = new Pricing(PricingRules.fromClasspath(PricingRules.DEFAULT_RESOURCE)).bill(lines);
        List<LineJson> json = bill.lines().stream()
                .map(line -> new LineJson(line.sku().code(), line.name(), line.quantity(), line.total().rupees().toPlainString()))
                .toList();
        return JSON.writeValueAsString(new BillJson(json, bill.subtotal().rupees().toPlainString(),
                bill.gst().rupees().toPlainString(), bill.delivery().rupees().toPlainString(), bill.total().rupees().toPlainString()));
    }

    public static void main(String[] args) {
        List<String> basket = args.length > 0 ? Arrays.asList(args) : List.of("RR-SKU-0042=2", "RR-SKU-0107=1");
        System.out.println(billJson(basket));
    }
}
