package in.rasoirush.catalogue;

/** Shaped like a JPA entity: every column has a getter and a setter. */
public class ProductEntity {
    private Long id;
    private String sku;
    private String name;
    private long pricePaise;
    private long costPricePaise;     // what Rasoi Rush pays the dairy
    private String supplierCode;
    private String internalNotes;
    private boolean active;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getSku() { return sku; }
    public void setSku(String sku) { this.sku = sku; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public long getPricePaise() { return pricePaise; }
    public void setPricePaise(long pricePaise) { this.pricePaise = pricePaise; }
    public long getCostPricePaise() { return costPricePaise; }
    public void setCostPricePaise(long costPricePaise) { this.costPricePaise = costPricePaise; }
    public String getSupplierCode() { return supplierCode; }
    public void setSupplierCode(String supplierCode) { this.supplierCode = supplierCode; }
    public String getInternalNotes() { return internalNotes; }
    public void setInternalNotes(String internalNotes) { this.internalNotes = internalNotes; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
