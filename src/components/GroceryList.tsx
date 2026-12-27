import React, { useState } from 'react';
import { GroceryItem, GroceryCategory } from '../types';
import { ShoppingCart, Check, Plus, Trash2, Copy, CheckCheck, RefreshCw } from 'lucide-react';

interface GroceryListProps {
  items: GroceryItem[];
  onToggleItem: (id: string) => void;
  onAddCustomItem: (item: GroceryItem) => void;
  onRemoveItem: (id: string) => void;
  onClearChecked: () => void;
}

const CATEGORIES: GroceryCategory[] = [
  'Produce',
  'Dairy & Eggs',
  'Meat & Seafood',
  'Pantry & Dry Goods',
  'Spices & Seasonings',
  'Bakery',
  'Frozen',
  'Beverages',
];

export const GroceryList: React.FC<GroceryListProps> = ({
  items,
  onToggleItem,
  onAddCustomItem,
  onRemoveItem,
  onClearChecked,
}) => {
  const [customName, setCustomName] = useState('');
  const [customAmount, setCustomAmount] = useState(1);
  const [customUnit, setCustomUnit] = useState('pcs');
  const [customCategory, setCustomCategory] = useState<GroceryCategory>('Produce');
  const [copied, setCopied] = useState(false);

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;

    const newItem: GroceryItem = {
      id: `custom-${Date.now()}`,
      name: customName.trim(),
      amount: Number(customAmount) || 1,
      unit: customUnit.trim() || 'pcs',
      category: customCategory,
      checked: false,
      isCustom: true,
    };

    onAddCustomItem(newItem);
    setCustomName('');
    setCustomAmount(1);
  };

  const handleCopyList = () => {
    const text = CATEGORIES.map((cat) => {
      const catItems = items.filter((i) => i.category === cat);
      if (catItems.length === 0) return '';
      const listStr = catItems
        .map((i) => `[${i.checked ? 'x' : ' '}] ${i.amount} ${i.unit} ${i.name}`)
        .join('\n');
      return `--- ${cat} ---\n${listStr}`;
    })
      .filter(Boolean)
      .join('\n\n');

    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const checkedCount = items.filter((i) => i.checked).length;
  const progressPercent = items.length > 0 ? Math.round((checkedCount / items.length) * 100) : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Grocery Header Banner */}
      <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-stone-900 rounded-3xl p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold uppercase tracking-wider">
            <ShoppingCart className="w-4 h-4" />
            <span>Smart Shopping Assistant</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold font-serif">Categorized Grocery Checklist</h1>
          <p className="text-stone-300 text-sm max-w-xl">
            Automatically compiled from your 7-day meal plan with intelligent ingredient combination. Check off items as you shop!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleCopyList}
            className="flex items-center space-x-2 px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm backdrop-blur-md border border-white/20 transition-all"
          >
            {copied ? <CheckCheck className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied to Clipboard!' : 'Copy List'}</span>
          </button>
          {checkedCount > 0 && (
            <button
              onClick={onClearChecked}
              className="flex items-center space-x-2 px-5 py-3 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-sm backdrop-blur-md border border-rose-400/30 transition-all"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Clear Checked ({checkedCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      {items.length > 0 && (
        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-sm font-semibold">
            <span className="text-stone-700">Shopping Progress</span>
            <span className="text-emerald-600">
              {checkedCount} of {items.length} items completed ({progressPercent}%)
            </span>
          </div>
          <div className="w-full bg-stone-100 h-3 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full transition-all duration-500 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Add Custom Item Form */}
      <div className="bg-white rounded-3xl p-6 border border-stone-200/80 shadow-xs">
        <h3 className="text-base font-bold font-serif text-stone-900 mb-4">Add Manual Item to Grocery List</h3>
        <form onSubmit={handleAddCustom} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            required
            placeholder="Item name e.g. Olive Oil"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
          />
          <input
            type="number"
            step="any"
            min={0}
            placeholder="Amount"
            value={customAmount}
            onChange={(e) => setCustomAmount(Number(e.target.value))}
            className="px-4 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
          />
          <input
            type="text"
            placeholder="Unit (bottle, pcs)"
            value={customUnit}
            onChange={(e) => setCustomUnit(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
          />
          <select
            value={customCategory}
            onChange={(e) => setCustomCategory(e.target.value as GroceryCategory)}
            className="px-4 py-2.5 rounded-xl border border-stone-300 text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          <button
            type="submit"
            className="flex items-center justify-center space-x-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-md shadow-emerald-600/20 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </button>
        </form>
      </div>

      {/* Categorized Grocery Sections */}
      {items.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-stone-200/80 shadow-xs p-8 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <ShoppingCart className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-bold font-serif text-stone-900">Your grocery list is empty</h3>
          <p className="text-sm text-stone-500 max-w-md mx-auto">
            Plan meals on the 7-day calendar or add custom items above to populate your smart grocery checklist.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {CATEGORIES.map((category) => {
            const catItems = items.filter((i) => i.category === category);
            if (catItems.length === 0) return null;

            return (
              <div key={category} className="bg-white rounded-3xl border border-stone-200/80 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                  <h3 className="font-serif font-bold text-stone-900 text-lg">{category}</h3>
                  <span className="text-xs font-semibold bg-stone-100 text-stone-700 px-2.5 py-1 rounded-full">
                    {catItems.filter((i) => i.checked).length} / {catItems.length} checked
                  </span>
                </div>

                <div className="space-y-2.5">
                  {catItems.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => onToggleItem(item.id)}
                      className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        item.checked
                          ? 'bg-stone-50 border-stone-200 opacity-60'
                          : 'bg-white border-stone-200/80 hover:border-emerald-300 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <div
                          className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
                            item.checked
                              ? 'bg-emerald-600 text-white'
                              : 'border-2 border-stone-300 bg-white'
                          }`}
                        >
                          {item.checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                        <span
                          className={`font-medium text-sm ${
                            item.checked ? 'line-through text-stone-400' : 'text-stone-800'
                          }`}
                        >
                          {item.name}
                        </span>
                      </div>

                      <div className="flex items-center space-x-3">
                        <span className="font-semibold text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                          {item.amount} {item.unit}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveItem(item.id);
                          }}
                          className="text-stone-300 hover:text-rose-600 transition-all p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
