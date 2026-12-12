import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { Router, Route, Switch } from 'react-router-dom';
import { createBrowserHistory } from 'history';
import axios from 'axios';
import JobFormBuilder from '../JobFormbuilder';
import { ENDPOINTS } from '../../../utils/URL';

vi.mock('axios', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('../FormPreviewModal', () => ({ default: () => null }));

const form = {
  _id: 'form-1',
  title: 'Developer',
  questions: [
    { questionText: 'First question', questionType: 'textbox', visible: true },
    { questionText: 'Second question', questionType: 'textbox', visible: true },
  ],
};

const store = {
  getState: () => ({
    theme: { darkMode: false },
    auth: { user: { userid: 'owner-id', role: 'Owner' } },
    role: { roles: [] },
  }),
  subscribe: () => () => {},
  // hasPermission() thunks resolve to true, so the builder is editable
  dispatch: () => true,
};

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState({}, '', '/before');
  axios.get.mockImplementation(async url => {
    if (url === ENDPOINTS.GET_ALL_JOB_FORMS) return { data: { forms: [form] } };
    if (url === ENDPOINTS.GET_JOB_FORM(form._id)) return { data: { form } };
    return { data: { templates: [] } };
  });
  for (const method of ['post', 'put', 'patch', 'delete'])
    axios[method].mockResolvedValue({ data: {} });
  vi.spyOn(window, 'alert').mockImplementation(() => {});
  vi.spyOn(window, 'confirm').mockReturnValue(false);
});
afterEach(() => vi.restoreAllMocks());

async function openBuilder() {
  const history = createBrowserHistory();
  history.push('/jobformbuilder');
  history.push('/after');
  await new Promise(resolve => {
    const stop = history.listen(() => {
      stop();
      resolve();
    });
    history.goBack();
  });
  render(
    <Provider store={store}>
      <Router history={history}>
        <Switch>
          <Route path="/jobformbuilder" component={JobFormBuilder} />
          <Route>
            <p>Another page</p>
          </Route>
        </Switch>
      </Router>
    </Provider>,
  );
  await screen.findByText(`Editing questionnaire for: ${form.title}`);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save Form' })).toBeEnabled());
  return history;
}

// Local drafts only: question actions (add/delete/reorder/edit) save immediately.
const drafts = {
  'question draft': () =>
    fireEvent.change(screen.getByPlaceholderText('Enter Field Label'), {
      target: { value: 'Draft' },
    }),
  'template name': () =>
    fireEvent.change(screen.getByLabelText('Template name'), {
      target: { value: 'Draft template' },
    }),
  'edit-modal draft': () => {
    fireEvent.click(screen.getAllByTitle('Edit this question')[0]);
    fireEvent.change(screen.getByLabelText('Question Label:'), {
      target: { value: 'Edited label' },
    });
  },
};

describe('browser history navigation', () => {
  it.each(
    Object.entries(drafts).flatMap(([name, draft]) =>
      ['goBack', 'goForward'].map(direction => [name, direction, draft]),
    ),
  )(
    'warns about %s on %s and stays on the builder when canceled',
    async (name, direction, draft) => {
      const history = await openBuilder();
      draft();
      act(() => history[direction]());
      await waitFor(() =>
        expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('unsaved changes')),
      );
      await waitFor(() => expect(window.location.pathname).toBe('/jobformbuilder'));
      expect(screen.getByText('Job Question Set Builder')).toBeInTheDocument();
    },
  );

  it('leaves without a warning after an added question is saved', async () => {
    const history = await openBuilder();
    fireEvent.change(screen.getByPlaceholderText('Enter Field Label'), {
      target: { value: 'New question' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    await waitFor(() => expect(axios.post).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save Form' })).toBeEnabled());
    act(() => history.goBack());
    expect(await screen.findByText('Another page')).toBeInTheDocument();
    expect(window.confirm).not.toHaveBeenCalled();
  });

  it('allows leaving with unsaved changes when the user confirms', async () => {
    const history = await openBuilder();
    drafts['question draft']();
    window.confirm.mockReturnValue(true);
    act(() => history.goForward());
    expect(await screen.findByText('Another page')).toBeInTheDocument();
    expect(window.confirm).toHaveBeenCalledOnce();
  });
});
