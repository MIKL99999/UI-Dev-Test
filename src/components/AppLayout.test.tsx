// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AppLayout } from './AppLayout.tsx';

afterEach(cleanup);

describe('AppLayout', () => {
  it('puts the navigator and the content into labelled regions', () => {
    render(<AppLayout navigator={<p>tree</p>} content={<p>grid</p>} />);

    const navigator = screen.getByRole('navigation', { name: 'Series' });
    expect(within(navigator).getByText('tree')).toBeTruthy();
    expect(within(screen.getByRole('main')).getByText('grid')).toBeTruthy();
  });

  it('has a splitter that is reachable from the keyboard', () => {
    render(<AppLayout navigator={null} content={null} />);

    const splitter = screen.getByRole('separator', {
      name: 'Resize the series pane',
    });
    expect(splitter.tabIndex).toBe(0);
  });

  it('shows the title and the actions in the header', () => {
    render(
      <AppLayout
        navigator={null}
        content={null}
        actions={<button type="button">Reset changes</button>}
      />
    );

    const header = screen.getByRole('banner');
    expect(
      within(header).getByRole('heading', { name: 'Series Observations' })
    ).toBeTruthy();
    expect(
      within(header).getByRole('button', { name: 'Reset changes' })
    ).toBeTruthy();
  });
});
