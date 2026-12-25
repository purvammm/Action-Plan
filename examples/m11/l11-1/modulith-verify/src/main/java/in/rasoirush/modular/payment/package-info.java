// payment may use order's API and nothing else
@org.springframework.modulith.ApplicationModule(allowedDependencies = "order")
package in.rasoirush.modular.payment;
