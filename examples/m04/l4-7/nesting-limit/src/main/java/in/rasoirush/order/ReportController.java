package in.rasoirush.order;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ReportController {

    // Setter binding: WebDataBinder allows a nesting depth of 5 by default (Framework 7.1.1).
    @GetMapping("/reports")
    String report(@ModelAttribute ReportFilter filter) {
        ReportFilter.Region region = filter.getOrder().getCustomer().getAddress().getCountry().getRegion();
        return "region=" + region.getName() + " district=" + region.getDistrict().getName();
    }

    // Records use constructor binding, which has its own limit (100 by default).
    record Q(O order) {}
    record O(C customer) {}
    record C(A address) {}
    record A(N country) {}
    record N(R region) {}
    record R(String name, D district) {}
    record D(String name) {}

    @GetMapping("/reports/by-constructor")
    String byConstructor(@ModelAttribute Q q) {
        R region = q.order().customer().address().country().region();
        return "region=" + region.name() + " district=" + (region.district() == null ? null : region.district().name());
    }
}
