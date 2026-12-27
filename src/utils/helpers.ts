import { MealPlanEntry, Recipe, GroceryItem } from '../types';

export function scaleIngredientAmount(amount: number, defaultServings: number, targetServings: number): number {
  if (!defaultServings || defaultServings <= 0) return amount;
  const scaled = (amount / defaultServings) * targetServings;
  // Round to reasonable precision (e.g. 2 decimal places or nearest clean fraction)
  return Math.round(scaled * 100) / 100;
}

export function compileGroceryList(mealPlan: MealPlanEntry[], recipes: Recipe[]): GroceryItem[] {
  const map = new Map<string, { amount: number; unit: string; category: any }>();

  mealPlan.forEach((entry) => {
    const recipe = recipes.find((r) => r.id === entry.recipeId);
    if (!recipe) return;

    recipe.ingredients.forEach((ing) => {
      const scaledAmount = scaleIngredientAmount(ing.amount, recipe.defaultServings, entry.servings);
      // Normalize key by name and unit (case-insensitive)
      const key = `${ing.name.toLowerCase().trim()}_${ing.unit.toLowerCase().trim()}`;

      if (map.has(key)) {
        const existing = map.get(key)!;
        existing.amount += scaledAmount;
      } else {
        map.set(key, {
          amount: scaledAmount,
          unit: ing.unit,
          category: ing.category,
        });
      }
    });
  });

  const items: GroceryItem[] = [];
  let idCounter = 1;
  map.forEach((val, key) => {
    // extract name from key (before underscore)
    const namePart = key.split('_')[0];
    // capitalize name properly
    const formattedName = namePart
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

    items.push({
      id: `grocery-${idCounter++}`,
      name: formattedName,
      amount: Math.round(val.amount * 100) / 100,
      unit: val.unit,
      category: val.category,
      checked: false,
    });
  });

  return items;
}
