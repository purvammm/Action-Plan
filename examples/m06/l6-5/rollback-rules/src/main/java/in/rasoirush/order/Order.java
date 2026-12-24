package in.rasoirush.order;

import jakarta.persistence.*;

@Entity
@Table(name = "orders")
class Order {
    @Id @GeneratedValue Long id;
    String orderNumber;
    String status = "PLACED";

    protected Order() {}
    Order(String orderNumber) { this.orderNumber = orderNumber; }
}
