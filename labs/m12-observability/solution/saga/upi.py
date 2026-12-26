"""kl-mock-upi-payment: a mock UPI gateway for kl-order-saga (Module 8 lab, instrumented in Module 12).

The payer's UPI ID (VPA) decides what happens, so that a test can force each path of the saga:
  ...@okdecline   the payer declines the collect request: PaymentDeclined (not retried; the saga compensates)
  ...@oktimeout   the UPI switch does not answer the first attempt: UpiGatewayTimeout (retried, then paid)
  anything else   paid, with a 12-digit UTR (the UPI transaction reference)
A real gateway would also take the order ID as its idempotency key, so a retried request never collects twice.

Module 12 adds two things:
  KL_PAYMENT_DELAY_MS   an injected fault: every call waits this many milliseconds before it answers, as a slow
                        UPI switch would (inject-delay.sh sets it; 0 or unset means no delay)
  one JSON log line     per call, with the order ID and the X-Ray trace ID Lambda gives this invocation, so that
                        Logs Insights can join a payment to its order and to its trace
"""
import json
import os
import time
from datetime import datetime, timezone


class PaymentDeclined(Exception):
    """The payer said no, or the amount is not payable: an answer, not worth retrying."""


class UpiGatewayTimeout(Exception):
    """The UPI switch did not answer in time: transient, worth retrying."""


def trace_id():
    """The Root of the X-Ray header Lambda sets for each invocation (Python reads it from the environment)."""
    for part in os.environ.get("_X_AMZN_TRACE_ID", "").split(";"):
        if part.startswith("Root="):
            return part[len("Root="):]
    return ""


def log(level, message, started, **fields):
    print(json.dumps({"timestamp": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
                      "level": level, "message": message, "service": "kl-mock-upi-payment", "traceId": trace_id(),
                      "latencyMs": round((time.monotonic() - started) * 1000), **fields}))


def handler(event, context):
    started = time.monotonic()
    order_id, vpa = event["orderId"], event["upiVpa"]
    amount = int(event["amountInr"])
    attempt = int(event.get("attempt", 0))
    delay_ms = int(os.environ.get("KL_PAYMENT_DELAY_MS", "0") or 0)
    if delay_ms > 0:
        time.sleep(delay_ms / 1000)          # the injected fault: a slow UPI switch
    common = {"orderId": order_id, "amountInr": amount, "attempt": attempt, "delayMs": delay_ms}
    if amount <= 0:
        log("WARN", "payment declined", started, outcome="DECLINED", **common)
        raise PaymentDeclined(f"nothing to collect for {order_id}")
    if vpa.endswith("@okdecline"):
        log("WARN", "payment declined", started, outcome="DECLINED", **common)
        raise PaymentDeclined(f"{vpa} declined the collect request for {order_id} (Rs {amount})")
    if vpa.endswith("@oktimeout") and attempt < 1:
        log("WARN", "payment timed out", started, outcome="TIMEOUT", **common)
        raise UpiGatewayTimeout(f"no answer from the UPI switch for {order_id} (attempt {attempt})")
    utr = "612" + order_id[-6:] + "001"
    log("INFO", "payment collected", started, outcome="PAID", utr=utr, **common)
    return {"status": "SUCCESS", "utr": utr}
