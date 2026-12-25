package in.rasoirush.packing;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.context.annotation.Scope;
import org.springframework.stereotype.Component;

// Stateful: one pick list per order, so it must not be shared.
@Component
@Scope("prototype")
public class PickList {

    private static final AtomicInteger CREATED = new AtomicInteger();
    private final int number = CREATED.incrementAndGet();
    private final List<String> skus = new ArrayList<>();

    public void add(String sku) { skus.add(sku); }

    public String describe() { return "PickList#" + number + " " + skus; }
}
