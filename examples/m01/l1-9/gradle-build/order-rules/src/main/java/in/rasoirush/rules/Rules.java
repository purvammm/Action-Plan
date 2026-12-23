package in.rasoirush.rules; public class Rules { public static String normalise(String sku) { return org.apache.commons.lang3.StringUtils.upperCase(sku.strip()); } }
