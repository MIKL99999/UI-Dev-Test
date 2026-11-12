import {
  hotkeysCoreFeature,
  syncDataLoaderFeature,
  type ItemInstance,
} from '@headless-tree/core';
import { useTree } from '@headless-tree/react';
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import clsx from 'clsx';
import { ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import {
  ROOT_PARENT_ID,
  type SeriesTree as SeriesTreeData,
} from '../domain/index.ts';

interface SeriesTreeProps {
  tree: SeriesTreeData;
  selectedId: number | null;
  onSelect: (seriesId: number) => void;
}

/** Row height in pixels; every row has one line of text. */
const ROW_HEIGHT = 28;
const INDENT_PER_LEVEL = 16;
/** headless-tree needs a single root; series ids start at 1. */
const ROOT_ITEM_ID = String(ROOT_PARENT_ID);

/**
 * Series hierarchy as a virtualized tree. Selection follows focus: clicking a
 * row or moving to it with the arrow keys, Home or End selects its series.
 * Tabbing into the tree selects nothing. The chevron, ArrowLeft/ArrowRight
 * and Enter expand or collapse a parent.
 */
export function SeriesTree({ tree, selectedId, onSelect }: SeriesTreeProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const focusedItem = selectedId === null ? null : String(selectedId);

  const headlessTree = useTree<number>({
    rootItemId: ROOT_ITEM_ID,
    dataLoader: {
      getItem: Number,
      getChildren: (itemId) =>
        (itemId === ROOT_ITEM_ID
          ? tree.rootIds
          : tree.getChildIds(Number(itemId))
        ).map(String),
    },
    getItemName: (item) =>
      tree.getSeries(item.getItemData())?.TX_DESCRIPTION ?? '',
    isItemFolder: (item) => tree.hasChildren(item.getItemData()),
    initialState: { expandedItems: tree.rootIds.map(String) },
    // The focused row is the selected series, so `App` owns this state.
    state: { focusedItem },
    setFocusedItem: (updater) => {
      const itemId =
        typeof updater === 'function' ? updater(focusedItem) : updater;
      if (itemId !== null) {
        onSelect(Number(itemId));
      }
    },
    scrollToItem: (item) => virtualizer.scrollToIndex(item.getItemMeta().index),
    hotkeys: {
      customToggleExpanded: {
        hotkey: 'Enter',
        preventDefault: true,
        handler: (_event, instance) =>
          toggleExpanded(instance.getFocusedItem()),
      },
    },
    features: [syncDataLoaderFeature, hotkeysCoreFeature],
  });

  const items = headlessTree.getItems();
  // -1 when nothing is selected, or the selected row is inside a collapsed node.
  const focusedIndex =
    focusedItem === null
      ? -1
      : headlessTree.getItemInstance(focusedItem).getItemMeta().index;

  // oxlint-disable-next-line react/incompatible-library -- the project does not use React Compiler.
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
    // Keep the focused row mounted when it is scrolled out of view, so the
    // tree does not lose keyboard focus.
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range);
      return focusedIndex < 0 || indexes.includes(focusedIndex)
        ? indexes
        : [...indexes, focusedIndex].sort((a, b) => a - b);
    },
  });

  return (
    <div ref={scrollRef} className="h-full overflow-auto">
      <div
        {...headlessTree.getContainerProps('Series')}
        className="relative outline-none"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map((row) => {
          const item = items[row.index];
          if (!item) {
            return null;
          }
          const { level } = item.getItemMeta();
          const isSelected = item.getId() === focusedItem;

          return (
            <div
              {...item.getProps()}
              key={item.getKey()}
              aria-selected={isSelected}
              title={item.getItemName()}
              // Selecting a parent must not expand it; the chevron does that.
              onClick={() => item.setFocused()}
              className={clsx(
                'absolute inset-x-0 top-0 flex cursor-pointer items-center gap-1 pr-2 outline-none select-none',
                'hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset',
                isSelected && 'bg-accent-soft hover:bg-accent-soft'
              )}
              style={{
                height: ROW_HEIGHT,
                transform: `translateY(${row.start}px)`,
                paddingLeft: 4 + level * INDENT_PER_LEVEL,
              }}
            >
              {item.isFolder() ? (
                <span
                  aria-hidden
                  className="flex size-5 shrink-0 items-center justify-center rounded text-muted hover:bg-border"
                  // Keep keyboard focus on the selected row.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={(event) => {
                    event.stopPropagation();
                    // Like ArrowLeft, collapsing around the selected row
                    // selects the parent, so the selection stays visible.
                    if (
                      item.isExpanded() &&
                      focusedItem !== null &&
                      headlessTree
                        .getItemInstance(focusedItem)
                        .isDescendentOf(item.getId())
                    ) {
                      item.setFocused();
                    }
                    toggleExpanded(item);
                  }}
                >
                  <ChevronRight
                    size={14}
                    className={clsx(
                      'transition-transform',
                      item.isExpanded() && 'rotate-90'
                    )}
                  />
                </span>
              ) : (
                <span className="size-5 shrink-0" />
              )}
              <span className="truncate">{item.getItemName()}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function toggleExpanded(item: ItemInstance<number>) {
  if (item.isExpanded()) {
    item.collapse();
  } else {
    item.expand();
  }
}
