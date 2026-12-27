import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_BUILD_ARCHIVE_NAME,
  collectAllBuildSnapshot,
  getSafeLocalStorage,
  getSafeStorageOrNoop,
  getSavedBuildArchiveName,
  loadSavedState,
  safeGetStorageItem,
  safeRemoveStorageItem,
  safeSetStorageItem,
  saveState,
  setSavedBuildArchiveName,
} from './buildPersistence';

test('safe storage helpers tolerate throwing window.localStorage getter', () => {
  const originalWindow = (globalThis as Record<string, unknown>).window;
  const mockWindow = {};
  Object.defineProperty(mockWindow, 'localStorage', {
    get() {
      throw new Error("Failed to read the 'localStorage' property from 'Window': Access is denied for this document.");
    },
    configurable: true,
  });
  (globalThis as Record<string, unknown>).window = mockWindow;

  try {
    assert.equal(getSafeLocalStorage(), null);
    assert.equal(safeGetStorageItem('apex_active_main_tab'), null);
    assert.doesNotThrow(() => safeSetStorageItem('apex_active_main_tab', 'recipes'));
    assert.doesNotThrow(() => safeRemoveStorageItem('jbeg_gov_authorized'));
    assert.equal(loadSavedState('chefscale_recipes', 'fallback'), 'fallback');
    assert.doesNotThrow(() => saveState('chefscale_recipes', [1, 2, 3]));
    assert.equal(getSavedBuildArchiveName(), DEFAULT_BUILD_ARCHIVE_NAME);
    assert.equal(setSavedBuildArchiveName('Custom Build'), 'Custom Build');
    assert.deepEqual(collectAllBuildSnapshot(), {});
    const noop = getSafeStorageOrNoop();
    assert.equal(noop.getItem('k'), null);
    assert.doesNotThrow(() => noop.setItem('k', 'v'));
    assert.doesNotThrow(() => noop.removeItem('k'));
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
  }
});
