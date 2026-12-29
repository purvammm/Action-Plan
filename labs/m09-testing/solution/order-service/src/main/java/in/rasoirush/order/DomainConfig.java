package in.rasoirush.order;

import java.time.Clock;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import in.rasoirush.order.domain.CheckoutService;
import in.rasoirush.order.domain.DeliveryFeePolicy;
import in.rasoirush.order.domain.Ports.OrderNumbers;
import in.rasoirush.order.domain.Ports.Orders;
import in.rasoirush.order.domain.Ports.PaymentGateway;
import in.rasoirush.order.domain.Ports.StockClient;

/** Wires the plain-Java domain to its adapters. One Clock for everything that reads the time. */
@Configuration(proxyBeanMethods = false)
class DomainConfig {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    DeliveryFeePolicy deliveryFeePolicy(Clock clock) {
        return new DeliveryFeePolicy(clock);
    }

    @Bean
    CheckoutService checkoutService(StockClient stock, PaymentGateway paySetu, Orders orders, OrderNumbers numbers,
                                    DeliveryFeePolicy fees, Clock clock) {
        return new CheckoutService(stock, paySetu, orders, numbers, fees, clock);
    }
}
