package in.rasoirush.order;

/** The answer to POST /orders: the order waits for the customer to approve the UPI collect request. */
record OrderPlaced(String orderRef, long totalPaise, String status, String collectRef) {
}
