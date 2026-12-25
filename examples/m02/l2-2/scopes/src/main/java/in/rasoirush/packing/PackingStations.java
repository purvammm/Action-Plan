package in.rasoirush.packing;

import java.util.List;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Lookup;
import org.springframework.stereotype.Component;

interface PackingStation {
    String pack(String orderId, List<String> skus);
}

@Component
class SharedListStation implements PackingStation {          // the bug
    private final PickList pickList;                         // injected once, when the singleton is built

    SharedListStation(PickList pickList) { this.pickList = pickList; }

    public String pack(String orderId, List<String> skus) {
        skus.forEach(pickList::add);
        return orderId + " -> " + pickList.describe();
    }
}

@Component
class ProviderStation implements PackingStation {            // fix 1: ask the container each time
    private final ObjectProvider<PickList> pickLists;

    ProviderStation(ObjectProvider<PickList> pickLists) { this.pickLists = pickLists; }

    public String pack(String orderId, List<String> skus) {
        PickList pickList = pickLists.getObject();           // a new prototype instance per call
        skus.forEach(pickList::add);
        return orderId + " -> " + pickList.describe();
    }
}

@Component
abstract class LookupStation implements PackingStation {     // fix 2: method injection
    @Lookup
    abstract PickList newPickList();                         // Spring overrides it in a CGLIB subclass

    public String pack(String orderId, List<String> skus) {
        PickList pickList = newPickList();
        skus.forEach(pickList::add);
        return orderId + " -> " + pickList.describe();
    }
}
