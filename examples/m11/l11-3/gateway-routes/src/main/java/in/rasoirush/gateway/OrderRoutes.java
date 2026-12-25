package in.rasoirush.gateway;

import static org.springframework.cloud.gateway.server.mvc.filter.BeforeFilterFunctions.addRequestHeader;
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

// Key resolvers can only be set in the Java DSL, so the rate-limited route lives here
@Configuration(proxyBeanMethods = false)
class OrderRoutes {

    @Bean
    RouterFunction<ServerResponse> placeOrderRoute(@Value("${backend.url}") String orderService,
            @Value("${gateway.instance}") String instance) {
        return route("place-order")
                .POST("/api/orders", http())
                .before(uri(orderService))
                .before(addRequestHeader("X-Gateway-Instance", instance))
                .filter(rateLimit(c -> c.setCapacity(3)                       // 3 orders ...
                        .setPeriod(Duration.ofMinutes(1))                       // ... per minute ...
                        .setKeyResolver(request -> Optional.ofNullable(request.headers().firstHeader("X-Customer-Id"))
                                .map(customer -> "rl:place-order:" + customer)  // ... per customer
                                .orElse(null))))                                 // no key: 403
                .build();
    }
}
