"""kl-mock-upi-payment: a mock UPI gateway for kl-order-saga (Module 8 lab).

The payer's UPI ID (VPA) decides what happens, so that a test can force each path of the saga:
  ...@okdecline   the payer declines the collect request: PaymentDeclined (not retried; the saga compensates)
  ...@oktimeout   the UPI switch does not answer the first attempt: UpiGatewayTimeout (retried, then paid)
  anything else   paid, with a 12-digit UTR (the UPI transaction reference)
A real gateway would also take the order ID as its idempotency key, so a retried request never collects twice.
"""
import json


class PaymentDeclined(Exception):
    """The payer said no, or the amount is not payable: an answer, not worth retrying."""


class UpiGatewayTimeout(Exception):
    """The UPI switch did not answer in time: transient, worth retrying."""


def handler(event, context):
    order_id, vpa = event["orderId"], event["upiVpa"]
    amount = int(event["amountInr"])
    attempt = int(event.get("attempt", 0))
    if amount <= 0:
        raise PaymentDeclined(f"nothing to collect for {order_id}")
    if vpa.endswith("@okdecline"):
        raise PaymentDeclined(f"{vpa} declined the collect request for {order_id} (Rs {amount})")
    if vpa.endswith("@oktimeout") and attempt < 1:
        raise UpiGatewayTimeout(f"no answer from the UPI switch for {order_id} (attempt {attempt})")
    utr = "612" + order_id[-6:] + "001"
    print(json.dumps({"paid": order_id, "amountInr": amount, "utr": utr, "attempt": attempt}))
    return {"status": "SUCCESS", "utr": utr}
