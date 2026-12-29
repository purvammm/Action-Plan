package in.rasoirush.order;

import java.util.List;

class UnknownSkuException extends RuntimeException {

    private final List<String> skus;

    UnknownSkuException(List<String> skus) {
        super("Not in the catalogue: " + String.join(", ", skus));
        this.skus = List.copyOf(skus);
    }

    List<String> skus() {
        return skus;
    }
}
