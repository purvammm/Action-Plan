"""Unit tests of kl-low-stock. They need no AWS account and no boto3:
    python3 -m unittest discover -s assets/low-stock -v
"""
import contextlib
import io
import json
import unittest

import low_stock


def record(qty, level, seq="100", flagged=False, sk="STOCK#PR-ATTA-5KG", name="MODIFY"):
    """A stream record of one stock item of Sharma Kirana Stores, as the event source mapping delivers it."""
    image = {"PK": {"S": "STORE#ST-PUN-0042"}, "SK": {"S": sk}, "productName": {"S": "Whole wheat atta, 5 kg"},
             "qty": {"N": str(qty)}, "reorderLevel": {"N": str(level)}}
    if flagged:
        image["GSI2PK"] = {"S": "LOWSTOCK#ST-PUN-0042"}
        image["GSI2SK"] = {"S": sk}
    return {"eventName": name, "eventSource": "aws:dynamodb",
            "dynamodb": {"Keys": {"PK": image["PK"], "SK": image["SK"]}, "NewImage": image, "SequenceNumber": seq}}


class ConditionFailed(Exception):
    """What boto3 raises when a condition expression is false (a ClientError with this code)."""
    response = {"Error": {"Code": "ConditionalCheckFailedException"}}


class FakeDynamoDB:
    """Records every update_item call; raises the next error in the list, if any (None means success)."""
    def __init__(self):
        self.calls = []
        self.errors = []

    def update_item(self, **request):
        self.calls.append(request)
        error = self.errors.pop(0) if self.errors else None
        if error is not None:
            raise error


class LowStockConsumerTest(unittest.TestCase):
    def setUp(self):
        self.ddb = FakeDynamoDB()
        low_stock._client = self.ddb
        self.out = io.StringIO()
        self.enterContext(contextlib.redirect_stdout(self.out))

    def run_handler(self, *records):
        return low_stock.handler({"Records": list(records)}, None)

    def logged(self):
        return [json.loads(line) for line in self.out.getvalue().splitlines()]

    def test_stock_below_its_reorder_level_joins_gsi2(self):
        self.assertEqual(self.run_handler(record(9, 12)), {"batchItemFailures": []})
        [call] = self.ddb.calls
        self.assertEqual(call["Key"], {"PK": {"S": "STORE#ST-PUN-0042"}, "SK": {"S": "STOCK#PR-ATTA-5KG"}})
        self.assertEqual(call["UpdateExpression"], "SET GSI2PK = :low, GSI2SK = :sk")
        self.assertEqual(call["ExpressionAttributeValues"],
                         {":low": {"S": "LOWSTOCK#ST-PUN-0042"}, ":sk": {"S": "STOCK#PR-ATTA-5KG"}})
        self.assertEqual(call["ConditionExpression"], "qty < reorderLevel AND attribute_not_exists(GSI2PK)")
        self.assertEqual(self.logged()[0]["result"], "GSI2 keys set")

    def test_a_delivery_that_lifts_the_stock_removes_it_from_gsi2(self):
        self.run_handler(record(32, 12, flagged=True))
        [call] = self.ddb.calls
        self.assertEqual(call["UpdateExpression"], "REMOVE GSI2PK, GSI2SK")
        self.assertEqual(call["ConditionExpression"], "qty >= reorderLevel AND attribute_exists(GSI2PK)")

    def test_its_own_write_and_ordinary_changes_write_nothing(self):
        result = self.run_handler(record(9, 12, flagged=True), record(30, 12), record(12, 12), record(5, 12, flagged=True))
        self.assertEqual(result, {"batchItemFailures": []})
        self.assertEqual(self.ddb.calls, [])

    def test_a_new_stock_item_that_starts_low_joins_gsi2(self):
        self.run_handler(record(3, 10, name="INSERT"))
        self.assertEqual(self.ddb.calls[0]["UpdateExpression"], "SET GSI2PK = :low, GSI2SK = :sk")

    def test_a_repeated_or_late_record_is_harmless(self):
        self.ddb.errors = [ConditionFailed()]
        self.assertEqual(self.run_handler(record(9, 12)), {"batchItemFailures": []})
        self.assertEqual(self.logged()[0]["result"], "nothing to do: already done, or the stock moved on")

    def test_an_unexpected_error_reports_that_record_and_stops_the_batch(self):
        self.ddb.errors = [None, RuntimeError("ProvisionedThroughputExceededException")]
        result = self.run_handler(record(9, 12, seq="101"), record(4, 15, seq="102", sk="STOCK#PR-TOOR-1KG"),
                                  record(2, 20, seq="103", sk="STOCK#PR-OIL-1L"))
        self.assertEqual(result, {"batchItemFailures": [{"itemIdentifier": "102"}]})
        self.assertEqual(len(self.ddb.calls), 2, "the third record waits for the retry, so it keeps its order")

    def test_a_stock_item_without_quantities_is_skipped(self):
        broken = record(9, 12)
        del broken["dynamodb"]["NewImage"]["reorderLevel"]
        self.assertEqual(self.run_handler(broken), {"batchItemFailures": []})
        self.assertEqual(self.ddb.calls, [])


if __name__ == "__main__":
    unittest.main()
