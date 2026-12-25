"""One evening's OrderPlaced events as key|value lines: Baner takes most of the orders after 7:30 p.m."""
import json, sys

stores = [("PNQ-BANER", "PNQ", 1200), ("PNQ-KOTHRUD", "PNQ", 300), ("BLR-HSR", "BLR", 300), ("HYD-GACHI", "HYD", 200)]
key_by = sys.argv[1]  # "store" (release 37) or "order"
n = 0
for store, city, count in stores:
    for _ in range(count):
        n += 1
        order_id = f"RR-{city}-2027-{n:06d}"
        key = store if key_by == "store" else order_id
        print(f"{key}|" + json.dumps({"type": "OrderPlaced", "orderId": order_id, "store": store}))
