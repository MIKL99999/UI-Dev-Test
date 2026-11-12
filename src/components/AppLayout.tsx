import type { ReactNode } from 'react';
import {
  Group,
  Panel,
  Separator,
  useDefaultLayout,
} from 'react-resizable-panels';

interface AppLayoutProps {
  /** Series navigator, shown in the left pane. */
  navigator: ReactNode;
  /** Observations of the selected series, shown in the right pane. */
  content: ReactNode;
  /** Controls shown at the right end of the header. */
  actions?: ReactNode;
}

/**
 * Application shell for desktop screens: a header above two panes that scroll
 * independently. The splitter is resizable by pointer and keyboard, and its
 * position is remembered between page loads.
 */
export function AppLayout({ navigator, content, actions }: AppLayoutProps) {
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: 'app-layout',
    storage: localStorage,
    onlySaveAfterUserInteractions: true,
  });

  return (
    <div className="flex h-full min-w-3xl flex-col bg-surface text-sm text-text">
      <header className="flex h-12 shrink-0 items-center justify-between bg-header px-4 text-on-header">
        <h1 className="text-base font-semibold">Series Observations</h1>
        {actions}
      </header>
      <Group
        orientation="horizontal"
        defaultLayout={defaultLayout}
        onLayoutChanged={onLayoutChanged}
        className="min-h-0 flex-1"
      >
        <Panel id="navigator" defaultSize={360} minSize={220}>
          <nav aria-label="Series" className="h-full overflow-hidden">
            {navigator}
          </nav>
        </Panel>
        <Separator
          aria-label="Resize the series pane"
          className="w-1 bg-border outline-none focus-visible:bg-accent data-[separator=active]:bg-accent data-[separator=hover]:bg-accent"
        />
        <Panel id="content" minSize={320}>
          <main className="h-full overflow-auto">{content}</main>
        </Panel>
      </Group>
    </div>
  );
}
