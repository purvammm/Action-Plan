package in.rasoirush.cli;

import in.rasoirush.rules.Money;
import in.rasoirush.rules.OrderLine;
import in.rasoirush.rules.Sku;

import java.util.Map;

/** The three products the command line knows, with their catalogue prices. */
final class Catalogue {

    private record Product(String name, Money price) {}

    private static final Map<Sku, Product> PRODUCTS = Map.of(
            Sku.of("RR-SKU-0042"), new Product("Toned milk 500 ml", Money.of("30.00")),
            Sku.of("RR-SKU-0107"), new Product("Paneer 200 g", Money.of("95.00")),
            Sku.of("RR-SKU-0518"), new Product("Whole wheat atta 5 kg", Money.of("245.00")));

    private Catalogue() {}

    /** Turns "RR-SKU-0042=2" into an order line; throws IllegalArgumentException for anything else. */
    static OrderLine line(String argument) {
        String[] parts = argument.split("=", 2);
        if (parts.length != 2) {
            throw new IllegalArgumentException("expected SKU=QUANTITY, got " + argument);
        }
        Sku sku = Sku.of(parts[0]);
        Product product = PRODUCTS.get(sku);
        if (product == null) {
            throw new IllegalArgumentException("unknown SKU " + sku);
        }
        return new OrderLine(sku, product.name(), Integer.parseInt(parts[1].strip()), product.price());
    }
}
