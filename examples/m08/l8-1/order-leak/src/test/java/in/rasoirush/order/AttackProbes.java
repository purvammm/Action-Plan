package in.rasoirush.order;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

// The same five requests, sent by Rohan (a logged-in customer), against each release.
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
abstract class AttackProbes {

    @Autowired
    MockMvcTester mvc;

    private final JsonMapper json = JsonMapper.builder().build();

    @Test
    @Order(1)
    void listSomeoneElsesOrders() {
        MvcTestResult r = mvc.get().uri("/orders?customer=ananya&size=3").with(user("rohan").roles("CUSTOMER")).exchange();
        print("GET /orders?customer=ananya&size=3", r, body -> {
            List<String> rows = new ArrayList<>();
            body.forEach(o -> rows.add(o.get("orderNumber").asString() + (o.has("customerName") ? " (" + text(o, "customerName") + ")" : "")));
            return rows.size() + " orders: " + String.join(", ", rows);
        });
    }

    @Test
    @Order(2)
    void readSomeoneElsesOrder() {
        MvcTestResult r = mvc.get().uri("/orders/RR-PNQ-2027-000123").with(user("rohan").roles("CUSTOMER")).exchange();
        print("GET /orders/RR-PNQ-2027-000123", r,
                body -> "name=" + text(body, "customerName") + " phone=" + text(body, "phone") + " address=" + text(body, "address"));
    }

    @Test
    @Order(3)
    void readOwnOrder() {
        MvcTestResult r = mvc.get().uri("/orders/RR-BLR-2027-000456").with(user("rohan").roles("CUSTOMER")).exchange();
        print("GET /orders/RR-BLR-2027-000456 (his own)", r, body -> "fields " + body.propertyNames());
    }

    @Test
    @Order(4)
    void massAssignment() {
        MvcTestResult r = mvc.patch().uri("/orders/RR-BLR-2027-000456").with(user("rohan").roles("CUSTOMER")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"deliveryNote\":\"Ring twice\",\"status\":\"REFUNDED\",\"totalPaise\":0}").exchange();
        print("PATCH /orders/RR-BLR-2027-000456 {deliveryNote, status: REFUNDED, totalPaise: 0}", r,
                body -> "status=" + text(body, "status") + " totalPaise=" + text(body, "totalPaise") + " note=" + text(body, "deliveryNote"));
    }

    @Test
    @Order(5)
    void unboundedPage() {
        MvcTestResult r = mvc.get().uri("/orders?customer=ananya&size=100000").with(user("rohan").roles("CUSTOMER")).exchange();
        print("GET /orders?customer=ananya&size=100000", r,
                body -> body.isArray() ? body.size() + " orders, " + r.getResponse().getContentAsByteArray().length / 1024 + " KB"
                        : text(body, "title") + ": " + text(body, "detail"));
    }

    private void print(String request, MvcTestResult result, java.util.function.Function<JsonNode, String> summary) {
        System.out.println("> rohan: " + request);
        int status = result.getResponse().getStatus();
        String body;
        try {
            body = result.getResponse().getContentAsString();
        } catch (java.io.UnsupportedEncodingException ex) {
            throw new IllegalStateException(ex);
        }
        System.out.println("< " + status + (body.isBlank() ? "" : " " + summary.apply(json.readTree(body))));
    }

    private static String text(JsonNode node, String field) {
        JsonNode v = node.get(field);
        return v == null ? "(absent)" : v.asString();
    }
}
