package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** POST /products: Bean Validation with the custom @Sku and @Gstin constraints (lesson 4.3). */
@CatalogueTest
class ValidationTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    @BeforeEach
    void noTestProducts() {
        this.jdbc.sql("delete from product where sku like 'RR-SKU-70%'").update();
    }

    @Test
    void aValidProductIsCreatedWithItsLocationAndFirstEtag() {
        assertThat(create("""
                {"sku": "RR-SKU-7001", "name": "Kokum sherbet 750 ml", "category": "beverages", "price": 120.00,
                 "supplierGstin": "27AABFM2027Q1Z3"}"""))
                .hasStatus(HttpStatus.CREATED)
                .hasHeader("Location", "http://localhost/products/RR-SKU-7001")
                .hasHeader("ETag", "\"v1\"");

        assertThat(this.mvc.get().uri("/products/RR-SKU-7001")).hasStatusOk().bodyJson()
                .extractingPath("$.name").isEqualTo("Kokum sherbet 750 ml");
    }

    @Test
    void everyInvalidFieldIsListedWithAJsonPointer() {
        assertThat(create("""
                {"sku": "RR-7001", "name": "", "category": "Dairy", "price": 0}"""))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/validation-failed", "detail": "5 field(s) are invalid",
                         "errors": [
                           {"pointer": "#/category", "detail": "must be a lowercase category such as dairy"},
                           {"pointer": "#/name", "detail": "must not be blank"},
                           {"pointer": "#/price", "detail": "must be greater than or equal to 0.01"},
                           {"pointer": "#/sku", "detail": "must be a SKU such as RR-SKU-0042"},
                           {"pointer": "#/supplierGstin", "detail": "must not be null"}]}""");
    }

    @Test
    void aGstinWithAWrongCheckCharacterIsRejected() {
        assertThat(create("""
                {"sku": "RR-SKU-7002", "name": "Kokum sherbet 750 ml", "category": "beverages", "price": 120.00,
                 "supplierGstin": "27AABFM2027Q1Z4"}"""))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"errors": [{"pointer": "#/supplierGstin", "detail": "check character does not match"}]}""");
    }

    @Test
    void aGstinOfTheWrongShapeGetsTheDefaultMessage() {
        assertThat(create("""
                {"sku": "RR-SKU-7003", "name": "Kokum sherbet 750 ml", "category": "beverages", "price": 120.00,
                 "supplierGstin": "27AABFM2027"}"""))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"errors": [{"pointer": "#/supplierGstin",
                                     "detail": "must be a 15-character GSTIN such as 27AABFM2027Q1Z3"}]}""");
    }

    @Test
    void aPriceNeedsAtMostTwoDecimals() {
        assertThat(create("""
                {"sku": "RR-SKU-7004", "name": "Kokum sherbet 750 ml", "category": "beverages", "price": 120.005,
                 "supplierGstin": "27AABFM2027Q1Z3"}"""))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .extractingPath("$.errors[0].pointer").isEqualTo("#/price");
    }

    @Test
    void anExistingSkuIsAConflict() {
        assertThat(create("""
                {"sku": "RR-SKU-0042", "name": "Toned milk 500 ml", "category": "dairy", "price": 30.00,
                 "supplierGstin": "27AABFM2027Q1Z3"}"""))
                .hasStatus(HttpStatus.CONFLICT)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/product-exists", "status": 409, "sku": "RR-SKU-0042"}""");
    }

    @Test
    void anInvalidUpdateIsListedWithJsonPointersToo() {
        // PUT has a constrained path variable, so Spring MVC validates the body in the same step.
        assertThat(this.mvc.put().uri("/products/RR-SKU-0311").header("If-Match", "\"v1\"")
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"name": "Curd 400 g", "category": "dairy", "price": 0}"""))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/validation-failed", "detail": "1 field(s) are invalid",
                         "errors": [{"pointer": "#/price", "detail": "must be greater than or equal to 0.01"}]}""");
    }

    private MockMvcTester.MockMvcRequestBuilder create(String json) {
        return this.mvc.post().uri("/products").contentType(MediaType.APPLICATION_JSON).content(json);
    }
}
