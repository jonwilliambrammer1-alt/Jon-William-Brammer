export type RecipeCategory = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack' | 'Dessert';

export type GroceryCategory =
  | 'Produce'
  | 'Dairy & Eggs'
  | 'Meat & Seafood'
  | 'Pantry & Dry Goods'
  | 'Spices & Seasonings'
  | 'Bakery'
  | 'Frozen'
  | 'Beverages';

export interface Ingredient {
  id?: string;
  name: string;
  amount: number;
  unit: string;
  category: GroceryCategory;
}

export interface Recipe {
  id: string;
  title: string;
  description: string;
  category: RecipeCategory;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  defaultServings: number;
  caloriesPerServing?: number;
  proteinGrams?: number;
  carbsGrams?: number;
  fatGrams?: number;
  ingredients: Ingredient[];
  instructions: string[];
  imageUrl?: string;
  isFavorite?: boolean;
}

export type DaysOfWeek = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
export type MealSlotType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

export interface MealPlanEntry {
  id: string;
  day: DaysOfWeek;
  slot: MealSlotType;
  recipeId: string;
  servings: number;
}

export interface GroceryItem {
  id: string;
  name: string;
  amount: number;
  unit: string;
  category: GroceryCategory;
  checked: boolean;
  isCustom?: boolean;
}
