package in.rasoirush.basket;

import jakarta.servlet.http.HttpSession;
import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class BasketController {

    private final String pod;

    BasketController(@Value("${rr.pod}") String pod) {
        this.pod = pod;
    }

    @PostMapping("/basket/items/{sku}")
    String add(@PathVariable String sku, HttpSession session) {
        List<String> basket = new ArrayList<>(basket(session));
        basket.add(sku);
        session.setAttribute("basket", basket);           // setAttribute marks the change for Spring Session
        return pod + " " + basket;
    }

    /** The bug: the list is changed in place and never set again, so the change is not saved. */
    @PostMapping("/basket/items-in-place/{sku}")
    String addInPlace(@PathVariable String sku, HttpSession session) {
        List<String> basket = basket(session);
        basket.add(sku);
        return pod + " " + basket;
    }

    @GetMapping("/basket")
    String show(HttpSession session) {
        return pod + " " + basket(session);
    }

    @SuppressWarnings("unchecked")
    private static List<String> basket(HttpSession session) {
        Object basket = session.getAttribute("basket");
        return basket == null ? new ArrayList<>() : (List<String>) basket;
    }
}
