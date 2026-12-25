package in.rasoirush.inventory;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;

import org.springframework.beans.factory.BeanNameAware;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.beans.factory.annotation.Autowired;

// Registered by a @Bean method with initMethod = "connect" and destroyMethod = "disconnect".
public class StockCache implements BeanNameAware, InitializingBean, DisposableBean {

    private final StockRepository repository;

    public StockCache(StockRepository repository) {
        this.repository = repository;
        Log.step("construct", "StockCache(StockRepository)");
    }

    @Autowired
    public void setStoreCode(StoreCode store) { Log.step("inject", "setStoreCode(" + store.code() + ")"); }

    @Override
    public void setBeanName(String name) { Log.step("aware", "setBeanName(\"" + name + "\")"); }

    @PostConstruct
    void warmUp() { Log.step("init", "@PostConstruct warmUp(): RR-SKU-0042 = " + repository.unitsOf("RR-SKU-0042") + " units"); }

    @Override
    public void afterPropertiesSet() { Log.step("init", "InitializingBean.afterPropertiesSet()"); }

    void connect() { Log.step("init", "@Bean(initMethod) connect()"); }

    public int units(String sku) { return repository.unitsOf(sku); }

    @PreDestroy
    void flush() { Log.step("destroy", "@PreDestroy flush()"); }

    @Override
    public void destroy() { Log.step("destroy", "DisposableBean.destroy()"); }

    void disconnect() { Log.step("destroy", "@Bean(destroyMethod) disconnect()"); }
}
