// CSS breakpoint contracts only: jsdom does not perform browser layout.
import { readFileSync } from 'node:fs';
function readStyles(path) {
  const style = document.createElement('style');
  style.textContent = readFileSync(path, 'utf8');
  // CSSOM inspection is intentional: these are stylesheet contracts, not component queries.
  // eslint-disable-next-line testing-library/no-node-access
  document.head.append(style);
  return style.sheet;
}
const header = readStyles('src/components/Header/Header.module.css');
const owner = readStyles('src/components/OwnerMessage/OwnerMessage.module.css');
const widths = [
  320,
  375,
  390,
  425,
  430,
  440,
  767,
  768,
  769,
  820,
  1024,
  1133,
  1180,
  1280,
  1366,
  1440,
  1599,
  1600,
  1832,
  1920,
  2560,
];

function matches(query, width) {
  if (query.includes('print')) return false;
  return query.split(' and ').every(part => {
    const legacy = part.match(/\((max|min)-width:\s*(\d+)px\)/);
    if (legacy)
      return legacy[1] === 'max' ? width <= Number(legacy[2]) : width >= Number(legacy[2]);
    const range = part.match(/\(width\s*(<=|>=|>|<)\s*(\d+)px\)/);
    if (!range) throw new Error(`Unsupported media query: ${part}`);
    const value = Number(range[2]);
    return { '<=': width <= value, '>=': width >= value, '>': width > value, '<': width < value }[
      range[1]
    ];
  });
}

// Compare exact class selectors, preserving source order and !important precedence.
function rulesAt(sheet, selector, width) {
  const values = {};
  const important = {};
  function visit(rules) {
    Array.from(rules).forEach(rule => {
      if (rule.media) {
        if (matches(rule.media.mediaText, width)) visit(rule.cssRules);
        return;
      }
      if (
        !rule.selectorText
          ?.split(',')
          .map(item => item.trim())
          .includes(selector)
      )
        return;
      for (let i = 0; i < rule.style.length; i += 1) {
        const property = rule.style[i];
        const priority = rule.style.getPropertyPriority(property) === 'important';
        if (!important[property] || priority) {
          values[property] = rule.style.getPropertyValue(property);
          important[property] = priority;
        }
      }
    });
  }
  visit(sheet.cssRules);
  return values;
}

describe.each(widths)('header CSS at %ipx', width => {
  it('keeps banner images fluid and proportional while retaining thumbnail sizes', () => {
    const image = rulesAt(owner, '.ownerMessageImg', width);
    expect(image.width).toBe('auto');
    expect(image.height).toBe('auto');
    expect(image['max-height']).toBe('var(--announcement-image-max-height, 3rem)');
    expect(image['max-width']).toBe('min(100%, var(--announcement-image-max-width, 18rem))');
    const envelope = rulesAt(header, '.headerWrapper', width);
    expect(envelope['--announcement-image-max-height']).toBe('clamp(2.5rem, 3vw, 3rem)');
    expect(envelope['--announcement-image-max-width']).toBe('clamp(10rem, 18vw, 18rem)');
    if (width > 768) {
      const middle = rulesAt(header, '.centerSection', width);
      expect(middle['container-type']).toBe('inline-size');
      expect(middle['--announcement-image-max-width']).toBe('100%');
      expect(middle['--announcement-image-max-height']).toBe('clamp(2.5rem, 12cqi, 4rem)');
      expect(middle['flex-wrap']).toBe('nowrap');
      expect(rulesAt(header, '.headerLogo', width).margin).toBe('0');
    }
    expect(rulesAt(owner, '.messageContainer', width)['align-items']).toBe('center');
    expect(image['object-fit']).toBe('contain');
    expect(rulesAt(header, '.headerLogo', width).height).toBe('auto');
    expect(rulesAt(header, '.headerLogo', width)['max-height']).toBe(
      'var(--announcement-image-max-height)',
    );
    expect(rulesAt(header, '.headerLogo', width)['max-width']).toBe(
      'min(100%, var(--announcement-image-max-width))',
    );
    expect(rulesAt(owner, '.historyMessageImg', width).height).toBe(
      width <= 480 ? '28px' : width <= 768 ? '36px' : '50px',
    );
  });

  it('allows long text and controls to reflow without clipping the announcement', () => {
    const text = rulesAt(owner, '.message', width);
    expect(text['white-space']).toBe('normal');
    expect(text['overflow-wrap']).toBe('anywhere');
    expect(text.overflow).not.toBe('hidden');
    expect(rulesAt(owner, '.messageContainer', width).overflow).toBe('visible');
    expect(rulesAt(owner, '.iconWrapper', width)['flex-wrap']).toBe('wrap');
    expect(rulesAt(header, '.leftSection > div', width)['flex-wrap']).toBe('wrap');
  });

  it('centres content vertically and places editor controls beside it when space permits', () => {
    expect(rulesAt(header, '.headerRow', width)['align-items']).toBe('center');
    expect(rulesAt(header, '.centerSection', width)['align-items']).toBe('center');
    expect(rulesAt(header, '.rightSection', width)['align-items']).toBe('center');
    const content = rulesAt(owner, '.messageContainer', width);
    expect(content['align-items']).toBe('center');
    expect(content['justify-content']).toBe('center');
    if (width <= 768) {
      expect(content['flex-direction']).toBe('column');
    } else {
      expect(content['flex-direction']).toBe('row');
      expect(content['flex-wrap']).toBe('nowrap');
      expect(content.gap).toBe('4px 6px');
      expect(rulesAt(owner, '.message', width).flex).toBe('1 1 0');
      expect(rulesAt(owner, '.ownerMessageButton', width).padding).toBe('2px');
      expect(rulesAt(header, '.centerSection > img + div', width).width).toBe('auto');
    }
  });

  it('reserves announcement space and keeps navigation available across breakpoints', () => {
    const grid = rulesAt(header, '.headerRow', width);
    if (width <= 768) {
      expect(grid['grid-template-areas']).toMatch(/["']timer timer["']/);
      expect(grid['grid-template-areas']).toMatch(/["']message message["']/);
      expect(rulesAt(header, '.navbarToggler', width).display).toBe('flex');
    } else {
      expect(rulesAt(header, '.navCollapse', width).display).toBe('flex');
      expect(rulesAt(header, '.rightSection', width)['flex-wrap']).toBe('wrap');
      expect(grid.display).toBe('grid');
      expect(grid['grid-template-columns'].replace(/\s+/g, '')).toBe(
        'minmax(0,max-content)minmax(min(25%,18rem),1fr)minmax(0,var(--header-navigation-width,max-content))',
      );
      expect(grid['flex-wrap']).toBeUndefined();
      expect(grid.gap).toBe('0.5rem');
      expect(rulesAt(header, '.centerSection', width)['justify-content']).toBe('center');
      expect(rulesAt(header, '.rightSection', width).width).toBe('100%');
      expect(rulesAt(header, '.rightSection', width)['margin-left']).toBe('0');
      expect(rulesAt(header, '.rightSection', width)['min-width']).toBe('0');
      expect(rulesAt(header, '.navCollapse', width).order).toBe('1');
      expect(rulesAt(header, '.userInfoRow', width).order).toBe('2');
    }
  });

  it('constrains usernames inside the right section without clipping the dropdown caret', () => {
    if (width <= 768) return;
    expect(rulesAt(header, '.userInfoRow', width).flex).toBe('0 1 auto');
    expect(rulesAt(header, '.userInfoRow > :global(.dropdown)', width)['min-width']).toBe('0');
    expect(
      rulesAt(header, '.navbar .userInfoRow :global(.dropdown-toggle)', width)['max-width'],
    ).toBe('min(16rem, 100%)');
    const name = rulesAt(header, '.userInfoRow :global(.dropdown-toggle) > span', width);
    expect(name['min-width']).toBe('0');
    expect(name['text-overflow']).toBe('ellipsis');
    expect(name['white-space']).toBe('nowrap');
    expect(
      rulesAt(header, '.navbar .userInfoRow :global(.dropdown-header)', width)['overflow-wrap'],
    ).toBe('anywhere');
    expect(
      rulesAt(header, '.userInfoRow :global(.dropdown-toggle)::after', width)['flex-shrink'],
    ).toBe('0');
  });

  it('keeps the announcement footer buttons equal-sized and responsive', () => {
    const footer = rulesAt(owner, '.announcementFooter', width);
    const buttons = rulesAt(owner, '.announcementFooter > button', width);

    expect(footer.display).toBe('grid');
    expect(footer['grid-auto-rows']).toBe('1fr');
    expect(footer.gap).toBe('0.5rem');
    expect(footer['grid-template-columns']).toBe(
      width <= 575 ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))',
    );
    expect(buttons.width).toBe('100%');
    expect(buttons.height).toBe('100%');
    expect(buttons['align-items']).toBe('center');
    expect(buttons['justify-content']).toBe('center');
    expect(buttons['white-space']).toBe('normal');
  });
});
