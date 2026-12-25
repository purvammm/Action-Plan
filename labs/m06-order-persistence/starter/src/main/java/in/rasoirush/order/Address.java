package in.rasoirush.order;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;

/** A delivery address the customer saved, such as "Home". Orders point at the one they go to. */
@Entity
public class Address {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id")
    private Customer customer;

    @Column(nullable = false)
    private String label;

    @Column(nullable = false)
    private String line1;

    @Column(nullable = false)
    private String locality;

    @Column(nullable = false)
    private String city;

    @Column(name = "pin_code", nullable = false)
    private String pinCode;

    protected Address() {
    }

    public Address(Customer customer, String label, String line1, String locality, String city, String pinCode) {
        this.customer = customer;
        this.label = label;
        this.line1 = line1;
        this.locality = locality;
        this.city = city;
        this.pinCode = pinCode;
    }

    public String getLabel() {
        return label;
    }

    public String getLine1() {
        return line1;
    }

    public String getLocality() {
        return locality;
    }

    public String getCity() {
        return city;
    }

    public String getPinCode() {
        return pinCode;
    }
}
