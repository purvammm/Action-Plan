package in.rasoirush.order;

public class OutOfStockException extends RuntimeException {

    private final Integer available;

    public OutOfStockException(String detail, Integer available) {
        super(detail);
        this.available = available;
    }

    public Integer available() {
        return available;
    }
}
