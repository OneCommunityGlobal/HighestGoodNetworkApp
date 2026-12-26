import { render, screen } from '@testing-library/react';
import axios from 'axios';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { createStore } from 'redux';
import { vi } from 'vitest';

// Local time, so every time zone gives the same dates
export const localDate = (year, month, day, hour = 0) => new Date(year, month - 1, day, hour);

// The server sends hours and minutes as text
export const timeEntry = ({ hours, minutes, ...rest }) => ({
  ...rest,
  hours: String(hours),
  minutes: String(minutes),
});

export function setUpReportTests() {
  let spies = [];

  beforeEach(() => {
    localStorage.clear();
    axios.post.mockReset();
    spies = [
      vi.spyOn(console, 'log').mockImplementation(() => {}),
      vi.spyOn(console, 'warn').mockImplementation(() => {}),
      vi.spyOn(localStorage, 'setItem'),
      // jsdom has no layout, and the graph only draws when it has a width
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width: 600 }),
    ];
  });

  afterEach(() => {
    spies.forEach(spy => spy.mockRestore());
  });
}

export function renderReport(Report, props) {
  const store = createStore(() => ({ theme: { darkMode: props.darkMode } }));
  const wrap = reportProps => (
    <Provider store={store}>
      <MemoryRouter>
        <Report {...reportProps} />
      </MemoryRouter>
    </Provider>
  );
  const view = render(wrap(props));

  return {
    ...view,
    // Keeps the first props and changes only the given ones
    changeProps: newProps => view.rerender(wrap({ ...props, ...newProps })),
  };
}

// React finishes its updates when the wait ends, so check the numbers after it
export const waitForReport = title => screen.findByText(title);

// Call it after the render, because React logs its own warning there
export const muteNextError = () => vi.spyOn(console, 'error').mockImplementationOnce(() => {});

// Lets finished promises update the page
export const settle = () => new Promise(resolve => setTimeout(resolve));

// Finds a line made of several elements by its full text
export const getLine = text => screen.getByText((_, element) => element.textContent === text);

// Lists the hover titles of the bars, such as "2024-01: 2", or null when there is no graph
export const getBars = range => {
  /* eslint-disable testing-library/no-node-access */
  const graph = document.getElementById(`svg-container-${range}`);
  return graph && [...graph.querySelectorAll('rect title')].map(title => title.textContent);
  /* eslint-enable testing-library/no-node-access */
};
