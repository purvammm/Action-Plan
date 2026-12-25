package in.rasoirush.order;

import javax.sql.DataSource;
import org.mockito.Mockito;
import org.springframework.context.ApplicationContext;

// Prints which application beans a test context holds: "yes", "mock" (a @MockitoBean) or "no".
final class SliceReport {

    private SliceReport() {
    }

    static void print(String slice, ApplicationContext context) {
        System.out.printf(">> %-15s beans=%-4d controller=%-4s service=%-4s repository=%-4s paySetu=%-4s dataSource=%s%n",
                slice, context.getBeanDefinitionCount(), has(context, OrderController.class),
                has(context, OrderService.class), has(context, OrderRepository.class),
                has(context, PaySetuClient.class), has(context, DataSource.class));
    }

    private static String has(ApplicationContext context, Class<?> type) {
        if (context.getBeanNamesForType(type).length == 0) {
            return "no";
        }
        return Mockito.mockingDetails(context.getBean(type)).isMock() ? "mock" : "yes";
    }
}
