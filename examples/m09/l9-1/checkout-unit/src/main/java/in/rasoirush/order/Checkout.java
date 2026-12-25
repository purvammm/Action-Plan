package in.rasoirush.order;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;

// The checkout model: plain records, so tests build real values instead of mocking them.
public final class Checkout {

    private Checkout() {
    }

    public record CartLine(String sku, String name, int quantity, BigDecimal unitPrice) {
        public BigDecimal total() {
            return unitPrice.multiply(BigDecimal.valueOf(quantity));
        }
    }

    public record Cart(String customer, String storeCode, String upiVpa, List<CartLine> lines) {
        public Cart {
            lines = List.copyOf(lines);
        }

        public BigDecimal subtotal() {
            return lines.stream().map(CartLine::total)
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .setScale(2, RoundingMode.HALF_EVEN);
        }
    }

    public record PaymentRequest(String orderId, BigDecimal amount, String upiVpa, String idempotencyKey) {
    }

    public enum PaymentStatus { CAPTURED, DECLINED }

    public record Order(String orderId, String customer, BigDecimal total, Instant placedAt, Instant promisedBy) {
    }

    // Ports: the service owns these interfaces; adapters for inventory-service and PaySetu implement them.
    public interface StockClient {
        boolean reserve(String orderId, List<CartLine> lines);

        void release(String orderId);
    }

    public interface PaymentGateway {
        PaymentStatus collect(PaymentRequest request);
    }

    public interface OrderRepository {
        Order save(Order order);
    }

    public interface OrderNumbers {
        String next(String storeCode);
    }

    public static final class OutOfStockException extends RuntimeException {
        public OutOfStockException(String orderId) {
            super("stock could not be reserved for " + orderId);
        }
    }

    public static final class PaymentDeclinedException extends RuntimeException {
        public PaymentDeclinedException(String orderId) {
            super("PaySetu declined the payment for " + orderId);
        }
    }
}
