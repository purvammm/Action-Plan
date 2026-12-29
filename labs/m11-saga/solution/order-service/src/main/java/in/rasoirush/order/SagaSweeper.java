package in.rasoirush.order;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Every waiting state has a deadline; this finds the sagas past it (lesson 11.6). */
@Component
class SagaSweeper {

    private final PlaceOrderSaga saga;

    SagaSweeper(PlaceOrderSaga saga) {
        this.saga = saga;
    }

    @Scheduled(fixedDelayString = "${rr.saga.sweep-interval:1m}")
    void sweep() {
        saga.sweep();
    }
}
