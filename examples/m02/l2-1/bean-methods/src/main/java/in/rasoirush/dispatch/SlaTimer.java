package in.rasoirush.dispatch;

import java.time.Clock;

// Measures the 20-minute delivery promise against an injected Clock.
public record SlaTimer(Clock clock) {}
