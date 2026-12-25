package in.rasoirush.order;

// The stored order, with fields that only staff and the payment team should see.
public class OrderEntity {

    private String orderNumber;
    private String customer;          // login name of the owner
    private String customerName;
    private String phone;
    private String address;
    private String storeCode;
    private long totalPaise;
    private String status;
    private String paymentRef;        // PaySetu reference: internal
    private String riderPhone;        // internal
    private String deliveryNote;

    OrderEntity(String orderNumber, String customer, String customerName, String phone, String address,
            String storeCode, long totalPaise, String paymentRef, String riderPhone) {
        this.orderNumber = orderNumber;
        this.customer = customer;
        this.customerName = customerName;
        this.phone = phone;
        this.address = address;
        this.storeCode = storeCode;
        this.totalPaise = totalPaise;
        this.status = "DELIVERED";
        this.paymentRef = paymentRef;
        this.riderPhone = riderPhone;
    }

    public String getOrderNumber() { return orderNumber; }
    public void setOrderNumber(String orderNumber) { this.orderNumber = orderNumber; }
    public String getCustomer() { return customer; }
    public void setCustomer(String customer) { this.customer = customer; }
    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public String getStoreCode() { return storeCode; }
    public void setStoreCode(String storeCode) { this.storeCode = storeCode; }
    public long getTotalPaise() { return totalPaise; }
    public void setTotalPaise(long totalPaise) { this.totalPaise = totalPaise; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getPaymentRef() { return paymentRef; }
    public void setPaymentRef(String paymentRef) { this.paymentRef = paymentRef; }
    public String getRiderPhone() { return riderPhone; }
    public void setRiderPhone(String riderPhone) { this.riderPhone = riderPhone; }
    public String getDeliveryNote() { return deliveryNote; }
    public void setDeliveryNote(String deliveryNote) { this.deliveryNote = deliveryNote; }
}
