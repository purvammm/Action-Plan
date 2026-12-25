package in.rasoirush.modular.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.BDDMockito.given;

import in.rasoirush.modular.catalogue.CatalogueService;
import in.rasoirush.modular.inventory.InventoryService;
import in.rasoirush.modular.payment.PaymentService;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.modulith.test.AssertablePublishedEvents;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

// Boots only the order module (STANDALONE is the default mode); its dependencies are mocked
@ApplicationModuleTest
class OrderModuleTests {

    @Autowired OrderService orders;
    @Autowired ApplicationContext context;
    @MockitoBean CatalogueService catalogue;
    @MockitoBean InventoryService inventory;

    @Test
    void placingAnOrderPublishesOrderPlaced(AssertablePublishedEvents events) {
        given(inventory.reserve(anyString(), anyString(), anyString(), anyInt())).willReturn(true);
        given(catalogue.priceOf("RR-SKU-0042")).willReturn(new BigDecimal("30.00"));

        orders.place("RR-PNQ-2027-000123", "PNQ-BANER", "RR-SKU-0042", 2);

        assertThat(events).contains(OrderPlaced.class)
                .matchingValue(OrderPlaced::orderId, "RR-PNQ-2027-000123")
                .matchingValue(OrderPlaced::total, new BigDecimal("60.00"));
        System.out.println("PaymentService bean in this context: "
                + context.getBeanNamesForType(PaymentService.class).length);
        System.out.println("OrderPlaced published: RR-PNQ-2027-000123, total 60.00");
    }
}
