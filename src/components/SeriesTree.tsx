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
export const ROW_HEIGHT = 28;
/** Left padding of a top-level row, in pixels. */
const ROW_PADDING_START = 4;
const INDENT_PER_LEVEL = 16;

/** headless-tree identifies items by strings; series ids are numbers. */
type ItemId = string;
const toItemId = (seriesId: number): ItemId => String(seriesId);
const toSeriesId = (itemId: ItemId): number => Number(itemId);

/** headless-tree needs a single root; series ids start at 1. */
const ROOT_ITEM_ID = toItemId(ROOT_PARENT_ID);

/**
 * Series hierarchy as a virtualized tree. Selection follows focus: clicking a
 * row or moving to it with the arrow keys, Home or End selects its series.
 * Tabbing into the tree selects nothing. The chevron, ArrowLeft/ArrowRight
 * and Enter expand or collapse a parent.
 */
export function SeriesTree({ tree, selectedId, onSelect }: SeriesTreeProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const selectedItemId = selectedId === null ? null : toItemId(selectedId);

  const treeInstance = useTree<number>({
    rootItemId: ROOT_ITEM_ID,
    dataLoader: {
      getItem: toSeriesId,
      getChildren: (itemId) =>
        (itemId === ROOT_ITEM_ID
          ? tree.rootIds
          : tree.getChildIds(toSeriesId(itemId))
        ).map(toItemId),
    },
    getItemName: (item) =>
      tree.getSeries(item.getItemData())?.TX_DESCRIPTION ?? '',
    isItemFolder: (item) => tree.hasChildren(item.getItemData()),
    initialState: { expandedItems: tree.rootIds.map(toItemId) },
    // The focused row is the selected series, so `App` owns this state.
    state: { focusedItem: selectedItemId },
    setFocusedItem: (updater) => {
      const itemId =
        typeof updater === 'function' ? updater(selectedItemId) : updater;
      if (itemId !== null) {
        onSelect(toSeriesId(itemId));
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

  const items = treeInstance.getItems();
  const selectedItem =
    selectedItemId === null
      ? null
      : treeInstance.getItemInstance(selectedItemId);
  // -1 when nothing is selected, or the selected row is inside a collapsed node.
  const selectedIndex = selectedItem?.getItemMeta().index ?? -1;

  /**
   * Expands or collapses a parent from its chevron. Like ArrowLeft, collapsing
   * around the selected row selects the parent, so the selection stays visible.
   */
  function handleChevronClick(item: ItemInstance<number>) {
    if (item.isExpanded() && selectedItem?.isDescendentOf(item.getId())) {
      item.setFocused();
    }
    toggleExpanded(item);
  }

  // oxlint-disable-next-line react/incompatible-library -- the project does not use React Compiler.
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
    // Keep the selected (focused) row mounted when it is scrolled out of
    // view, so the tree does not lose keyboard focus.
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range);
      return selectedIndex < 0 || indexes.includes(selectedIndex)
        ? indexes
        : [...indexes, selectedIndex].sort((a, b) => a - b);
    },
  });

  return (
    <div ref={scrollRef} className="h-full overflow-auto">
      <div
        {...treeInstance.getContainerProps('Series')}
        className="relative outline-none"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map((row) => {
          const item = items[row.index];
          if (!item) {
            return null;
          }
          const { level } = item.getItemMeta();
          const isSelected = item.getId() === selectedItemId;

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
                paddingLeft: ROW_PADDING_START + level * INDENT_PER_LEVEL,
              }}
            >
              {item.isFolder() ? (
                <span
                  aria-hidden
                  className="flex size-5 shrink-0 items-center justify-center rounded text-muted hover:bg-control-hover"
                  // Keep keyboard focus on the selected row.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={(event) => {
                    event.stopPropagation();
                    handleChevronClick(item);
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
