package in.rasoirush.order;

import java.util.function.Supplier;

import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.authorization.AuthorizationResult;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;
import org.springframework.stereotype.Component;

// Object-level rule for GET /orders/{orderNumber}: the owner or staff, nobody else.
@Component
class OrderOwnerAuthorizationManager implements AuthorizationManager<RequestAuthorizationContext> {

    private final OrderRepository orders;

    OrderOwnerAuthorizationManager(OrderRepository orders) {
        this.orders = orders;
    }

    @Override
    public AuthorizationResult authorize(Supplier<? extends Authentication> authentication,
                                         RequestAuthorizationContext context) {
        Authentication auth = authentication.get();                         // anonymous users arrive here too
        String orderNumber = context.getVariables().get("orderNumber");      // from the matcher's {orderNumber}
        boolean staff = auth != null
                && auth.getAuthorities().stream().anyMatch(a -> "ROLE_STAFF".equals(a.getAuthority()));
        boolean owner = auth != null && orders.ownerOf(orderNumber).map(auth.getName()::equals).orElse(false);
        return new AuthorizationDecision(staff || owner);                    // missing and foreign orders look alike
    }
}
