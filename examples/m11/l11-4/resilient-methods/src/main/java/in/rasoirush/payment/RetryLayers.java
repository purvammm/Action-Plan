package in.rasoirush.payment;

import org.springframework.resilience.annotation.Retryable;
import org.springframework.stereotype.Component;

// Three services in a call chain, each "being safe" with 2 retries (3 attempts)
class RetryLayers {

    @Component
    static class PaymentServiceLayer {
        private final PaySetu paySetu;
        PaymentServiceLayer(PaySetu paySetu) { this.paySetu = paySetu; }

        @Retryable(maxRetries = 2, delay = 5)
        public String capture(String orderId) {
            return paySetu.status(orderId);
        }

        public String captureOnce(String orderId) {
            return paySetu.status(orderId);
        }
    }

    @Component
    static class OrderServiceLayer {
        private final PaymentServiceLayer payment;
        OrderServiceLayer(PaymentServiceLayer payment) { this.payment = payment; }

        @Retryable(maxRetries = 2, delay = 5)
        public String confirm(String orderId) {
            return payment.capture(orderId);
        }

        public String confirmOnce(String orderId) {
            return payment.captureOnce(orderId);
        }
    }

    @Component
    static class GatewayLayer {
        private final OrderServiceLayer order;
        GatewayLayer(OrderServiceLayer order) { this.order = order; }

        @Retryable(maxRetries = 2, delay = 5)
        public String placeOrder(String orderId) {
            return order.confirm(orderId);
        }

        // The fix: one layer retries (the one nearest PaySetu), the others pass failures up
        @Retryable(maxRetries = 2, delay = 5)
        public String placeOrderRetryingOnce(String orderId) {
            return order.confirmOnce(orderId);
        }
    }
}
