import React, { useState } from 'react';
import { Recipe, RecipeCategory } from '../types';
import { Search, Plus, Heart, Clock, Users, Flame, ChefHat, Sparkles, Utensils } from 'lucide-react';

interface RecipeListProps {
  recipes: Recipe[];
  onSelectRecipe: (recipe: Recipe) => void;
  onToggleFavorite: (id: string) => void;
  onAddNew: () => void;
  onOpenAI: () => void;
}

const CATEGORIES: (RecipeCategory | 'All' | 'Favorites')[] = [
  'All',
  'Favorites',
  'Breakfast',
  'Lunch',
  'Dinner',
  'Snack',
  'Dessert',
];

export const RecipeList: React.FC<RecipeListProps> = ({
  recipes,
  onSelectRecipe,
  onToggleFavorite,
  onAddNew,
  onOpenAI,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<RecipeCategory | 'All' | 'Favorites'>('All');

  const filteredRecipes = recipes.filter((r) => {
    const matchesSearch =
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.ingredients.some((i) => i.name.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    if (selectedCategory === 'Favorites') return r.isFavorite;
    if (selectedCategory === 'All') return true;
    return r.category === selectedCategory;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Hero Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-900 via-teal-900 to-stone-900 text-white p-8 sm:p-12 shadow-xl">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-20 pointer-events-none hidden lg:block">
          <img
            src="https://images.unsplash.com/photo-1543353071-10c8ba85a904?auto=format&fit=crop&w=1000&q=80"
            alt="Cooking background"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold uppercase tracking-wider">
            <ChefHat className="w-4 h-4" />
            <span>Culinary Masterpiece</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black font-serif tracking-tight leading-tight">
            Your Favorite <span className="text-emerald-400">Recipes</span> & Meal Ideas
          </h1>
          <p className="text-stone-300 text-sm sm:text-base leading-relaxed">
            Add your signature recipes, dynamically scale ingredient amounts by serving count, and plan your weekly menu with ease.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={onAddNew}
              className="flex items-center space-x-2 px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm shadow-lg shadow-emerald-500/30 transition-all transform hover:-translate-y-0.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Recipe</span>
            </button>
            <button
              onClick={onOpenAI}
              className="flex items-center space-x-2 px-6 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm backdrop-blur-md border border-white/20 transition-all transform hover:-translate-y-0.5"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>AI Recipe Generator</span>
            </button>
          </div>
        </div>
      </div>

      {/* Search & Category Filter Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Category Pills */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-all ${
                selectedCategory === cat
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-200'
              }`}
            >
              {cat === 'Favorites' && <Heart className="w-3.5 h-3.5 inline-block mr-1.5 fill-current" />}
              {cat}
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <div className="relative min-w-[280px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search recipes or ingredients..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-stone-200 bg-white text-stone-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none shadow-xs"
          />
        </div>
      </div>

      {/* Recipes Grid */}
      {filteredRecipes.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-stone-200/80 shadow-xs p-8 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <Utensils className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-bold font-serif text-stone-900">No recipes found</h3>
          <p className="text-sm text-stone-500 max-w-md mx-auto">
            We couldn't find any recipes matching your search or category filter. Try adding a new recipe or generating one with AI!
          </p>
          <div className="flex items-center justify-center space-x-3 pt-2">
            <button
              onClick={onAddNew}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm shadow-md shadow-emerald-600/20 hover:bg-emerald-700 transition-all"
            >
              Add Recipe
            </button>
            <button
              onClick={onOpenAI}
              className="px-5 py-2.5 rounded-xl bg-stone-100 text-stone-700 font-semibold text-sm hover:bg-stone-200 transition-all"
            >
              Use AI Chef
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRecipes.map((recipe) => (
            <div
              key={recipe.id}
              className="group bg-white rounded-3xl border border-stone-200/80 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col cursor-pointer transform hover:-translate-y-1"
              onClick={() => onSelectRecipe(recipe)}
            >
              {/* Recipe Image Header */}
              <div className="relative h-52 w-full overflow-hidden bg-stone-100">
                <img
                  src={recipe.imageUrl || 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=800&q=80'}
                  alt={recipe.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-stone-900/60 via-transparent to-transparent" />

                {/* Category Badge */}
                <span className="absolute top-4 left-4 px-3 py-1 rounded-full text-xs font-semibold bg-white/90 backdrop-blur-md text-stone-800 shadow-xs">
                  {recipe.category}
                </span>

                {/* Favorite Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(recipe.id);
                  }}
                  className={`absolute top-4 right-4 p-2.5 rounded-full backdrop-blur-md transition-all ${
                    recipe.isFavorite ? 'bg-rose-500 text-white' : 'bg-white/80 text-stone-700 hover:bg-white'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${recipe.isFavorite ? 'fill-current' : ''}`} />
                </button>

                {/* Title overlay at bottom of image */}
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <h3 className="text-xl font-bold font-serif line-clamp-1">{recipe.title}</h3>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <p className="text-stone-600 text-sm line-clamp-2 leading-relaxed">{recipe.description}</p>

                {/* Meta details footer */}
                <div className="pt-4 border-t border-stone-100 flex items-center justify-between text-xs font-semibold text-stone-500">
                  <div className="flex items-center space-x-1.5">
                    <Clock className="w-4 h-4 text-emerald-600" />
                    <span>{recipe.prepTimeMinutes + recipe.cookTimeMinutes} mins</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <Users className="w-4 h-4 text-emerald-600" />
                    <span>{recipe.defaultServings} servings</span>
                  </div>
                  {recipe.caloriesPerServing && (
                    <div className="flex items-center space-x-1.5">
                      <Flame className="w-4 h-4 text-amber-500" />
                      <span>{recipe.caloriesPerServing} kcal</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
