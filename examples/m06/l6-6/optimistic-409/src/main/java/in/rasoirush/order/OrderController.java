package in.rasoirush.order;

import in.rasoirush.order.Order.Status;
import jakarta.servlet.http.HttpServletRequest;
import java.net.URI;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/orders")
class OrderController {

    record StatusChange(Status status, long version) {}
    record OrderView(String orderNumber, Status status, long version) {}

    private final OrderService service;
    OrderController(OrderService service) { this.service = service; }

    @GetMapping("/{orderNumber}")
    OrderView get(@PathVariable String orderNumber) {
        return service.view(orderNumber);
    }

    @PatchMapping("/{orderNumber}")
    OrderView change(@PathVariable String orderNumber, @RequestBody StatusChange change,
                     @RequestHeader(name = "X-Demo-Overlap", defaultValue = "false") boolean overlap) {
        return service.changeStatus(orderNumber, change.status(), change.version(), overlap);
    }

    /** Every optimistic-lock failure, ours or Hibernate's, becomes 409 Conflict. */
    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    ProblemDetail conflict(ObjectOptimisticLockingFailureException e, HttpServletRequest request) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                "The order was changed by someone else. Reload it and try again.");
        pd.setTitle("Order version conflict");
        pd.setInstance(URI.create(request.getRequestURI()));
        return pd;
    }
}
