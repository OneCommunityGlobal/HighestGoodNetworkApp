import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from 'redux-mock-store';
import { MemoryRouter, Route } from 'react-router-dom';
import FollowUpEmailTemplate from './FollowUpEmailTemplate';

const mockStore = configureStore([]);
const EVENT_ID = '507f1f77bcf86cd799439011';

describe('FollowUpEmailTemplate', () => {
  it('links Complete Survey to the selected event and participant email', () => {
    const store = mockStore({ theme: { darkMode: false } });

    render(
      <Provider store={store}>
        <MemoryRouter
          initialEntries={[
            `/communityportal/activities/FollowUpEmailTemplate/${EVENT_ID}/ada%40example.com`,
          ]}
        >
          <Route path="/communityportal/activities/FollowUpEmailTemplate/:eventId/:email">
            <FollowUpEmailTemplate />
          </Route>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByRole('link', { name: 'Complete Survey' })).toHaveAttribute(
      'href',
      `/communityportal/activities/Feedbackform/${EVENT_ID}/ada%40example.com`,
    );
    expect(screen.getByRole('heading', { name: 'Hi ada@example.com,' })).toBeInTheDocument();
  });
});
