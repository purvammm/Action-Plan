package in.rasoirush.order;

import org.springframework.web.bind.WebDataBinder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.InitBinder;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RestController;

/** The same form, for one controller that really needs a deeper path. */
@RestController
class DeepReportController {

    @InitBinder
    void allowDeeperPaths(WebDataBinder binder) {
        binder.setMaxNestedPathDepth(6);   // call before any other binder configuration
    }

    @GetMapping("/deep-reports")
    String report(@ModelAttribute ReportFilter filter) {
        ReportFilter.Region region = filter.getOrder().getCustomer().getAddress().getCountry().getRegion();
        return "region=" + region.getName() + " district=" + region.getDistrict().getName();
    }
}
