package in.rasoirush.packing;

import java.util.List;

import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;

@Configuration
@ComponentScan
public class ScopesApp {

    public static void main(String[] args) {
        try (var ctx = new AnnotationConfigApplicationContext(ScopesApp.class)) {
            System.out.println("== two lookups of each scope");
            System.out.println("singleton sharedListStation, same object: "
                    + (ctx.getBean("sharedListStation") == ctx.getBean("sharedListStation")));
            System.out.println("prototype pickList, same object: "
                    + (ctx.getBean(PickList.class) == ctx.getBean(PickList.class)));
            for (String name : List.of("sharedListStation", "providerStation", "lookupStation")) {
                PackingStation station = ctx.getBean(name, PackingStation.class);
                System.out.println("== " + name + " (" + station.getClass().getSimpleName() + ")");
                System.out.println(station.pack("RR-PNQ-2027-000123", List.of("RR-SKU-0042", "RR-SKU-0107")));
                System.out.println(station.pack("RR-BLR-2027-000124", List.of("RR-SKU-0042")));
            }
        }
        try (var ctx = new AnnotationConfigApplicationContext(ScopedProxyDemo.class)) {
            PackingStation station = ctx.getBean(PackingStation.class);
            System.out.println("== scoped proxy around a prototype (proxyMode = TARGET_CLASS)");
            System.out.println(station.pack("RR-PNQ-2027-000123", List.of("RR-SKU-0042", "RR-SKU-0107")));
        }
    }
}
