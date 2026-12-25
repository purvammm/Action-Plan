package in.rasoirush.order;

/** A JavaBean form object, bound through setters: order.customer.address.country.region.district.name */
public class ReportFilter {
    private Order order = new Order();
    public Order getOrder() { return order; }
    public void setOrder(Order order) { this.order = order; }

    public static class Order {
        private Customer customer = new Customer();
        public Customer getCustomer() { return customer; }
        public void setCustomer(Customer customer) { this.customer = customer; }
    }
    public static class Customer {
        private Address address = new Address();
        public Address getAddress() { return address; }
        public void setAddress(Address address) { this.address = address; }
    }
    public static class Address {
        private Country country = new Country();
        public Country getCountry() { return country; }
        public void setCountry(Country country) { this.country = country; }
    }
    public static class Country {
        private Region region = new Region();
        public Region getRegion() { return region; }
        public void setRegion(Region region) { this.region = region; }
    }
    public static class Region {
        private String name;
        private District district = new District();
        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public District getDistrict() { return district; }
        public void setDistrict(District district) { this.district = district; }
    }
    public static class District {
        private String name;
        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
    }
}
