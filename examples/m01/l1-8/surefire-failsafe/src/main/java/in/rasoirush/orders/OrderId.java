package in.rasoirush.orders; public record OrderId(String value) { public OrderId { if (!value.matches("RR-(PNQ|BLR|HYD)-\\d{4}-\\d{6}")) throw new IllegalArgumentException(value); } }
