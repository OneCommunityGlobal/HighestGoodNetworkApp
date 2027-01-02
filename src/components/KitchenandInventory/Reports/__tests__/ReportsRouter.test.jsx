import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter, Route } from 'react-router-dom';
import ReportsRouter from '../ReportsRouter';

const BASE = '/kitchenandinventory/reports';

const renderAt = url => {
  let location;
  render(
    <Provider store={createStore(() => ({ theme: { darkMode: false } }))}>
      <MemoryRouter initialEntries={[url]}>
        <Route path={BASE} component={ReportsRouter} />
        <Route
          path="*"
          render={props => {
            location = props.location;
            return null;
          }}
        />
      </MemoryRouter>
    </Provider>,
  );
  return { pathname: () => location.pathname };
};

const tab = name => screen.getByRole('link', { name });

describe('ReportsRouter', () => {
  it.each([BASE, `${BASE}/`, `${BASE}/unknown`])('sends %s to the Overview tab', url => {
    const view = renderAt(url);
    expect(view.pathname()).toBe(`${BASE}/overview`);
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(tab('Overview')).toHaveAttribute('aria-current', 'page');
  });

  it.each([
    ['Sustainability Dashboard', 'sustainability', 'Sustainability Dashboard'],
    ['Preservation Efficiency', 'preservation-efficiency', 'Preservation Impact'],
    ['Forecast Accuracy', 'forecast-accuracy', 'Forecast Accuracy Tracker'],
  ])('switches to %s when its tab is clicked', (name, slug, heading) => {
    const view = renderAt(`${BASE}/overview`);
    fireEvent.click(tab(name));
    expect(view.pathname()).toBe(`${BASE}/${slug}`);
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    expect(tab(name)).toHaveAttribute('aria-current', 'page');
  });

  it('hides period and export controls on reports that are not built yet', () => {
    renderAt(`${BASE}/overview`);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /export/i })).not.toBeInTheDocument();
  });
});
