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

    // STEP 3: a RouterFunction<ServerResponse> bean for POST /api/orders: forward it to
    // ${rr.routes.order-service} without /api (stripPrefix(1)), and rate-limit it with rateLimit(...):
    // ${rr.rate-limit.orders-per-minute} tokens a minute, one bucket per X-Customer-Id, keyed
    // "rl:place-order:<customer>". A request without the header has no key, which answers 403.
    // RateLimitStore already keeps the buckets in Valkey.
}
