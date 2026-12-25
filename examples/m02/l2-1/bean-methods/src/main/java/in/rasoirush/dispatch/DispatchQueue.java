package in.rasoirush.dispatch;

import java.time.Clock;

public record DispatchQueue(String storeCode, Clock clock) {}
