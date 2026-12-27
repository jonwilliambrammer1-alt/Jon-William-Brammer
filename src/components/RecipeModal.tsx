import React, { useState } from 'react';
import { Recipe, RecipeCategory, Ingredient, GroceryCategory } from '../types';
import { X, Plus, Trash2, Save, Sparkles } from 'lucide-react';

interface RecipeModalProps {
  recipeToEdit?: Recipe | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (recipe: Recipe) => void;
  onOpenAIGenerator?: () => void;
}

const CATEGORIES: RecipeCategory[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Dessert'];
const GROCERY_CATEGORIES: GroceryCategory[] = [
  'Produce',
  'Dairy & Eggs',
  'Meat & Seafood',
  'Pantry & Dry Goods',
  'Spices & Seasonings',
  'Bakery',
  'Frozen',
  'Beverages',
];

export const RecipeModal: React.FC<RecipeModalProps> = ({
  recipeToEdit,
  isOpen,
  onClose,
  onSave,
  onOpenAIGenerator,
}) => {
  const [title, setTitle] = useState(recipeToEdit?.title || '');
  const [description, setDescription] = useState(recipeToEdit?.description || '');
  const [category, setCategory] = useState<RecipeCategory>(recipeToEdit?.category || 'Dinner');
  const [prepTimeMinutes, setPrepTimeMinutes] = useState(recipeToEdit?.prepTimeMinutes ?? 15);
  const [cookTimeMinutes, setCookTimeMinutes] = useState(recipeToEdit?.cookTimeMinutes ?? 20);
  const [defaultServings, setDefaultServings] = useState(recipeToEdit?.defaultServings ?? 4);
  const [caloriesPerServing, setCaloriesPerServing] = useState(recipeToEdit?.caloriesPerServing ?? 450);
  const [proteinGrams, setProteinGrams] = useState(recipeToEdit?.proteinGrams ?? 25);
  const [carbsGrams, setCarbsGrams] = useState(recipeToEdit?.carbsGrams ?? 35);
  const [fatGrams, setFatGrams] = useState(recipeToEdit?.fatGrams ?? 18);
  const [imageUrl, setImageUrl] = useState(recipeToEdit?.imageUrl || '');

  const [ingredients, setIngredients] = useState<Ingredient[]>(
    recipeToEdit?.ingredients || [
      { name: '', amount: 1, unit: 'cup', category: 'Produce' },
    ]
  );
  const [instructions, setInstructions] = useState<string[]>(
    recipeToEdit?.instructions || ['']
  );

  React.useEffect(() => {
    if (!isOpen) return;
    setTitle(recipeToEdit?.title || '');
    setDescription(recipeToEdit?.description || '');
    setCategory(recipeToEdit?.category || 'Dinner');
    setPrepTimeMinutes(recipeToEdit?.prepTimeMinutes ?? 15);
    setCookTimeMinutes(recipeToEdit?.cookTimeMinutes ?? 20);
    setDefaultServings(recipeToEdit?.defaultServings ?? 4);
    setCaloriesPerServing(recipeToEdit?.caloriesPerServing ?? 450);
    setProteinGrams(recipeToEdit?.proteinGrams ?? 25);
    setCarbsGrams(recipeToEdit?.carbsGrams ?? 35);
    setFatGrams(recipeToEdit?.fatGrams ?? 18);
    setImageUrl(recipeToEdit?.imageUrl || '');
    setIngredients(
      recipeToEdit?.ingredients || [
        { name: '', amount: 1, unit: 'cup', category: 'Produce' },
      ]
    );
    setInstructions(recipeToEdit?.instructions || ['']);
  }, [isOpen, recipeToEdit]);

  if (!isOpen) return null;

  const handleAddIngredient = () => {
    setIngredients([...ingredients, { name: '', amount: 1, unit: 'pcs', category: 'Produce' }]);
  };

  const handleRemoveIngredient = (index: number) => {
    setIngredients(ingredients.filter((_, i) => i !== index));
  };

  const handleIngredientChange = (index: number, field: keyof Ingredient, value: any) => {
    const updated = [...ingredients];
    updated[index] = { ...updated[index], [field]: value };
    setIngredients(updated);
  };

  const handleAddInstruction = () => {
    setInstructions([...instructions, '']);
  };

  const handleRemoveInstruction = (index: number) => {
    setInstructions(instructions.filter((_, i) => i !== index));
  };

  const handleInstructionChange = (index: number, value: string) => {
    const updated = [...instructions];
    updated[index] = value;
    setInstructions(updated);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const newRecipe: Recipe = {
      id: recipeToEdit ? recipeToEdit.id : `rec-${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      category,
      prepTimeMinutes: Number(prepTimeMinutes) || 0,
      cookTimeMinutes: Number(cookTimeMinutes) || 0,
      defaultServings: Number(defaultServings) || 1,
      caloriesPerServing: Number(caloriesPerServing) || undefined,
      proteinGrams: Number(proteinGrams) || undefined,
      carbsGrams: Number(carbsGrams) || undefined,
      fatGrams: Number(fatGrams) || undefined,
      ingredients: ingredients.filter((i) => i.name.trim() !== ''),
      instructions: instructions.filter((step) => step.trim() !== ''),
      imageUrl: imageUrl.trim() || 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=800&q=80',
      isFavorite: recipeToEdit ? recipeToEdit.isFavorite : false,
    };

    onSave(newRecipe);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-100 flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-stone-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-xl font-bold font-serif text-stone-900">
              {recipeToEdit ? 'Edit Recipe' : 'Create New Recipe'}
            </h2>
            <p className="text-xs text-stone-500">Add ingredients and instructions for meal planning & grocery lists.</p>
          </div>
          <div className="flex items-center space-x-2">
            {!recipeToEdit && onOpenAIGenerator && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAIGenerator();
                }}
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold text-xs transition-all"
              >
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>Generate with AI</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-stone-400 hover:text-stone-600 hover:bg-stone-100 transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1">Recipe Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Garlic Herb Butter Steak"
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 font-medium text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief appetizing description of the dish..."
                className="w-full px-4 py-2 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RecipeCategory)}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm bg-white"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1">Default Servings</label>
              <input
                type="number"
                min={1}
                value={defaultServings}
                onChange={(e) => setDefaultServings(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1">Prep Time (mins)</label>
              <input
                type="number"
                min={0}
                value={prepTimeMinutes}
                onChange={(e) => setPrepTimeMinutes(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1">Cook Time (mins)</label>
              <input
                type="number"
                min={0}
                value={cookTimeMinutes}
                onChange={(e) => setCookTimeMinutes(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1">Calories / Serving</label>
              <input
                type="number"
                min={0}
                value={caloriesPerServing}
                onChange={(e) => setCaloriesPerServing(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1">Protein (g)</label>
              <input
                type="number"
                min={0}
                value={proteinGrams}
                onChange={(e) => setProteinGrams(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1">Carbs (g)</label>
              <input
                type="number"
                min={0}
                value={carbsGrams}
                onChange={(e) => setCarbsGrams(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1">Fat (g)</label>
              <input
                type="number"
                min={0}
                value={fatGrams}
                onChange={(e) => setFatGrams(Number(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1">Image URL</label>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://images.unsplash.com/..."
                className="w-full px-4 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm"
              />
            </div>
          </div>

          {/* Ingredients Section */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="block text-sm font-bold text-stone-900 font-serif">Ingredients</label>
              <button
                type="button"
                onClick={handleAddIngredient}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold text-xs transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Ingredient</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {ingredients.map((ing, idx) => (
                <div key={idx} className="flex items-center space-x-2 bg-stone-50 p-2.5 rounded-xl border border-stone-200">
                  <input
                    type="text"
                    placeholder="Ingredient Name"
                    value={ing.name}
                    onChange={(e) => handleIngredientChange(idx, 'name', e.target.value)}
                    className="flex-2 px-3 py-1.5 rounded-lg border border-stone-300 text-sm bg-white outline-none"
                  />
                  <input
                    type="number"
                    step="any"
                    min={0}
                    placeholder="Amt"
                    value={ing.amount}
                    onChange={(e) => handleIngredientChange(idx, 'amount', Number(e.target.value))}
                    className="w-20 px-3 py-1.5 rounded-lg border border-stone-300 text-sm bg-white outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Unit (cup, tbsp, lbs)"
                    value={ing.unit}
                    onChange={(e) => handleIngredientChange(idx, 'unit', e.target.value)}
                    className="w-24 px-3 py-1.5 rounded-lg border border-stone-300 text-sm bg-white outline-none"
                  />
                  <select
                    value={ing.category}
                    onChange={(e) => handleIngredientChange(idx, 'category', e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 text-sm bg-white outline-none"
                  >
                    {GROCERY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleRemoveIngredient(idx)}
                    className="p-2 text-stone-400 hover:text-rose-600 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Instructions Section */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="block text-sm font-bold text-stone-900 font-serif">Instructions</label>
              <button
                type="button"
                onClick={handleAddInstruction}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold text-xs transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Step</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {instructions.map((step, idx) => (
                <div key={idx} className="flex items-start space-x-2 bg-stone-50 p-2.5 rounded-xl border border-stone-200">
                  <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0 text-xs mt-1">
                    {idx + 1}
                  </span>
                  <textarea
                    rows={2}
                    placeholder={`Step ${idx + 1} instructions...`}
                    value={step}
                    onChange={(e) => handleInstructionChange(idx, e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 text-sm bg-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveInstruction(idx)}
                    className="p-2 text-stone-400 hover:text-rose-600 transition-all mt-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Footer Submit */}
          <div className="pt-4 border-t border-stone-200 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-100 font-medium text-sm transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-semibold text-sm shadow-md shadow-emerald-600/20 transition-all"
            >
              <Save className="w-4 h-4" />
              <span>Save Recipe</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
