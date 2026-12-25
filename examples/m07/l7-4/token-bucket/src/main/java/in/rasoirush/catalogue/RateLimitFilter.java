package in.rasoirush.catalogue;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
class RateLimitFilter extends OncePerRequestFilter {

    @SuppressWarnings("rawtypes")
    private static final RedisScript<List> TOKEN_BUCKET =
            RedisScript.of(new ClassPathResource("token_bucket.lua"), List.class);

    private final StringRedisTemplate redis;
    private final String capacity;
    private final String refillPerSecond;

    RateLimitFilter(StringRedisTemplate redis, @Value("${rr.rate-limit.capacity}") String capacity,
            @Value("${rr.rate-limit.refill-per-second}") String refillPerSecond) {
        this.redis = redis;
        this.capacity = capacity;
        this.refillPerSecond = refillPerSecond;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String client = request.getHeader("X-Client-Id");            // the API key in a real service
        String key = "rate:catalogue:" + (client == null ? request.getRemoteAddr() : client);
        List<?> result = redis.execute(TOKEN_BUCKET, List.of(key), capacity, refillPerSecond, "1");
        boolean allowed = ((Long) result.get(0)) == 1L;
        response.setHeader("X-RateLimit-Remaining", String.valueOf(result.get(1)));
        if (allowed) {
            chain.doFilter(request, response);
            return;
        }
        long retryAfterSeconds = Math.max(1, (long) Math.ceil(((Long) result.get(2)) / 1000.0));
        response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
        response.sendError(HttpStatus.TOO_MANY_REQUESTS.value());
    }
}
