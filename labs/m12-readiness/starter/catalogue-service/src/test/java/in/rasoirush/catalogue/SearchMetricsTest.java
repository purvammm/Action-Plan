package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.micrometer.metrics.test.autoconfigure.AutoConfigureMetrics;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** Metrics: every tag value is a time series, so tags must be bounded, and queries are personal data. */
@SpringBootTest
@AutoConfigureMockMvc
@AutoConfigureMetrics
@Import(TestcontainersConfiguration.class)
class SearchMetricsTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void thirtyDifferentSearchesAddAtMostTwoSeries() throws Exception {
        List<String> queries = List.of("paneer", "milk", "doodh", "atta", "chips", "cola", "kulfi", "nachos", "cafe", "bread",
                "dahi", "ghee", "poha", "rava", "oats", "honey", "salt", "sugar", "jaggery", "rusk", "pav", "lassi", "makhana",
                "coffee", "chai", "soda", "dosa", "idli", "ananya at baner", "9876543210");
        for (String q : queries) {
            mvc.get().uri("/products/search?q={q}", q).exchange();
        }
        String scrape = mvc.get().uri("/actuator/prometheus").exchange().getResponse().getContentAsString();
        long series = scrape.lines().filter(line -> line.startsWith("rasoi_search_requests_total{")).count();
        System.out.printf(">> 30 different searches: %d rasoi_search_requests_total series%n", series);
        assertThat(series).as("rasoi_search_requests_total series after 30 different searches").isLessThanOrEqualTo(2);
        assertThat(scrape).as("a phone number typed into search, in the scrape").doesNotContain("9876543210");
    }
}
