package in.rasoirush.order;

import java.util.List;

record Basket(String customer, String pincode, String coupon, List<Line> lines) {
    record Line(String sku, int quantity, long paise) {}
}
