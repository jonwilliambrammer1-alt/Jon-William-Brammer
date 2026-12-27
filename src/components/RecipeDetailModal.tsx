import React, { useState } from 'react';
import { Recipe } from '../types';
import { scaleIngredientAmount } from '../utils/helpers';
import { X, Clock, Users, Flame, Heart, Plus, Minus, Edit3, Trash2, Calendar } from 'lucide-react';

interface RecipeDetailModalProps {
  recipe: Recipe | null;
  onClose: () => void;
  onToggleFavorite: (id: string) => void;
  onEdit: (recipe: Recipe) => void;
  onDelete: (id: string) => void;
  onAddToMealPlanModal: (recipe: Recipe) => void;
}

export const RecipeDetailModal: React.FC<RecipeDetailModalProps> = ({
  recipe,
  onClose,
  onToggleFavorite,
  onEdit,
  onDelete,
  onAddToMealPlanModal,
}) => {
  if (!recipe) return null;

  const [servings, setServings] = useState<number>(recipe.defaultServings);

  const handleServingsChange = (delta: number) => {
    setServings((prev) => Math.max(1, prev + delta));
  };

  const scaleFactor = servings / recipe.defaultServings;
  const scaledCalories = recipe.caloriesPerServing ? Math.round(recipe.caloriesPerServing) : null;
  const scaledProtein = recipe.proteinGrams ? Math.round(recipe.proteinGrams) : null;
  const scaledCarbs = recipe.carbsGrams ? Math.round(recipe.carbsGrams) : null;
  const scaledFat = recipe.fatGrams ? Math.round(recipe.fatGrams) : null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-100 flex flex-col">
        {/* Header Image & Actions */}
        <div className="relative h-64 sm:h-80 w-full bg-stone-100">
          <img
            src={recipe.imageUrl || 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=1000&q=80'}
            alt={recipe.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-900/80 via-stone-900/30 to-transparent" />

          {/* Top Bar Buttons */}
          <div className="absolute top-4 right-4 flex items-center space-x-2">
            <button
              onClick={() => onToggleFavorite(recipe.id)}
              className={`p-2.5 rounded-full backdrop-blur-md transition-all ${
                recipe.isFavorite ? 'bg-rose-500 text-white' : 'bg-white/80 text-stone-700 hover:bg-white'
              }`}
            >
              <Heart className={`w-5 h-5 ${recipe.isFavorite ? 'fill-current' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2.5 rounded-full bg-white/80 text-stone-700 hover:bg-white backdrop-blur-md transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Title & Category overlay */}
          <div className="absolute bottom-6 left-6 right-6 text-white">
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500 text-white uppercase tracking-wider mb-2 inline-block">
              {recipe.category}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold font-serif leading-tight">{recipe.title}</h2>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 sm:p-8 space-y-6">
          <p className="text-stone-600 text-base leading-relaxed">{recipe.description}</p>

          {/* Meta Info Bar: Time & Servings Scaler */}
          <div className="bg-stone-50 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border border-stone-200/70">
            <div className="flex items-center space-x-6">
              <div className="flex items-center space-x-2 text-stone-700">
                <Clock className="w-5 h-5 text-emerald-600" />
                <div>
                  <div className="text-xs text-stone-500">Total Time</div>
                  <div className="font-semibold text-sm">{recipe.prepTimeMinutes + recipe.cookTimeMinutes} mins</div>
                </div>
              </div>
              <div className="h-8 w-px bg-stone-200" />
              <div className="flex items-center space-x-2 text-stone-700">
                <Flame className="w-5 h-5 text-amber-500" />
                <div>
                  <div className="text-xs text-stone-500">Nutrition / Serving</div>
                  <div className="font-semibold text-sm">
                    {scaledCalories ? `${scaledCalories} kcal` : 'N/A'}
                  </div>
                </div>
              </div>
            </div>

            {/* Serving Scaler Controller */}
            <div className="flex items-center space-x-3 bg-white px-4 py-2 rounded-xl shadow-xs border border-stone-200">
              <Users className="w-4 h-4 text-emerald-600" />
              <span className="text-xs font-semibold text-stone-700 uppercase tracking-wide">Servings:</span>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleServingsChange(-1)}
                  className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-700 font-bold transition-all"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-6 text-center font-bold text-stone-900">{servings}</span>
                <button
                  onClick={() => handleServingsChange(1)}
                  className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-700 font-bold transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Macros breakdown */}
          {(scaledProtein !== null || scaledCarbs !== null || scaledFat !== null) && (
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-3 text-center">
                <div className="text-xs text-emerald-700 font-medium">Protein</div>
                <div className="text-lg font-bold text-emerald-900">{scaledProtein ?? 0}g</div>
              </div>
              <div className="bg-amber-50/70 border border-amber-100 rounded-2xl p-3 text-center">
                <div className="text-xs text-amber-700 font-medium">Carbs</div>
                <div className="text-lg font-bold text-amber-900">{scaledCarbs ?? 0}g</div>
              </div>
              <div className="bg-rose-50/70 border border-rose-100 rounded-2xl p-3 text-center">
                <div className="text-xs text-rose-700 font-medium">Fat</div>
                <div className="text-lg font-bold text-rose-900">{scaledFat ?? 0}g</div>
              </div>
            </div>
          )}

          {/* Ingredients List with Scaled Amounts */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-stone-900 font-serif">Ingredients</h3>
              <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                Scaled for {servings} {servings === 1 ? 'serving' : 'servings'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {recipe.ingredients.map((ing, idx) => {
                const scaledAmt = scaleIngredientAmount(ing.amount, recipe.defaultServings, servings);
                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-200/60 text-sm"
                  >
                    <span className="font-medium text-stone-800">{ing.name}</span>
                    <span className="font-semibold text-emerald-700 bg-white px-2.5 py-1 rounded-lg border border-stone-200/70 shadow-2xs">
                      {scaledAmt} {ing.unit}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Instructions */}
          <div>
            <h3 className="text-lg font-bold text-stone-900 font-serif mb-3">Step-by-Step Instructions</h3>
            <div className="space-y-3">
              {recipe.instructions.map((step, idx) => (
                <div key={idx} className="flex items-start space-x-3.5 p-3.5 rounded-2xl bg-stone-50 border border-stone-200/60">
                  <div className="w-7 h-7 rounded-xl bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0 text-xs shadow-xs">
                    {idx + 1}
                  </div>
                  <p className="text-stone-700 text-sm leading-relaxed pt-1">{step}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Action Footer */}
          <div className="pt-4 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => {
                  onClose();
                  onEdit(recipe);
                }}
                className="flex items-center space-x-1.5 px-4 py-2 rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-100 font-medium text-sm transition-all"
              >
                <Edit3 className="w-4 h-4" />
                <span>Edit</span>
              </button>
              <button
                onClick={() => {
                  if (confirm('Are you sure you want to delete this recipe?')) {
                    onDelete(recipe.id);
                    onClose();
                  }
                }}
                className="flex items-center space-x-1.5 px-4 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 font-medium text-sm transition-all"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            </div>

            <button
              onClick={() => {
                onClose();
                onAddToMealPlanModal(recipe);
              }}
              className="flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-semibold text-sm shadow-md shadow-emerald-600/20 transition-all"
            >
              <Calendar className="w-4 h-4" />
              <span>Add to Meal Plan</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
