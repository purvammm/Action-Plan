package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/**
 * Step 5: the pricing job cuts toned milk by 10 % for the Diwali sale, its connection drops, and it
 * sends the same request again. The price must fall once, from 30.00 to 27.00, never to 24.30.
 */
@CatalogueTest
class IdempotencyTest {

    static final String KEY = "8e03978e-40d5-43e8-bc93-6894a57f9324";
    static final String REDIS_KEY = "idem:price-adjustments:" + KEY;

    @Autowired MockMvcTester mvc;
    @Autowired JdbcClient jdbc;
    @Autowired StringRedisTemplate redis;
    @Autowired CountingPageQuery query;

    @BeforeEach
    void reset() {
        TestSupport.reset(this.jdbc, this.redis, this.query);
    }

    @Test
    void aRetryReplaysTheFirstAnswerAndThePriceFallsOnce() throws Exception {
        MvcTestResult first = adjust("RR-SKU-0042", KEY, -10).exchange();
        MvcTestResult retry = adjust("RR-SKU-0042", KEY, -10).exchange();

        assertThat(first).hasStatus(HttpStatus.CREATED).bodyJson().isLenientlyEqualTo("""
                {"sku": "RR-SKU-0042", "percent": -10, "oldPrice": 30.00, "newPrice": 27.00, "version": 2}""");
        assertThat(retry).hasStatus(HttpStatus.CREATED)
                .hasHeader("Location", first.getResponse().getHeader("Location"));
        assertThat(retry.getResponse().getContentAsString()).isEqualTo(first.getResponse().getContentAsString());
        assertThat(price("RR-SKU-0042")).isEqualTo("27.00");
        assertThat(this.jdbc.sql("select count(*) from price_adjustment").query(Long.class).single()).isEqualTo(1);
    }

    @Test
    void theStoredAnswerKeepsTheTwentyFourHourExpiry() {
        assertThat(adjust("RR-SKU-0042", KEY, -10)).hasStatus(HttpStatus.CREATED);

        assertThat(this.redis.opsForValue().get(REDIS_KEY)).startsWith("DONE ");
        assertThat(this.redis.getExpire(REDIS_KEY, TimeUnit.MILLISECONDS)).as("PTTL after the answer is stored")
                .isBetween(Duration.ofHours(23).toMillis(), Duration.ofHours(24).toMillis());
    }

    @Test
    void aKeyReusedForAnotherAdjustmentIs422() {
        assertThat(adjust("RR-SKU-0042", KEY, -10)).hasStatus(HttpStatus.CREATED);

        assertThat(adjust("RR-SKU-0042", KEY, -20))
                .hasStatus(HttpStatus.UNPROCESSABLE_CONTENT)
                .bodyJson().extractingPath("$.type").isEqualTo("https://api.rasoirush.in/problems/idempotency-key-reused");
        assertThat(price("RR-SKU-0042")).isEqualTo("27.00");
    }

    @Test
    void aRetryWhileTheFirstRequestRunsIs409() {
        // The first request has claimed the key and is still working: its marker is in Redis.
        assertThat(adjust("RR-SKU-0311", KEY, -10)).hasStatus(HttpStatus.CREATED);
        String done = this.redis.opsForValue().get(REDIS_KEY);
        this.redis.opsForValue().set(REDIS_KEY, "IN_PROGRESS " + done.split(" ")[1], Duration.ofHours(24));

        assertThat(adjust("RR-SKU-0311", KEY, -10))
                .hasStatus(HttpStatus.CONFLICT)
                .hasHeader("Retry-After", "1")
                .bodyJson().extractingPath("$.type").isEqualTo("https://api.rasoirush.in/problems/request-in-progress");
    }

    @Test
    void anAdjustmentWithoutAKeyIs400() {
        assertThat(this.mvc.post().uri("/products/RR-SKU-0042/price-adjustments").contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"percent": -10, "reason": "Diwali sale"}"""))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson().extractingPath("$.type").isEqualTo("https://api.rasoirush.in/problems/idempotency-key-missing");
        assertThat(price("RR-SKU-0042")).isEqualTo("30.00");
    }

    @Test
    void aRetryAfterRedisLostTheKeyIsStillAppliedOnce() throws Exception {
        MvcTestResult first = adjust("RR-SKU-0042", KEY, -10).exchange();
        this.redis.delete(REDIS_KEY);   // evicted by allkeys-lru, or Valkey restarted without persistence

        MvcTestResult retry = adjust("RR-SKU-0042", KEY, -10).exchange();

        assertThat(retry).hasStatus(HttpStatus.CREATED);
        assertThat(retry.getResponse().getContentAsString()).isEqualTo(first.getResponse().getContentAsString());
        assertThat(price("RR-SKU-0042")).isEqualTo("27.00");
        assertThat(this.redis.opsForValue().get(REDIS_KEY)).as("the answer is back in Redis").startsWith("DONE ");
    }

    @Test
    void aKeyReusedAfterRedisLostItIsStill422() {
        assertThat(adjust("RR-SKU-0042", KEY, -10)).hasStatus(HttpStatus.CREATED);
        this.redis.delete(REDIS_KEY);

        assertThat(adjust("RR-SKU-0042", KEY, -20)).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(price("RR-SKU-0042")).isEqualTo("27.00");
    }

    @Test
    void aFailedAdjustmentFreesTheKeyForARetry() {
        assertThat(adjust("RR-SKU-9999", KEY, -10)).hasStatus(HttpStatus.NOT_FOUND);

        assertThat(this.redis.hasKey(REDIS_KEY)).isFalse();
    }

    private MockMvcTester.MockMvcRequestBuilder adjust(String sku, String key, int percent) {
        return this.mvc.post().uri("/products/{sku}/price-adjustments", sku)
                .header("Idempotency-Key", "\"" + key + "\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"percent": %d, "reason": "Diwali sale"}""".formatted(percent));
    }

    private String price(String sku) {
        return this.jdbc.sql("select price from product where sku = :sku").param("sku", sku).query(String.class).single();
    }
}
