package in.rasoirush.catalogue;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ProductController {

    private static final Logger log = LoggerFactory.getLogger(ProductController.class);

    private final ProductRepository products;
    private final CatalogueProperties settings;

    ProductController(ProductRepository products, CatalogueProperties settings) {
        this.products = products;
        this.settings = settings;
    }

    @GetMapping("/products/{sku}")
    Product product(@PathVariable String sku) {
        // SLF4J 2 key-value pairs become JSON fields of their own (lesson 3.4).
        log.atInfo().setMessage("product lookup").addKeyValue("sku", sku).log();
        return this.products.find(sku).orElseThrow(() -> new ProductNotFoundException(sku));
    }

    @GetMapping("/products")
    List<Product> products() {
        List<Product> page = this.products.firstPage(this.settings.pageSize());
        log.atInfo().setMessage("product list").addKeyValue("count", page.size()).log();
        return page;
    }
}
