import React, { useState } from 'react';
import { MealPlanEntry, Recipe, DaysOfWeek, MealSlotType } from '../types';
import { CalendarDays, Plus, Trash2, Users, Clock, Flame, Sparkles, ChefHat } from 'lucide-react';

interface MealPlannerProps {
  mealPlan: MealPlanEntry[];
  recipes: Recipe[];
  onAddMeal: (entry: MealPlanEntry) => void;
  onRemoveMeal: (entryId: string) => void;
  onUpdateServings: (entryId: string, servings: number) => void;
  onOpenAIPlanner: () => void;
}

const DAYS: DaysOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SLOTS: MealSlotType[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

export const MealPlanner: React.FC<MealPlannerProps> = ({
  mealPlan,
  recipes,
  onAddMeal,
  onRemoveMeal,
  onUpdateServings,
  onOpenAIPlanner,
}) => {
  const [selectedDayForModal, setSelectedDayForModal] = useState<DaysOfWeek | null>(null);
  const [selectedSlotForModal, setSelectedSlotForModal] = useState<MealSlotType | null>(null);
  const [chosenRecipeId, setChosenRecipeId] = useState<string>(recipes[0]?.id || '');
  const [servingsInput, setServingsInput] = useState<number>(2);

  const handleOpenAddModal = (day: DaysOfWeek, slot: MealSlotType) => {
    setSelectedDayForModal(day);
    setSelectedSlotForModal(slot);
    setChosenRecipeId(recipes[0]?.id || '');
    setServingsInput(2);
  };

  const handleSaveMealAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDayForModal || !selectedSlotForModal || !chosenRecipeId) return;

    const recipe = recipes.find((r) => r.id === chosenRecipeId);
    const servings = servingsInput || (recipe ? recipe.defaultServings : 2);

    const newEntry: MealPlanEntry = {
      id: `mp-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      day: selectedDayForModal,
      slot: selectedSlotForModal,
      recipeId: chosenRecipeId,
      servings,
    };

    onAddMeal(newEntry);
    setSelectedDayForModal(null);
    setSelectedSlotForModal(null);
  };

  // Calculate weekly nutrition summary
  let totalWeeklyCalories = 0;
  let totalWeeklyPrepTime = 0;

  mealPlan.forEach((entry) => {
    const rec = recipes.find((r) => r.id === entry.recipeId);
    if (rec) {
      if (rec.caloriesPerServing) {
        totalWeeklyCalories += rec.caloriesPerServing * entry.servings;
      }
      totalWeeklyPrepTime += rec.prepTimeMinutes + rec.cookTimeMinutes;
    }
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Planner Header Banner */}
      <div className="bg-gradient-to-r from-teal-900 via-emerald-900 to-stone-900 rounded-3xl p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold uppercase tracking-wider">
            <CalendarDays className="w-4 h-4" />
            <span>Weekly Schedule</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold font-serif">7-Day Meal Planner</h1>
          <p className="text-stone-300 text-sm max-w-xl">
            Organize your week by slotting in your favorite recipes. Ingredients automatically compile into your grocery checklist!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10">
          <div>
            <div className="text-xs text-stone-300 uppercase tracking-wider">Planned Meals</div>
            <div className="text-2xl font-black font-serif text-emerald-400">{mealPlan.length}</div>
          </div>
          <div className="h-8 w-px bg-white/20" />
          <div>
            <div className="text-xs text-stone-300 uppercase tracking-wider">Est. Calories</div>
            <div className="text-2xl font-black font-serif text-amber-300">{totalWeeklyCalories.toLocaleString()}</div>
          </div>
          <button
            onClick={onOpenAIPlanner}
            className="ml-auto md:ml-4 flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow-md shadow-emerald-500/30 transition-all"
          >
            <Sparkles className="w-4 h-4 text-amber-200" />
            <span>AI Meal Plan</span>
          </button>
        </div>
      </div>

      {/* 7-Day Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-4">
        {DAYS.map((day) => {
          const dayEntries = mealPlan.filter((e) => e.day === day);

          return (
            <div
              key={day}
              className="bg-white rounded-3xl border border-stone-200/80 shadow-xs p-4 flex flex-col space-y-4"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <h3 className="font-serif font-bold text-stone-900 text-lg">{day}</h3>
                <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full">
                  {dayEntries.length} {dayEntries.length === 1 ? 'meal' : 'meals'}
                </span>
              </div>

              {/* Meal Slots for this day */}
              <div className="space-y-3 flex-1">
                {SLOTS.map((slot) => {
                  const entry = dayEntries.find((e) => e.slot === slot);
                  const recipe = entry ? recipes.find((r) => r.id === entry.recipeId) : null;

                  return (
                    <div
                      key={slot}
                      className="rounded-2xl border border-stone-100 bg-stone-50/70 p-3 space-y-2.5 transition-all hover:border-stone-200"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">{slot}</span>
                        {!entry && (
                          <button
                            onClick={() => handleOpenAddModal(day, slot)}
                            className="p-1 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-all"
                            title={`Add ${slot}`}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {entry && recipe ? (
                        <div className="space-y-2 bg-white p-3 rounded-xl border border-stone-200/60 shadow-2xs">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-bold text-stone-900 text-sm line-clamp-1">{recipe.title}</h4>
                            <button
                              onClick={() => onRemoveMeal(entry.id)}
                              className="text-stone-400 hover:text-rose-600 transition-all"
                              title="Remove meal"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center justify-between text-xs text-stone-500 pt-1 border-t border-stone-100">
                            <div className="flex items-center space-x-1">
                              <Users className="w-3.5 h-3.5 text-emerald-600" />
                              <select
                                value={entry.servings}
                                onChange={(e) => onUpdateServings(entry.id, Number(e.target.value))}
                                className="bg-stone-100 font-semibold text-stone-800 rounded px-1.5 py-0.5 outline-none cursor-pointer"
                              >
                                {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((s) => (
                                  <option key={s} value={s}>{s} srv</option>
                                ))}
                              </select>
                            </div>
                            {recipe.caloriesPerServing && (
                              <span className="font-semibold text-amber-600">
                                {Math.round(recipe.caloriesPerServing * entry.servings)} kcal
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleOpenAddModal(day, slot)}
                          className="w-full py-2 border-2 border-dashed border-stone-200 rounded-xl text-stone-400 hover:text-emerald-600 hover:border-emerald-300 text-xs font-medium flex items-center justify-center space-x-1 transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add {slot}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Meal Assignment Modal */}
      {selectedDayForModal && selectedSlotForModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-stone-100">
            <div>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 uppercase tracking-wider">
                {selectedDayForModal} • {selectedSlotForModal}
              </span>
              <h2 className="text-xl font-bold font-serif text-stone-900 mt-2">Assign Recipe</h2>
              <p className="text-xs text-stone-500">Choose a recipe from your library to add to this meal slot.</p>
            </div>

            <form onSubmit={handleSaveMealAssignment} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1.5">Select Recipe</label>
                <select
                  value={chosenRecipeId}
                  onChange={(e) => {
                    setChosenRecipeId(e.target.value);
                    const rec = recipes.find((r) => r.id === e.target.value);
                    if (rec) setServingsInput(rec.defaultServings);
                  }}
                  className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm bg-white"
                >
                  {recipes.map((recipe) => (
                    <option key={recipe.id} value={recipe.id}>
                      {recipe.title} ({recipe.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wide mb-1.5">Servings for this Meal</label>
                <input
                  type="number"
                  min={1}
                  value={servingsInput}
                  onChange={(e) => setServingsInput(Number(e.target.value))}
                  className="w-full px-4 py-3 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-stone-900 text-sm"
                />
              </div>

              <div className="pt-4 border-t border-stone-200 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDayForModal(null);
                    setSelectedSlotForModal(null);
                  }}
                  className="px-5 py-2.5 rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-100 font-medium text-sm transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-semibold text-sm shadow-md shadow-emerald-600/20 transition-all"
                >
                  Add to Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
