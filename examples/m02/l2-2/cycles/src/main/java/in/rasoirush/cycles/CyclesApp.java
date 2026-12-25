package in.rasoirush.cycles;

import java.util.ArrayList;
import java.util.List;

import org.springframework.beans.BeansException;
import org.springframework.beans.factory.BeanCreationException;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;

public class CyclesApp {

    public static void main(String[] args) {
        start("constructor cycle", true, OrderService.class, InventoryService.class);
        try (var ctx = start("field cycle, plain Spring default", true, OrderDesk.class, StockDesk.class)) {
            OrderDesk desk = ctx.getBean(OrderDesk.class);
            System.out.println("   desk.stock.orders is the same OrderDesk: " + (desk.stock.orders == desk));
        }
        start("field cycle, allowCircularReferences=false (Boot's default)", false, OrderDesk.class, StockDesk.class);
        try (var ctx = start("constructor cycle, @Lazy on one side", true, OrderService.class, LazyInventoryService.class)) {
            System.out.println("   inventory holds a " + ctx.getBean(InventoryService.class).ordersType());
        }
    }

    static AnnotationConfigApplicationContext start(String title, boolean allowCycles, Class<?>... classes) {
        System.out.println("== " + title);
        var ctx = new AnnotationConfigApplicationContext();
        ctx.setAllowCircularReferences(allowCycles);
        ctx.register(classes);
        try {
            ctx.refresh();
            System.out.println("   started");
        } catch (BeansException e) {
            System.out.println("   failed: " + String.join(" -> ", beanChain(e)));
            Throwable root = e.getMostSpecificCause();
            System.out.println("   " + root.getClass().getSimpleName() + ": " + root.getMessage());
        }
        return ctx;
    }

    // The bean names in the cause chain show the path around the cycle.
    static List<String> beanChain(Throwable e) {
        List<String> names = new ArrayList<>();
        for (Throwable t = e; t != null; t = t.getCause()) {
            if (t instanceof BeanCreationException b && b.getBeanName() != null) names.add(b.getBeanName());
        }
        return names;
    }
}
