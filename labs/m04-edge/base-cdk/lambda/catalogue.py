"""kl-catalogue-fn: the KiranaLoop catalogue API behind kl-alb (/api/*).

The Application Load Balancer sends each HTTP request to this function as an event and turns the
dictionary it returns into the HTTP response. The data is a fixed sample: three products per city.
"""
import json
from datetime import datetime, timezone

CATALOGUE = {
    "pune": [
        ("PR-ATTA-5KG", "Whole wheat atta, 5 kg", 265),
        ("PR-TOORDAL-1KG", "Toor dal, 1 kg", 172),
        ("PR-SUNOIL-1L", "Sunflower oil, 1 litre", 158),
    ],
    "hyderabad": [
        ("PR-ATTA-5KG", "Whole wheat atta, 5 kg", 259),
        ("PR-SONAMASURI-5KG", "Sona masuri rice, 5 kg", 389),
        ("PR-SUNOIL-1L", "Sunflower oil, 1 litre", 155),
    ],
    "bengaluru": [
        ("PR-ATTA-5KG", "Whole wheat atta, 5 kg", 269),
        ("PR-RAGI-1KG", "Ragi flour, 1 kg", 78),
        ("PR-TOORDAL-1KG", "Toor dal, 1 kg", 175),
    ],
}


def handler(event, context):
    if (event.get("path") or "").rstrip("/") != "/api/catalogue":
        return reply(404, {"error": "unknown path", "try": "/api/catalogue?city=pune"})
    query = event.get("queryStringParameters") or {}
    city = (query.get("city") or "pune").lower()
    items = CATALOGUE.get(city)
    if items is None:
        return reply(404, {"error": "no catalogue for " + city, "cities": sorted(CATALOGUE)})
    return reply(200, {"city": city, "items": [{"sku": s, "name": n, "mrpInr": p} for s, n, p in items]})


def reply(status, body):
    body["servedBy"] = "kl-catalogue-fn"
    body["servedAt"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    return {
        "statusCode": status,
        "statusDescription": "200 OK" if status == 200 else "404 Not Found",
        "isBase64Encoded": False,
        "headers": {"Content-Type": "application/json", "Cache-Control": "no-store"},
        "body": json.dumps(body),
    }
