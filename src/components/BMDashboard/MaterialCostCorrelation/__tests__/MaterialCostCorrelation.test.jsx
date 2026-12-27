import { render, screen, fireEvent } from '@testing-library/react';
import FilterPanel from '../FilterPanel';
import {
  formatCurrency,
  formatQuantity,
  formatTickValue,
  getXAxisInterval,
  resolveMaterialName,
} from '../MaterialCostCorrelationChart';
import { formatDate } from '../../../../actions/bmdashboard/materialCostCorrelationActions';

// One stable state object, so selectors return the same arrays on every render
const mockState = { bmProjects: [], bmInvTypes: { list: [] } };
const mockDispatch = () => {};
vi.mock('react-redux', () => ({
  useDispatch: () => mockDispatch,
  useSelector: selector => selector(mockState),
}));
vi.mock('../../../../actions/bmdashboard/projectActions', () => ({
  fetchBMProjects: () => ({ type: 'TEST_FETCH_PROJECTS' }),
}));
vi.mock('../../../../actions/bmdashboard/invTypeActions', () => ({
  fetchMaterialTypes: () => ({ type: 'TEST_FETCH_TYPES' }),
}));

describe('Material Usage vs Cost Correlation', () => {
  describe('"Last Month" preset', () => {
    afterEach(() => vi.useRealTimers());

    it('selects the previous calendar month, like Quantity of Materials Used', () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 11, 5, 15, 30));
      const onDateRangeChange = vi.fn();
      render(<FilterPanel onDateRangeChange={onDateRangeChange} />);

      fireEvent.click(screen.getByRole('button', { name: 'Last Month' }));

      const [start, end] = onDateRangeChange.mock.calls[0];
      expect(formatDate(start)).toBe('2026-11-01');
      expect(formatDate(end)).toBe('2026-11-30');
    });

    it('handles January by going back to December of the previous year', () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2027, 0, 10));
      const onDateRangeChange = vi.fn();
      render(<FilterPanel onDateRangeChange={onDateRangeChange} />);

      fireEvent.click(screen.getByRole('button', { name: 'Last Month' }));

      const [start, end] = onDateRangeChange.mock.calls[0];
      expect(formatDate(start)).toBe('2026-12-01');
      expect(formatDate(end)).toBe('2026-12-31');
    });
  });

  describe('formatDate', () => {
    it('uses the local calendar day, not the UTC day', () => {
      expect(formatDate(new Date(2026, 10, 1, 0, 0))).toBe('2026-11-01');
      expect(formatDate(new Date(2026, 10, 30, 23, 59))).toBe('2026-11-30');
    });

    it('passes strings through and rejects invalid values', () => {
      expect(formatDate('2026-11-01')).toBe('2026-11-01');
      expect(formatDate(new Date('not a date'))).toBeNull();
      expect(formatDate(null)).toBeNull();
    });
  });

  describe('resolveMaterialName', () => {
    const typesById = new Map([['type-1', 'SBN-test Cement']]);

    it('uses the material type name', () => {
      expect(
        resolveMaterialName({ materialTypeId: 'type-1', materialTypeName: 'x' }, typesById),
      ).toEqual({ name: 'SBN-test Cement', typeMissing: false });
      expect(
        resolveMaterialName({ materialTypeId: 'other', materialTypeName: 'Iron' }, typesById),
      ).toEqual({ name: 'Iron', typeMissing: false });
    });

    it('labels materials whose type was deleted with a short id so bars stay distinct', () => {
      const a = resolveMaterialName(
        { materialTypeId: '676c5dd9bcc6fcdf2023e581', materialTypeName: 'Unknown Material Type' },
        typesById,
      );
      const b = resolveMaterialName(
        { materialTypeId: '68c97907a01392004ecb99e1', materialTypeName: 'Unknown Material Type' },
        typesById,
      );
      expect(a).toEqual({ name: 'Deleted (…e581)', typeMissing: true });
      expect(b.name).toBe('Deleted (…99e1)');
      // Short enough to show in full on the narrowest layout (16 characters)
      expect(formatTickValue(a.name, 16)).toBe(a.name);
    });
  });

  describe('getXAxisInterval', () => {
    it('labels every bar when vertical labels fit, as in the narrow dashboard card', () => {
      expect(getXAxisInterval({ plotWidth: 212, dataLength: 15, angle: -90, fontSize: 10 })).toBe(
        0,
      );
    });

    it('skips labels only when the plot is too narrow for all of them', () => {
      expect(getXAxisInterval({ plotWidth: 140, dataLength: 15, angle: -90, fontSize: 10 })).toBe(
        1,
      );
      expect(getXAxisInterval({ plotWidth: 240, dataLength: 15, angle: -45, fontSize: 12 })).toBe(
        1,
      );
    });
  });

  describe('number and label formatting', () => {
    it('formats costs with thousands separators', () => {
      expect(formatCurrency(110162)).toBe('$110,162.00');
      expect(formatCurrency(12.5)).toBe('$12.50');
      expect(formatCurrency(undefined)).toBe('$0.00');
      expect(formatQuantity(1234.6)).toBe('1,235');
    });

    it('keeps names up to the limit and shortens longer ones with an ellipsis', () => {
      expect(formatTickValue('materialtest172', 16)).toBe('materialtest172');
      expect(formatTickValue('SBN-test Cement', 16)).toBe('SBN-test Cement');
      expect(formatTickValue('A very long material name', 10)).toBe('A very lo…');
      expect(formatTickValue('', 10)).toBe('');
    });
  });
});
