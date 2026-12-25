package in.rasoirush.tangled.order;

import in.rasoirush.tangled.inventory.internal.StockLedger;
import in.rasoirush.tangled.payment.PaymentService;
import org.springframework.stereotype.Service;

@Service
public class OrderService {

    private final StockLedger ledger;           // reaches into inventory's internals
    private final PaymentService payments;      // order -> payment

    OrderService(StockLedger ledger, PaymentService payments) {
        this.ledger = ledger;
        this.payments = payments;
    }

    public void place(String orderId, String store, String sku, int quantity) {
        ledger.decrement(store, sku, quantity);
        payments.charge(orderId);
    }

    public void markPaid(String orderId) {
    }
}
