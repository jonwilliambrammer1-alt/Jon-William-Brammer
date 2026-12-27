import { Recipe } from '../types';

export const INITIAL_RECIPES: Recipe[] = [
  {
    id: 'rec-1',
    title: 'Avocado Toast with Poached Eggs',
    description: 'Crispy sourdough toast topped with creamy smashed avocado, perfectly poached eggs, and everything bagel seasoning.',
    category: 'Breakfast',
    prepTimeMinutes: 10,
    cookTimeMinutes: 5,
    defaultServings: 2,
    caloriesPerServing: 380,
    proteinGrams: 16,
    carbsGrams: 30,
    fatGrams: 22,
    ingredients: [
      { name: 'Sourdough Bread', amount: 2, unit: 'slices', category: 'Bakery' },
      { name: 'Ripe Avocados', amount: 1, unit: 'pcs', category: 'Produce' },
      { name: 'Eggs', amount: 2, unit: 'pcs', category: 'Dairy & Eggs' },
      { name: 'Lemon Juice', amount: 1, unit: 'tbsp', category: 'Produce' },
      { name: 'Everything Bagel Seasoning', amount: 1, unit: 'tsp', category: 'Spices & Seasonings' },
      { name: 'Olive Oil', amount: 1, unit: 'tbsp', category: 'Pantry & Dry Goods' }
    ],
    instructions: [
      'Toast the sourdough slices until golden and crisp.',
      'In a bowl, mash the avocado with lemon juice, salt, and pepper.',
      'Bring a pot of water to a gentle simmer, create a whirlpool, and poach the eggs for 3 minutes.',
      'Spread mashed avocado on toast, top with poached egg, and sprinkle with everything bagel seasoning and olive oil.'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80',
    isFavorite: true
  },
  {
    id: 'rec-2',
    title: 'Garlic Butter Salmon with Asparagus',
    description: 'Pan-seared salmon fillets glazed in a rich garlic, lemon, and herb butter sauce, served alongside tender roasted asparagus.',
    category: 'Dinner',
    prepTimeMinutes: 10,
    cookTimeMinutes: 15,
    defaultServings: 2,
    caloriesPerServing: 520,
    proteinGrams: 42,
    carbsGrams: 8,
    fatGrams: 36,
    ingredients: [
      { name: 'Salmon Fillets', amount: 2, unit: 'pcs', category: 'Meat & Seafood' },
      { name: 'Fresh Asparagus', amount: 1, unit: 'bunch', category: 'Produce' },
      { name: 'Butter', amount: 3, unit: 'tbsp', category: 'Dairy & Eggs' },
      { name: 'Garlic', amount: 3, unit: 'cloves', category: 'Produce' },
      { name: 'Lemon', amount: 0.5, unit: 'pcs', category: 'Produce' },
      { name: 'Olive Oil', amount: 1, unit: 'tbsp', category: 'Pantry & Dry Goods' }
    ],
    instructions: [
      'Preheat oven to 400°F (200°C) and trim asparagus ends.',
      'Season salmon with salt, pepper, and garlic powder.',
      'Heat olive oil in an oven-safe skillet over medium-high heat. Sear salmon skin-side up for 3 minutes.',
      'Flip salmon, add butter, minced garlic, and asparagus around the pan. Squeeze lemon juice over top.',
      'Transfer skillet to oven and roast for 8-10 minutes until salmon flakes easily.'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=800&q=80',
    isFavorite: true
  },
  {
    id: 'rec-3',
    title: 'Mediterranean Quinoa Salad',
    description: 'Refreshing and protein-packed quinoa tossed with cucumbers, cherry tomatoes, Kalamata olives, feta cheese, and zesty herb vinaigrette.',
    category: 'Lunch',
    prepTimeMinutes: 15,
    cookTimeMinutes: 15,
    defaultServings: 4,
    caloriesPerServing: 340,
    proteinGrams: 12,
    carbsGrams: 38,
    fatGrams: 16,
    ingredients: [
      { name: 'Quinoa', amount: 1, unit: 'cup', category: 'Pantry & Dry Goods' },
      { name: 'Water or Vegetable Broth', amount: 2, unit: 'cups', category: 'Pantry & Dry Goods' },
      { name: 'Cherry Tomatoes', amount: 1.5, unit: 'cups', category: 'Produce' },
      { name: 'Cucumber', amount: 1, unit: 'pcs', category: 'Produce' },
      { name: 'Kalamata Olives', amount: 0.5, unit: 'cup', category: 'Pantry & Dry Goods' },
      { name: 'Feta Cheese', amount: 0.75, unit: 'cup', category: 'Dairy & Eggs' },
      { name: 'Red Wine Vinegar', amount: 2, unit: 'tbsp', category: 'Pantry & Dry Goods' },
      { name: 'Extra Virgin Olive Oil', amount: 3, unit: 'tbsp', category: 'Pantry & Dry Goods' }
    ],
    instructions: [
      'Rinse quinoa thoroughly. Combine with water or broth in a saucepan, bring to a boil, then cover and simmer on low for 15 minutes. Let cool.',
      'Dice the cucumber and halve the cherry tomatoes.',
      'In a large mixing bowl, combine cooked quinoa, cucumber, cherry tomatoes, olives, and crumbled feta.',
      'Whisk olive oil, red wine vinegar, salt, and oregano together. Pour over salad and toss to coat.'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80',
    isFavorite: false
  },
  {
    id: 'rec-4',
    title: 'Creamy Chicken Tikka Masala',
    description: 'Tender marinated chicken chunks simmered in a spiced, creamy tomato curry sauce served with warm naan.',
    category: 'Dinner',
    prepTimeMinutes: 20,
    cookTimeMinutes: 30,
    defaultServings: 4,
    caloriesPerServing: 580,
    proteinGrams: 45,
    carbsGrams: 28,
    fatGrams: 32,
    ingredients: [
      { name: 'Chicken Breast', amount: 1.5, unit: 'lbs', category: 'Meat & Seafood' },
      { name: 'Plain Yogurt', amount: 0.5, unit: 'cup', category: 'Dairy & Eggs' },
      { name: 'Garlic', amount: 4, unit: 'cloves', category: 'Produce' },
      { name: 'Ginger', amount: 1, unit: 'tbsp', category: 'Produce' },
      { name: 'Garam Masala', amount: 2, unit: 'tbsp', category: 'Spices & Seasonings' },
      { name: 'Crushed Tomatoes', amount: 1, unit: 'can', category: 'Pantry & Dry Goods' },
      { name: 'Heavy Cream', amount: 0.75, unit: 'cup', category: 'Dairy & Eggs' },
      { name: 'Basmati Rice', amount: 1.5, unit: 'cups', category: 'Pantry & Dry Goods' }
    ],
    instructions: [
      'Marinate diced chicken in yogurt, garlic, ginger, and half the garam masala for 20 minutes.',
      'Cook basmati rice according to package instructions.',
      'In a large skillet, brown chicken pieces on high heat until golden, then remove from pan.',
      'In the same skillet, simmer crushed tomatoes, spices, and heavy cream for 15 minutes to create the sauce.',
      'Return chicken to the sauce and simmer for 10 minutes until cooked through. Serve over basmati rice.'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80',
    isFavorite: true
  },
  {
    id: 'rec-5',
    title: 'Berry Protein Smoothie Bowl',
    description: 'Blended frozen berries, banana, and vanilla protein powder topped with granola, chia seeds, and fresh berries.',
    category: 'Breakfast',
    prepTimeMinutes: 5,
    cookTimeMinutes: 0,
    defaultServings: 1,
    caloriesPerServing: 310,
    proteinGrams: 24,
    carbsGrams: 46,
    fatGrams: 6,
    ingredients: [
      { name: 'Frozen Mixed Berries', amount: 1, unit: 'cup', category: 'Frozen' },
      { name: 'Frozen Banana', amount: 1, unit: 'pcs', category: 'Frozen' },
      { name: 'Vanilla Protein Powder', amount: 1, unit: 'scoop', category: 'Pantry & Dry Goods' },
      { name: 'Almond Milk', amount: 0.75, unit: 'cup', category: 'Beverages' },
      { name: 'Granola', amount: 0.25, unit: 'cup', category: 'Pantry & Dry Goods' },
      { name: 'Chia Seeds', amount: 1, unit: 'tbsp', category: 'Pantry & Dry Goods' }
    ],
    instructions: [
      'Add frozen berries, frozen banana, protein powder, and almond milk to a blender.',
      'Blend on high speed until thick and smooth, stopping to scrape down sides if needed.',
      'Pour into a bowl and top with crunchy granola, chia seeds, and fresh berries.'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1590301157890-4810ed352733?auto=format&fit=crop&w=800&q=80',
    isFavorite: false
  }
];
