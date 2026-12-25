package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@WebMvcTest({ EntityProductController.class, ProductController.class })
@Import(ProductStore.class)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class ProductApiTest {

    static final String PATCH_BODY = """
            {"name":"Toned milk 500 ml pouch","pricePaise":100}""";

    @Autowired
    MockMvcTester mvc;

    @Autowired
    ProductStore store;

    @Test
    @Order(1)
    void entityLeaksInternalFields() throws Exception {
        MvcTestResult result = mvc.get().uri("/entity/products/RR-SKU-0042").exchange();
        show("GET /entity/products/RR-SKU-0042", result);
        assertThat(result).bodyJson().hasPath("$.costPricePaise");
    }

    @Test
    @Order(2)
    void entityAcceptsFieldsTheClientMustNotSet() throws Exception {
        MvcTestResult result = mvc.patch().uri("/entity/products/RR-SKU-0042")
                .contentType(MediaType.APPLICATION_JSON).content(PATCH_BODY).exchange();
        show("PATCH /entity/products/RR-SKU-0042 " + PATCH_BODY, result);
        assertThat(store.find("RR-SKU-0042").getPricePaise()).isEqualTo(100);   // the price is now Re 1
        store.find("RR-SKU-0042").setPricePaise(3000);                          // put it back
    }

    @Test
    @Order(3)
    void dtoShowsOnlyTheContract() throws Exception {
        MvcTestResult result = mvc.get().uri("/products/RR-SKU-0042").exchange();
        show("GET /products/RR-SKU-0042", result);
        assertThat(result).bodyJson().doesNotHavePath("$.costPricePaise");
    }

    @Test
    @Order(4)
    void dtoIgnoresUnknownFields() throws Exception {
        MvcTestResult result = mvc.patch().uri("/products/RR-SKU-0042")
                .contentType(MediaType.APPLICATION_JSON).content(PATCH_BODY).exchange();
        show("PATCH /products/RR-SKU-0042 " + PATCH_BODY, result);
        assertThat(store.find("RR-SKU-0042").getPricePaise()).isEqualTo(3000);
    }

    private static void show(String request, MvcTestResult result) throws Exception {
        System.out.println("> " + request);
        System.out.println("< " + result.getResponse().getStatus() + " " + result.getResponse().getContentAsString());
    }
}
