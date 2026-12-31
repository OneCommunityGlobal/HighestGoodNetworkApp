/* Geometry fixtures intentionally access DOM nodes: jsdom has no layout engine. */
/* eslint-disable testing-library/no-node-access */
import React from 'react';
import { act, render } from '@testing-library/react';
import { vi } from 'vitest';
import useCompactHeaderNavigation from '../useCompactHeaderNavigation';
import styles from '../Header.module.css';

const property = '--header-navigation-width';

function rect(left, right) {
  return { left, right, width: right - left };
}

describe('compact header navigation', () => {
  let row;
  let navigation;
  let items;
  let menu;
  let user;
  let resize;
  let mutate;
  let frame;
  let disconnectResize;
  let disconnectMutation;

  beforeEach(() => {
    row = document.createElement('div');
    row.className = styles.headerRow;
    navigation = document.createElement('div');
    navigation.style.display = 'flex';
    row.append(navigation);
    menu = document.createElement('ul');
    menu.setAttribute('data-header-navigation', '');
    menu.className = styles.menuContainer;
    items = [document.createElement('div'), document.createElement('div')];
    menu.append(...items);
    user = document.createElement('div');
    user.className = styles.userInfoRow;
    navigation.append(menu, user);
    document.body.append(row);
    // A 600px navigation track has only 400px of occupied, right-aligned rows.
    items[0].getBoundingClientRect = vi.fn(() => rect(600, 800));
    items[1].getBoundingClientRect = vi.fn(() => rect(800, 1000));
    user.getBoundingClientRect = vi.fn(() => rect(700, 1000));
    disconnectResize = vi.fn();
    disconnectMutation = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback) {
          resize = callback;
        }
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = disconnectResize;
      },
    );
    vi.stubGlobal(
      'MutationObserver',
      class {
        constructor(callback) {
          mutate = callback;
        }
        observe = vi.fn();
        disconnect = disconnectMutation;
      },
    );
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn(callback => {
        frame = callback;
        return 1;
      }),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
  });

  afterEach(() => {
    row.remove();
    vi.unstubAllGlobals();
  });

  function mount() {
    function Harness() {
      const ref = useCompactHeaderNavigation();
      ref.current = navigation;
      return null;
    }
    return render(<Harness />);
  }

  it('returns unused wrapped-row width to the announcement and remains stable', () => {
    mount();
    expect(row.style.getPropertyValue(property)).toBe('400px');
    act(() => {
      resize();
      frame();
    });
    expect(row.style.getPropertyValue(property)).toBe('400px');
  });

  it.each(['custom-portal-navigation', 'kiMenuContainer', ''])(
    'measures direct navigation items independently of class "%s"',
    className => {
      menu.className = className;
      const dropdown = document.createElement('div');
      dropdown.getBoundingClientRect = vi.fn(() => rect(0, 1500));
      items[0].append(dropdown);
      mount();
      expect(row.style.getPropertyValue(property)).toBe('400px');
      expect(dropdown.getBoundingClientRect).not.toHaveBeenCalled();
    },
  );

  it('includes user controls when they extend beyond the navigation items', () => {
    menu.className = 'kiMenuContainer';
    user.getBoundingClientRect.mockReturnValue(rect(500, 1000));
    mount();
    expect(row.style.getPropertyValue(property)).toBe('500px');
  });

  it('remeasures intrinsic widths so navigation can return to one row', () => {
    mount();
    items[0].getBoundingClientRect.mockImplementation(() => {
      expect(row.style.getPropertyValue(property)).toBe('');
      return rect(300, 500);
    });
    items[1].getBoundingClientRect.mockReturnValue(rect(500, 700));
    act(() => {
      resize();
      frame();
    });
    expect(row.style.getPropertyValue(property)).toBe('700px');
  });

  it('handles narrower menu rows, hidden items and changed role/user content', () => {
    mount();
    items[0].getBoundingClientRect.mockReturnValue(rect(800, 1000));
    items[1].getBoundingClientRect.mockReturnValue(rect(0, 0));
    user.getBoundingClientRect.mockReturnValue(rect(750, 1000));
    act(() => {
      mutate();
      frame();
    });
    expect(row.style.getPropertyValue(property)).toBe('250px');
  });

  it('leaves mobile layout untouched and resumes desktop measurement on resize', () => {
    navigation.style.display = 'contents';
    mount();
    expect(row.style.getPropertyValue(property)).toBe('');
    navigation.style.display = 'flex';
    act(() => {
      resize();
      frame();
    });
    expect(row.style.getPropertyValue(property)).toBe('400px');
    navigation.style.display = 'contents';
    act(() => {
      resize();
      frame();
    });
    expect(row.style.getPropertyValue(property)).toBe('');
  });

  it('cleans up observers, pending work and the width override', () => {
    const { unmount } = mount();
    act(() => resize());
    unmount();
    expect(disconnectResize).toHaveBeenCalled();
    expect(disconnectMutation).toHaveBeenCalled();
    expect(cancelAnimationFrame).toHaveBeenCalledWith(1);
    expect(row.style.getPropertyValue(property)).toBe('');
  });
});
