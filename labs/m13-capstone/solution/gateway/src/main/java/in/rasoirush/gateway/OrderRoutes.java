package in.rasoirush.gateway;

import static org.springframework.cloud.gateway.server.mvc.filter.BeforeFilterFunctions.stripPrefix;
import static org.springframework.cloud.gateway.server.mvc.filter.BeforeFilterFunctions.uri;
import static org.springframework.cloud.gateway.server.mvc.filter.Bucket4jFilterFunctions.rateLimit;
import static org.springframework.cloud.gateway.server.mvc.handler.GatewayRouterFunctions.route;
import static org.springframework.cloud.gateway.server.mvc.handler.HandlerFunctions.http;

import java.time.Duration;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.function.RouterFunction;
import org.springframework.web.servlet.function.ServerResponse;

// Key resolvers can only be set in the Java DSL, so the rate-limited route lives here; the read
// routes are in application.properties.
@Configuration(proxyBeanMethods = false)
class OrderRoutes {

    @Bean
    RouterFunction<ServerResponse> placeOrderRoute(@Value("${rr.routes.order-service}") String orderService,
            @Value("${rr.rate-limit.orders-per-minute}") long ordersPerMinute) {
        return route("place-order")
                .POST("/api/orders", http())
                .before(uri(orderService))
                .before(stripPrefix(1))                                            // /api/orders -> /orders
                .filter(rateLimit(c -> c.setCapacity(ordersPerMinute)
                        .setPeriod(Duration.ofMinutes(1))
                        .setKeyResolver(request -> Optional.ofNullable(request.headers().firstHeader("X-Customer-Id"))
                                .map(customer -> "rl:place-order:" + customer)  // one bucket per customer
                                .orElse(null))))                                 // no key: 403
                .build();
    }
}
