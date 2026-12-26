"""kl-low-stock: the low-stock consumer of lesson 7.8, added to KlAsync in the Phase 4 checkpoint (Module 11).

Its event source mapping passes only INSERT and MODIFY records of stock items (sort key STOCK#...) from the
kl-orders stream. For each record the handler reads the new image of the item and decides:

  qty below reorderLevel, no GSI2PK yet      -> SET GSI2PK = LOWSTOCK#<store>, GSI2SK = STOCK#<product>
  qty at or above reorderLevel, GSI2PK set   -> REMOVE GSI2PK, GSI2SK
  anything else                              -> nothing (this includes the record that its own write produces)

Deciding from the new image and the GSI2PK attribute, not from a crossing between the old and the new image, also
repairs an item that went low before this consumer existed: its next change puts it right.

Every write carries a condition on the item as it is now, so a repeated or late record changes nothing:
ConditionalCheckFailedException means "already done, or the stock has moved on" and is logged, not retried.
Any other error stops the batch at that record and reports it (a partial batch response), so the records after it
keep their order; Lambda retries, bisects the batch, and finally sends the record's details to kl-low-stock-dlq.
"""
import json
import os
from decimal import Decimal, InvalidOperation

TABLE = os.environ.get("TABLE_NAME", "kl-orders")
_client = None


def dynamodb():
    """The DynamoDB client, created once per execution environment. boto3 comes with the Lambda runtime."""
    global _client
    if _client is None:
        import boto3
        _client = boto3.client("dynamodb")
    return _client


def decide(image):
    """'low', 'restocked' or None, from the new image of one stock item."""
    try:
        qty = Decimal(image["qty"]["N"])
        level = Decimal(image["reorderLevel"]["N"])
    except (KeyError, TypeError, InvalidOperation):
        return None
    flagged = "GSI2PK" in image
    if qty < level and not flagged:
        return "low"
    if qty >= level and flagged:
        return "restocked"
    return None


def write(action, keys):
    """Makes the change for one stock item. False when the item as it is now no longer needs it."""
    pk, sk = keys["PK"]["S"], keys["SK"]["S"]
    request = {"TableName": TABLE, "Key": {"PK": {"S": pk}, "SK": {"S": sk}}}
    if action == "low":
        request.update(UpdateExpression="SET GSI2PK = :low, GSI2SK = :sk",
                       ConditionExpression="qty < reorderLevel AND attribute_not_exists(GSI2PK)",
                       ExpressionAttributeValues={":low": {"S": "LOWSTOCK#" + pk.split("#", 1)[1]}, ":sk": {"S": sk}})
    else:
        request.update(UpdateExpression="REMOVE GSI2PK, GSI2SK",
                       ConditionExpression="qty >= reorderLevel AND attribute_exists(GSI2PK)")
    try:
        dynamodb().update_item(**request)
        return True
    except Exception as error:  # botocore ClientError, recognised by its code so that the unit tests need no boto3
        if getattr(error, "response", {}).get("Error", {}).get("Code") == "ConditionalCheckFailedException":
            return False
        raise


def log(**fields):
    """One JSON line per decision, so CloudWatch Logs Insights can count them (Module 12)."""
    print(json.dumps({"consumer": "kl-low-stock", **fields}, default=str))


def handler(event, context):
    for record in event.get("Records", []):
        change = record.get("dynamodb", {})
        keys = change.get("Keys", {})
        image = change.get("NewImage") or {}
        item = {"storeId": keys.get("PK", {}).get("S", "").removeprefix("STORE#"),
                "productId": keys.get("SK", {}).get("S", "").removeprefix("STOCK#"),
                "qty": image.get("qty", {}).get("N"), "reorderLevel": image.get("reorderLevel", {}).get("N")}
        try:
            action = decide(image)
            if action is None:
                continue
            if write(action, keys):
                result = "GSI2 keys set" if action == "low" else "GSI2 keys removed"
            else:
                result = "nothing to do: already done, or the stock moved on"
            log(action=action, result=result, **item)
        except Exception as error:
            log(action="error", result=repr(error), sequenceNumber=change.get("SequenceNumber"), **item)
            # Report this record and stop: Lambda retries from here, so later records of the same item stay in order.
            return {"batchItemFailures": [{"itemIdentifier": change.get("SequenceNumber")}]}
    return {"batchItemFailures": []}
