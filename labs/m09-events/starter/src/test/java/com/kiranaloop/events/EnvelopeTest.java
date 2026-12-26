package com.kiranaloop.events;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class EnvelopeTest {

  @Test
  void readsTheEventBridgeEnvelopeAndTheReplayName() throws Exception {
    Envelope e = Envelope.parse("""
        {"version":"0","id":"evt-0002","detail-type":"OrderPlaced","source":"kl.orders","account":"000000000000",
         "time":"2026-12-23T04:47:30Z","region":"ap-south-1","resources":[],"replay-name":"kl-analytics-ord-2026-000188",
         "detail":{"orderId":"ORD-2026-000188","storeId":"ST-HYD-0115"}}""");
    assertEquals("evt-0002", e.id());
    assertEquals("OrderPlaced", e.detailType());
    assertEquals("2026-12-23T04:47:30Z", e.time());
    assertTrue(e.isReplay());
    assertEquals("OrderPlaced ORD-2026-000188 (replay kl-analytics-ord-2026-000188)", e.label());
  }

  @Test
  void aLiveEventIsNotAReplay() throws Exception {
    Envelope e = Envelope.parse("{\"id\":\"evt-0003\",\"detail-type\":\"OrderCancelled\",\"detail\":{\"orderId\":\"ORD-2026-000150\"}}");
    assertFalse(e.isReplay());
    assertEquals("OrderCancelled ORD-2026-000150", e.label());
  }

  @Test
  void refusesBodiesThatAreNotEvents() {
    assertThrows(MalformedEventException.class, () -> Envelope.parse("ORD-2026-000192,ST-PUN-0042,640"));
    assertThrows(MalformedEventException.class, () -> Envelope.parse("[1, 2]"));
    assertThrows(MalformedEventException.class, () -> Envelope.parse("{\"id\":\"evt-0004\",\"detail\":\"not an object\"}"));
  }
}
