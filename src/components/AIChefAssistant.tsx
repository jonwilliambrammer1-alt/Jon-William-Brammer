import React, { useState } from 'react';
import { Recipe, MealPlanEntry, DaysOfWeek } from '../types';
import { Sparkles, ChefHat, Loader2, Plus, CalendarDays, ArrowRight } from 'lucide-react';

interface AIChefAssistantProps {
  onSaveGeneratedRecipe: (recipe: Recipe) => void;
  onApplyAIPlan: (newEntries: MealPlanEntry[]) => void;
  recipes: Recipe[];
}

export const AIChefAssistant: React.FC<AIChefAssistantProps> = ({
  onSaveGeneratedRecipe,
  onApplyAIPlan,
  recipes,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'recipe' | 'plan'>('recipe');

  // Recipe Generator State
  const [promptInput, setPromptInput] = useState('');
  const [ingredientsInput, setIngredientsInput] = useState('');
  const [loadingRecipe, setLoadingRecipe] = useState(false);
  const [generatedRecipe, setGeneratedRecipe] = useState<Recipe | null>(null);
  const [recipeError, setRecipeError] = useState('');

  // Meal Plan Generator State
  const [dietary, setDietary] = useState('Balanced & Healthy');
  const [goal, setGoal] = useState('High protein, easy weeknight meals');
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [planSuccess, setPlanSuccess] = useState(false);
  const [planError, setPlanError] = useState('');

  const handleGenerateRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingRecipe(true);
    setRecipeError('');
    setGeneratedRecipe(null);

    try {
      const response = await fetch('/api/generate-recipe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptInput,
          ingredients: ingredientsInput,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate recipe');
      }

      const recipeWithId: Recipe = {
        ...data,
        id: `ai-rec-${Date.now()}`,
        imageUrl: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80',
        isFavorite: true,
      };

      setGeneratedRecipe(recipeWithId);
    } catch (err: any) {
      setRecipeError(err.message || 'Error generating recipe with AI');
    } finally {
      setLoadingRecipe(false);
    }
  };

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingPlan(true);
    setPlanError('');
    setPlanSuccess(false);

    try {
      const response = await fetch('/api/suggest-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dietaryPreferences: dietary,
          goal: goal,
        }),
      });

      const planData = await response.json();
      if (!response.ok) {
        throw new Error(planData.error || 'Failed to suggest meal plan');
      }

      // planData is an array of 7 days with slots
      const newEntries: MealPlanEntry[] = [];
      const daysOrder: DaysOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

      planData.forEach((dayObj: any) => {
        const dayName = dayObj.day as DaysOfWeek;
        if (!daysOrder.includes(dayName)) return;

        dayObj.slots.forEach((slotObj: any) => {
          // create a recipe for each slot
          const newRecipe: Recipe = {
            id: `ai-plan-rec-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            title: slotObj.title,
            description: slotObj.description,
            category: slotObj.slot === 'Breakfast' ? 'Breakfast' : slotObj.slot === 'Lunch' ? 'Lunch' : 'Dinner',
            prepTimeMinutes: slotObj.prepTimeMinutes || 15,
            cookTimeMinutes: 20,
            defaultServings: slotObj.defaultServings || 2,
            ingredients: slotObj.ingredients,
            instructions: slotObj.instructions,
            imageUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
          };

          // save recipe to library first
          onSaveGeneratedRecipe(newRecipe);

          newEntries.push({
            id: `mp-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
            day: dayName,
            slot: slotObj.slot,
            recipeId: newRecipe.id,
            servings: newRecipe.defaultServings,
          });
        });
      });

      onApplyAIPlan(newEntries);
      setPlanSuccess(true);
    } catch (err: any) {
      setPlanError(err.message || 'Error suggesting meal plan');
    } finally {
      setLoadingPlan(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* AI Chef Header */}
      <div className="bg-gradient-to-r from-teal-900 via-emerald-900 to-stone-900 rounded-3xl p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-semibold uppercase tracking-wider">
            <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
            <span>Gemini AI Culinary Assistant</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold font-serif">AI Chef & Smart Meal Planner</h1>
          <p className="text-stone-300 text-sm max-w-xl">
            Instantly create professional structured recipes from any prompt or pantry ingredients, or auto-generate a full 7-day meal plan!
          </p>
        </div>

        {/* Sub-tabs toggle */}
        <div className="flex items-center space-x-2 bg-white/10 backdrop-blur-md p-1.5 rounded-2xl border border-white/10">
          <button
            onClick={() => setActiveSubTab('recipe')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === 'recipe' ? 'bg-white text-stone-900 shadow-md' : 'text-stone-300 hover:text-white'
            }`}
          >
            Recipe Generator
          </button>
          <button
            onClick={() => setActiveSubTab('plan')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === 'plan' ? 'bg-white text-stone-900 shadow-md' : 'text-stone-300 hover:text-white'
            }`}
          >
            7-Day Plan Generator
          </button>
        </div>
      </div>

      {activeSubTab === 'recipe' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Form Column */}
          <div className="lg:col-span-5 bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs space-y-6">
            <div>
              <h3 className="text-xl font-bold font-serif text-stone-900">Generate Custom Recipe</h3>
              <p className="text-xs text-stone-500 mt-1">Describe what you are craving or list leftover ingredients in your fridge.</p>
            </div>

            <form onSubmit={handleGenerateRecipe} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1.5">Recipe Prompt / Craving</label>
                <textarea
                  rows={3}
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder="e.g. A spicy Thai green curry with tofu and bell peppers, low carb..."
                  className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1.5">Pantry Ingredients to Use (Optional)</label>
                <input
                  type="text"
                  value={ingredientsInput}
                  onChange={(e) => setIngredientsInput(e.target.value)}
                  placeholder="e.g. chicken breast, broccoli, garlic, soy sauce"
                  className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm"
                />
              </div>

              {recipeError && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">{recipeError}</div>}

              <button
                type="submit"
                disabled={loadingRecipe}
                className="w-full flex items-center justify-center space-x-2 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
              >
                {loadingRecipe ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Gemini is crafting recipe...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>Generate Recipe with AI</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Result Column */}
          <div className="lg:col-span-7">
            {generatedRecipe ? (
              <div className="bg-white rounded-3xl border border-stone-200/80 shadow-md p-6 sm:p-8 space-y-6">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 uppercase tracking-wider">
                      {generatedRecipe.category}
                    </span>
                    <h2 className="text-2xl font-bold font-serif text-stone-900 mt-2">{generatedRecipe.title}</h2>
                    <p className="text-stone-600 text-sm mt-1">{generatedRecipe.description}</p>
                  </div>
                  <button
                    onClick={() => {
                      onSaveGeneratedRecipe(generatedRecipe);
                      alert('Recipe successfully saved to your library!');
                    }}
                    className="flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-md shadow-emerald-600/20 transition-all shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Save to Library</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-3 bg-stone-50 p-4 rounded-2xl border border-stone-200/60 text-center text-xs">
                  <div>
                    <div className="text-stone-500">Prep + Cook</div>
                    <div className="font-bold text-stone-900 text-sm">{generatedRecipe.prepTimeMinutes + generatedRecipe.cookTimeMinutes} mins</div>
                  </div>
                  <div>
                    <div className="text-stone-500">Servings</div>
                    <div className="font-bold text-stone-900 text-sm">{generatedRecipe.defaultServings}</div>
                  </div>
                  <div>
                    <div className="text-stone-500">Calories</div>
                    <div className="font-bold text-amber-600 text-sm">{generatedRecipe.caloriesPerServing ?? 'N/A'} kcal</div>
                  </div>
                </div>

                <div>
                  <h4 className="font-serif font-bold text-stone-900 mb-2">Ingredients ({generatedRecipe.ingredients.length})</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {generatedRecipe.ingredients.map((ing, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 text-xs border border-stone-200/60">
                        <span className="font-medium text-stone-800">{ing.name}</span>
                        <span className="font-semibold text-emerald-700 bg-white px-2 py-0.5 rounded border border-stone-200">
                          {ing.amount} {ing.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-serif font-bold text-stone-900 mb-2">Instructions</h4>
                  <div className="space-y-2">
                    {generatedRecipe.instructions.map((step, idx) => (
                      <div key={idx} className="flex items-start space-x-2.5 p-2.5 rounded-xl bg-stone-50 text-xs border border-stone-200/60">
                        <span className="w-5 h-5 rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <p className="text-stone-700 pt-0.5">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full min-h-[400px] bg-white rounded-3xl border border-stone-200/80 p-8 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <ChefHat className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold font-serif text-stone-900">Your AI Generated Recipe Appears Here</h3>
                <p className="text-sm text-stone-500 max-w-md">
                  Fill out your craving or leftover ingredients on the left and let Gemini AI create a complete structured recipe with ingredients and steps!
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Meal Plan Generator */
        <div className="bg-white rounded-3xl p-8 border border-stone-200/80 shadow-xs max-w-2xl mx-auto space-y-6">
          <div className="text-center space-y-2">
            <h3 className="text-2xl font-bold font-serif text-stone-900">Auto-Generate 7-Day Meal Plan</h3>
            <p className="text-xs text-stone-500">Gemini will build a balanced Mon–Sun schedule of breakfast, lunch, and dinner recipes.</p>
          </div>

          <form onSubmit={handleGeneratePlan} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1.5">Dietary Preferences</label>
              <input
                type="text"
                value={dietary}
                onChange={(e) => setDietary(e.target.value)}
                placeholder="e.g. Mediterranean, Vegetarian, High Protein"
                className="w-full px-4 py-3 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1.5">Health or Fitness Goal</label>
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="e.g. Quick 20-minute weeknight dinners, weight management"
                className="w-full px-4 py-3 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>

            {planError && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">{planError}</div>}
            {planSuccess && (
              <div className="p-4 rounded-2xl bg-emerald-50 text-emerald-800 text-sm font-semibold text-center border border-emerald-200">
                Successfully generated and assigned your 7-day meal plan! Check your Meal Planner and Grocery Checklist.
              </div>
            )}

            <button
              type="submit"
              disabled={loadingPlan}
              className="w-full flex items-center justify-center space-x-2 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
            >
              {loadingPlan ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Gemini is planning your week...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Generate Full 7-Day Plan</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
