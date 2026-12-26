package com.kiranaloop.data;

import java.util.Random;

/**
 * Exponential backoff with full jitter: before retry number n (0, 1, 2, ...) wait a random time between 0 and
 * min(cap, base x 2^n) milliseconds. The random part spreads retries out, so writers that failed together do not
 * all come back at the same moment and collide again.
 */
public final class Backoff {
  /** Sleeps; tests replace it so that they run without waiting. */
  public interface Sleeper {
    void sleep(long millis) throws InterruptedException;
  }

  private final long baseMillis;
  private final long capMillis;
  private final Random random;
  private final Sleeper sleeper;

  public Backoff(long baseMillis, long capMillis, Random random, Sleeper sleeper) {
    if (baseMillis < 1 || capMillis < baseMillis) {
      throw new IllegalArgumentException("need 1 <= base <= cap, got base " + baseMillis + " and cap " + capMillis);
    }
    this.baseMillis = baseMillis;
    this.capMillis = capMillis;
    this.random = random;
    this.sleeper = sleeper;
  }

  /** The defaults of this lab: 25 ms doubling up to 1 s, real sleeps. */
  public static Backoff standard() {
    return new Backoff(25, 1000, new Random(), Thread::sleep);
  }

  /** The longest wait before retry number attempt. */
  public long ceilingMillis(int attempt) {
    long ceiling = baseMillis << Math.min(Math.max(attempt, 0), 30);
    return Math.min(capMillis, ceiling);
  }

  /** A random wait between 0 and the ceiling. */
  public long delayMillis(int attempt) {
    long ceiling = ceilingMillis(attempt);
    synchronized (random) {
      return (long) (random.nextDouble() * (ceiling + 1));
    }
  }

  /** Waits before retry number attempt and returns how long it waited. */
  public long pause(int attempt) {
    long wait = delayMillis(attempt);
    try {
      sleeper.sleep(wait);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IllegalStateException("interrupted while backing off", e);
    }
    return wait;
  }
}
