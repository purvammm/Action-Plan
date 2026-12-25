package in.rasoirush.basket;

import java.util.List;

/** What the "recipe to basket" endpoint returns: a meal kit as basket lines. */
public record RecipeBasket(String dish, int servings, List<Line> lines) {

    public record Line(String sku, String name, int quantity) {
    }
}
