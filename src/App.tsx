import React, { useState, useEffect } from 'react';
import { Recipe, MealPlanEntry, GroceryItem } from './types';
import { INITIAL_RECIPES } from './data/seedRecipes';
import { compileGroceryList } from './utils/helpers';
import { Navbar } from './components/Navbar';
import { ApexHyperAIHub } from './components/ApexHyperAIHub';
import { RecipeList } from './components/RecipeList';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import { RecipeModal } from './components/RecipeModal';
import { MealPlanner } from './components/MealPlanner';
import { GroceryList } from './components/GroceryList';
import { AIChefAssistant } from './components/AIChefAssistant';
import { CommanderSecurityBadgeModal } from './components/CommanderSecurityBadgeModal';
import { FortressAlertFlashOverlay } from './components/FortressAlertFlashOverlay';
import { OfflineIndicator } from './components/PWAInstallButton';
import {
  GlobalVoiceStatusBar,
  useGlobalVoiceRecognition,
} from './components/GlobalVoiceController';
import {
  loadSavedState,
  safeGetStorageItem,
  safeRemoveStorageItem,
  safeSetStorageItem,
} from './utils/buildPersistence';
import { VOICE_COMMAND_EVENT, type VoiceCommandMatch } from './utils/voiceCommands';

const VALID_MAIN_TABS = new Set(['enterprise', 'recipes', 'planner', 'grocery', 'ai-chef']);

export default function App() {
  // Load initial state from localStorage or defaults safely
  const [recipes, setRecipes] = useState<Recipe[]>(() =>
    loadSavedState<Recipe[]>('chefscale_recipes', INITIAL_RECIPES)
  );

  const [mealPlan, setMealPlan] = useState<MealPlanEntry[]>(() =>
    loadSavedState<MealPlanEntry[]>('chefscale_mealplan', [
      { id: 'mp-1', day: 'Monday', slot: 'Breakfast', recipeId: 'rec-1', servings: 2 },
      { id: 'mp-2', day: 'Monday', slot: 'Dinner', recipeId: 'rec-2', servings: 2 },
      { id: 'mp-3', day: 'Tuesday', slot: 'Lunch', recipeId: 'rec-3', servings: 2 },
      { id: 'mp-4', day: 'Wednesday', slot: 'Dinner', recipeId: 'rec-4', servings: 4 },
    ])
  );

  const [customGroceryItems, setCustomGroceryItems] = useState<GroceryItem[]>(() =>
    loadSavedState<GroceryItem[]>('chefscale_custom_grocery', [])
  );

  const [checkedGroceryIds, setCheckedGroceryIds] = useState<Record<string, boolean>>(() =>
    loadSavedState<Record<string, boolean>>('chefscale_checked_grocery', {})
  );

  const [activeMainTab, setActiveMainTab] = useState<'enterprise' | 'recipes' | 'planner' | 'grocery' | 'ai-chef'>(() => {
    const saved = safeGetStorageItem('apex_active_main_tab');
    return saved && VALID_MAIN_TABS.has(saved)
      ? (saved as 'enterprise' | 'recipes' | 'planner' | 'grocery' | 'ai-chef')
      : 'enterprise';
  });

  const [isLiveMode, setIsLiveMode] = useState<boolean>(() =>
    loadSavedState<boolean>('jbeg_is_live_mode', true)
  );

  const [badgeNumber, setBadgeNumber] = useState<string>(() => {
    return safeGetStorageItem('jbeg_badge_number') || 'JBEG-SEC-2026-0001';
  });

  const [isBadgeModalOpen, setIsBadgeModalOpen] = useState(false);

  const globalVoice = useGlobalVoiceRecognition({
    onNavigateMainTab: (tab) => setActiveMainTab(tab),
    onOpenBadgeModal: () => setIsBadgeModalOpen(true),
  });

  // Modals state
  const [selectedRecipeForDetail, setSelectedRecipeForDetail] = useState<Recipe | null>(null);
  const [isRecipeModalOpen, setIsRecipeModalOpen] = useState(false);
  const [recipeToEdit, setRecipeToEdit] = useState<Recipe | null>(null);

  // Clean up legacy localStorage gate flag if present
  useEffect(() => {
    safeRemoveStorageItem('jbeg_gov_authorized');
  }, []);

  // Handle top-level workspace & badge actions triggered from VoiceCommandHub or any voice source
  useEffect(() => {
    const handleVoiceEvent = (evt: Event) => {
      const detail = (evt as CustomEvent<{ match?: VoiceCommandMatch }>).detail;
      const spec = detail?.match?.spec;
      if (!spec) return;
      if (spec.targetMainTab) {
        setActiveMainTab(spec.targetMainTab);
      }
      if (spec.id === 'open-badge') {
        setIsBadgeModalOpen(true);
      }
    };
    window.addEventListener(VOICE_COMMAND_EVENT, handleVoiceEvent);
    return () => window.removeEventListener(VOICE_COMMAND_EVENT, handleVoiceEvent);
  }, []);

  useEffect(() => {
    safeSetStorageItem('apex_active_main_tab', activeMainTab);
  }, [activeMainTab]);

  // Sync with localStorage
  useEffect(() => {
    safeSetStorageItem('jbeg_is_live_mode', JSON.stringify(isLiveMode));
  }, [isLiveMode]);

  useEffect(() => {
    safeSetStorageItem('jbeg_badge_number', badgeNumber);
  }, [badgeNumber]);

  // Sync with localStorage
  useEffect(() => {
    safeSetStorageItem('chefscale_recipes', JSON.stringify(recipes));
  }, [recipes]);

  useEffect(() => {
    safeSetStorageItem('chefscale_mealplan', JSON.stringify(mealPlan));
  }, [mealPlan]);

  useEffect(() => {
    safeSetStorageItem('chefscale_custom_grocery', JSON.stringify(customGroceryItems));
  }, [customGroceryItems]);

  useEffect(() => {
    safeSetStorageItem('chefscale_checked_grocery', JSON.stringify(checkedGroceryIds));
  }, [checkedGroceryIds]);

  // Recipe Handlers
  const handleToggleFavorite = (id: string) => {
    setRecipes((prev) =>
      prev.map((r) => (r.id === id ? { ...r, isFavorite: !r.isFavorite } : r))
    );
  };

  const handleSaveRecipe = (recipe: Recipe) => {
    setRecipes((prev) => {
      const exists = prev.some((r) => r.id === recipe.id);
      if (exists) {
        return prev.map((r) => (r.id === recipe.id ? recipe : r));
      } else {
        return [recipe, ...prev];
      }
    });
  };

  const handleDeleteRecipe = (id: string) => {
    setRecipes((prev) => prev.filter((r) => r.id !== id));
    setMealPlan((prev) => prev.filter((m) => m.recipeId !== id));
  };

  // Meal Plan Handlers
  const handleAddMeal = (entry: MealPlanEntry) => {
    setMealPlan((prev) => [...prev.filter((m) => !(m.day === entry.day && m.slot === entry.slot)), entry]);
  };

  const handleRemoveMeal = (entryId: string) => {
    setMealPlan((prev) => prev.filter((m) => m.id !== entryId));
  };

  const handleUpdateMealServings = (entryId: string, servings: number) => {
    setMealPlan((prev) =>
      prev.map((m) => (m.id === entryId ? { ...m, servings } : m))
    );
  };

  // Grocery List Compilation
  const compiledGroceryItems = compileGroceryList(mealPlan, recipes);
  const allGroceryItems: GroceryItem[] = [
    ...compiledGroceryItems.map((item) => ({
      ...item,
      checked: !!checkedGroceryIds[item.name.toLowerCase()],
    })),
    ...customGroceryItems.map((item) => ({
      ...item,
      checked: !!checkedGroceryIds[item.id],
    })),
  ];

  const handleToggleGroceryItem = (id: string) => {
    const item = allGroceryItems.find((i) => i.id === id);
    if (!item) return;
    const key = item.isCustom ? item.id : item.name.toLowerCase();
    setCheckedGroceryIds((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleAddCustomGroceryItem = (item: GroceryItem) => {
    setCustomGroceryItems((prev) => [item, ...prev]);
  };

  const handleRemoveGroceryItem = (id: string) => {
    setCustomGroceryItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleClearCheckedGrocery = () => {
    const newChecked = { ...checkedGroceryIds };
    allGroceryItems.forEach((i) => {
      if (i.checked) {
        const key = i.isCustom ? i.id : i.name.toLowerCase();
        delete newChecked[key];
      }
    });
    setCheckedGroceryIds(newChecked);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-indigo-600 selection:text-white pb-16">
      {/* Global Real-Time 512-568-4013 Audio/Visual Override Flash Overlay */}
      <FortressAlertFlashOverlay />

      {/* Offline PWA connectivity banner */}
      <OfflineIndicator />

      {/* Navigation */}
      <Navbar
        activeMainTab={activeMainTab}
        setActiveMainTab={setActiveMainTab}
        recipeCount={recipes.length}
        plannedMealsCount={mealPlan.length}
        groceryCount={allGroceryItems.length}
        onOpenBadgeModal={() => setIsBadgeModalOpen(true)}
        isLiveMode={isLiveMode}
        isVoiceListening={globalVoice.isListening}
        onToggleVoice={globalVoice.toggleListening}
      />

      {/* Hands-Free Web Speech API live status banner */}
      <GlobalVoiceStatusBar
        isListening={globalVoice.isListening}
        transcript={globalVoice.transcript}
        lastBanner={globalVoice.lastBanner}
        voiceError={globalVoice.voiceError}
        onStop={globalVoice.stopListening}
        onDismiss={globalVoice.clearBanner}
      />

      {/* Commander Security Badge Modal */}
      <CommanderSecurityBadgeModal
        isOpen={isBadgeModalOpen}
        onClose={() => setIsBadgeModalOpen(false)}
        isLiveMode={isLiveMode}
        setIsLiveMode={setIsLiveMode}
        badgeNumber={badgeNumber}
        setBadgeNumber={setBadgeNumber}
        activeMainTab={activeMainTab}
        recipes={recipes}
      />

      {/* Main Content Views */}
      <main>
        {activeMainTab === 'enterprise' && <ApexHyperAIHub />}

        {activeMainTab === 'recipes' && (
          <RecipeList
            recipes={recipes}
            onSelectRecipe={(recipe) => setSelectedRecipeForDetail(recipe)}
            onToggleFavorite={handleToggleFavorite}
            onAddNew={() => {
              setRecipeToEdit(null);
              setIsRecipeModalOpen(true);
            }}
            onOpenAI={() => setActiveMainTab('ai-chef')}
          />
        )}

        {activeMainTab === 'planner' && (
          <MealPlanner
            mealPlan={mealPlan}
            recipes={recipes}
            onAddMeal={handleAddMeal}
            onRemoveMeal={handleRemoveMeal}
            onUpdateServings={handleUpdateMealServings}
            onOpenAIPlanner={() => setActiveMainTab('ai-chef')}
          />
        )}

        {activeMainTab === 'grocery' && (
          <GroceryList
            items={allGroceryItems}
            onToggleItem={handleToggleGroceryItem}
            onAddCustomItem={handleAddCustomGroceryItem}
            onRemoveItem={handleRemoveGroceryItem}
            onClearChecked={handleClearCheckedGrocery}
          />
        )}

        {activeMainTab === 'ai-chef' && (
          <AIChefAssistant
            recipes={recipes}
            onSaveGeneratedRecipe={handleSaveRecipe}
            onApplyAIPlan={(newEntries) => {
              setMealPlan(newEntries);
              setActiveMainTab('planner');
            }}
          />
        )}
      </main>

      {/* Recipe Detail Modal */}
      <RecipeDetailModal
        recipe={selectedRecipeForDetail}
        onClose={() => setSelectedRecipeForDetail(null)}
        onToggleFavorite={handleToggleFavorite}
        onEdit={(recipe) => {
          setRecipeToEdit(recipe);
          setIsRecipeModalOpen(true);
        }}
        onDelete={handleDeleteRecipe}
        onAddToMealPlanModal={(_recipe) => {
          setActiveMainTab('planner');
        }}
      />

      {/* Add / Edit Recipe Modal */}
      <RecipeModal
        recipeToEdit={recipeToEdit}
        isOpen={isRecipeModalOpen}
        onClose={() => {
          setIsRecipeModalOpen(false);
          setRecipeToEdit(null);
        }}
        onSave={handleSaveRecipe}
        onOpenAIGenerator={() => setActiveMainTab('ai-chef')}
      />
    </div>
  );
}
