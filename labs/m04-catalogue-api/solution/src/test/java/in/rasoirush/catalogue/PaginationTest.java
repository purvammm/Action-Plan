package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** GET /products: keyset pages on the stable sort key (name, sku), lesson 4.5. */
@CatalogueTest
class PaginationTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    @Autowired
    JsonMapper json;

    @AfterEach
    void removeTheLateArrival() {
        this.jdbc.sql("delete from product where sku = 'RR-SKU-0045'").update();
    }

    @Test
    void theFirstPageHasACursorAndALinkToTheNextPage() throws Exception {
        assertThat(this.mvc.get().uri("/products?limit=10"))
                .hasStatusOk()
                .headers().hasHeaderSatisfying("Link", (values) -> assertThat(values).anySatisfy((link) ->
                        assertThat(link).contains("cursor=").contains("limit=10").endsWith("; rel=\"next\"")));
        JsonNode page = page("/products?limit=10");
        assertThat(page.get("items").size()).isEqualTo(10);
        assertThat(page.get("next").isString()).isTrue();
    }

    @Test
    void walkingEveryPageReturnsEachProductOnceInNameOrder() throws Exception {
        List<String> expected = this.jdbc.sql("select sku from product order by name, sku").query(String.class).list();

        assertThat(walk("/products?limit=7")).hasSize(39).containsExactlyElementsOf(expected);
    }

    @Test
    void aCategoryFilterHoldsOnEveryPage() throws Exception {
        List<String> dairy = this.jdbc.sql("select sku from product where category = 'dairy' order by name, sku")
                .query(String.class).list();

        assertThat(walk("/products?category=dairy&limit=4")).containsExactlyElementsOf(dairy);
    }

    @Test
    void keysetPagesRepeatNothingWhenAProductArrivesMidScroll() throws Exception {
        JsonNode first = page("/products?category=dairy&limit=5");
        arrives("A2 cow milk 500 ml");   // sorts before everything already shown

        JsonNode second = page("/products?category=dairy&limit=5&cursor=" + first.get("next").asString());

        assertThat(skus(second)).doesNotContainAnyElementsOf(skus(first)).doesNotContain("RR-SKU-0045");
    }

    /** The control: the same scroll with LIMIT and OFFSET shows the row it showed before. */
    @Test
    void offsetPagesRepeatARowWhenAProductArrivesMidScroll() {
        String sql = "select sku from product where category = 'dairy' order by name, sku limit 5 offset :offset";
        List<String> first = this.jdbc.sql(sql).param("offset", 0).query(String.class).list();
        arrives("A2 cow milk 500 ml");

        List<String> second = this.jdbc.sql(sql).param("offset", 5).query(String.class).list();

        assertThat(second.getFirst()).as("first row of offset page 2").isEqualTo(first.getLast());
    }

    @Test
    void aCursorFromAnotherListingIsRejected() throws Exception {
        String dairyCursor = page("/products?category=dairy&limit=2").get("next").asString();

        assertThat(this.mvc.get().uri("/products?category=bakery&cursor=" + dairyCursor))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/invalid-cursor",
                         "detail": "The cursor belongs to another listing; start again without a cursor"}""");
    }

    @Test
    void aCursorThisApiNeverIssuedIsRejected() {
        assertThat(this.mvc.get().uri("/products?cursor=not-a-cursor"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .extractingPath("$.type").isEqualTo("https://api.rasoirush.in/problems/invalid-cursor");
    }

    @Test
    void aPageHoldsAtMostFiftyProducts() {
        assertThat(this.mvc.get().uri("/products?limit=51"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/validation-failed",
                         "errors": [{"parameter": "limit", "detail": "must be less than or equal to 50"}]}""");
    }

    private void arrives(String name) {
        this.jdbc.sql("""
                insert into product (sku, name, category, price, supplier_gstin)
                values ('RR-SKU-0045', :name, 'dairy', 38.00, '27AABFM2027Q1Z3')""").param("name", name).update();
    }

    private JsonNode page(String uri) throws Exception {
        String body = this.mvc.get().uri(uri).exchange().getResponse().getContentAsString();
        return this.json.readTree(body);
    }

    private List<String> walk(String firstUri) throws Exception {
        List<String> seen = new ArrayList<>();
        String uri = firstUri;
        for (int pages = 0; pages < 20; pages++) {
            JsonNode page = page(uri);
            seen.addAll(skus(page));
            if (page.get("next").isNull()) {
                return seen;
            }
            uri = firstUri + "&cursor=" + page.get("next").asString();
        }
        throw new AssertionError("more than 20 pages: the cursor does not move forward; seen " + seen.size() + " rows");
    }

    private static List<String> skus(JsonNode page) {
        List<String> skus = new ArrayList<>();
        page.get("items").forEach((item) -> skus.add(item.get("sku").asString()));
        return skus;
    }
}
