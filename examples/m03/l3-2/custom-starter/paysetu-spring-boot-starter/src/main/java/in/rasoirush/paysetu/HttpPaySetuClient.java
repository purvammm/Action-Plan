package in.rasoirush.paysetu;

import java.net.URI;
import java.time.Duration;

/** The real client. Simplified: it builds the request but does not send it. */
public class HttpPaySetuClient implements PaySetuClient {

    private final URI baseUrl;
    private final String merchantId;
    private final Duration timeout;

    public HttpPaySetuClient(URI baseUrl, String merchantId, Duration timeout) {
        this.baseUrl = baseUrl;
        this.merchantId = merchantId;
        this.timeout = timeout;
    }

    @Override
    public String collect(String orderId, long amountPaise, String vpa) {
        return "PS-" + orderId;
    }

    @Override
    public String describe() {
        return "HttpPaySetuClient[" + baseUrl + ", merchant " + merchantId + ", timeout " + timeout + "]";
    }
}
