import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Router, Route, Switch } from 'react-router-dom';
import { createBrowserHistory } from 'history';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

const makeStore = ({ darkMode = false } = {}) => ({
  getState: () => ({
    theme: { darkMode },
    auth: { user: { userid: 'owner-id', role: 'Owner' } },
    role: { roles: [] },
  }),
  subscribe: () => () => {},
  // hasPermission() thunks resolve to true, so the builder is editable
  dispatch: () => true,
});

const BANNER = /Unsaved changes — click Save Form/;
const dirty = () => expect(screen.getByText(BANNER)).toBeInTheDocument();
const clean = () => expect(screen.queryByText(BANNER)).not.toBeInTheDocument();

const fireBeforeUnload = () => {
  const event = new Event('beforeunload', { cancelable: true });
  // A real BeforeUnloadEvent has a string returnValue, unlike a generic Event.
  Object.defineProperty(event, 'returnValue', { value: '', writable: true });
  window.dispatchEvent(event);
  return event;
};

const typeQuestionDraft = text =>
  fireEvent.change(screen.getByPlaceholderText('Enter Field Label'), {
    target: { value: text },
  });

async function renderBuilder(router, storeOptions) {
  render(<Provider store={makeStore(storeOptions)}>{router}</Provider>);
  await screen.findByText(`Editing questionnaire for: ${form.title}`);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save Form' })).toBeEnabled());
  clean();
}

beforeEach(() => {
  vi.clearAllMocks();
  axios.get.mockImplementation(async url => {
    if (url === ENDPOINTS.GET_ALL_JOB_FORMS) return { data: { forms: [form] } };
    if (url === ENDPOINTS.GET_JOB_FORM(form._id)) return { data: { form } };
    return { data: { templates: [] } };
  });
  for (const method of ['post', 'put', 'patch', 'delete'])
    axios[method].mockResolvedValue({ data: {} });
  vi.spyOn(window, 'alert').mockImplementation(() => {});
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => vi.restoreAllMocks());

// The builder on its own route, with real browser history entries on both sides of it.
async function openBuilderWithHistory() {
  window.history.replaceState({}, '', '/before');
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
  await renderBuilder(
    <Router history={history}>
      <Switch>
        <Route path="/jobformbuilder" component={JobFormBuilder} />
        <Route>
          <p>Another page</p>
        </Route>
      </Switch>
    </Router>,
  );
  return history;
}

const openBuilder = () =>
  renderBuilder(
    <MemoryRouter>
      <JobFormBuilder />
    </MemoryRouter>,
    { darkMode: true },
  );

describe('builder unsaved work protection', () => {
  it('requests a native leave warning for a draft, including the legacy browser signal', async () => {
    await openBuilder();
    typeQuestionDraft('Draft question');
    dirty();

    const event = fireBeforeUnload();
    expect(event.defaultPrevented).toBe(true);
    expect(Object.getOwnPropertyDescriptor(event, 'returnValue').value).toBe(
      'You have unsaved changes.',
    );
  });

  it('removes the native leave warning when the draft is cleared', async () => {
    await openBuilder();
    typeQuestionDraft('Draft question');
    dirty();
    typeQuestionDraft('');
    clean();

    const event = fireBeforeUnload();
    expect(event.defaultPrevented).toBe(false);
    expect(Object.getOwnPropertyDescriptor(event, 'returnValue').value).toBe('');
  });

  it('treats an added question as saved, since question actions save immediately', async () => {
    await openBuilder();
    typeQuestionDraft('New question');
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));

    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith(
        ENDPOINTS.ADD_QUESTION(form._id),
        expect.objectContaining({
          question: expect.objectContaining({ questionText: 'New question' }),
        }),
      ),
    );
    await waitFor(clean);
    expect(fireBeforeUnload().defaultPrevented).toBe(false);
  });

  it('tracks template name drafts and clears them when reverted', async () => {
    await openBuilder();
    fireEvent.change(screen.getByLabelText('Template name'), { target: { value: 'Draft' } });
    dirty();
    fireEvent.change(screen.getByLabelText('Template name'), { target: { value: '' } });
    clean();
  });

  it('tracks edit-modal drafts and clears them on cancel', async () => {
    await openBuilder();
    fireEvent.click(screen.getAllByTitle('Edit this question')[0]);
    clean();
    fireEvent.change(screen.getByLabelText('Question Label:'), { target: { value: 'Edited' } });
    dirty();
    expect(fireBeforeUnload().defaultPrevented).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    clean();
  });

  it('keeps an unsubmitted question draft dirty after saving the form', async () => {
    await openBuilder();
    typeQuestionDraft('Draft');
    fireEvent.click(screen.getByRole('button', { name: 'Save Form' }));
    await waitFor(() => expect(axios.put).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save Form' })).toBeEnabled());
    dirty();
  });
});

// Local drafts only: question actions (add/delete/reorder/edit) save immediately.
const drafts = {
  'question draft': () => typeQuestionDraft('Draft'),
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
  beforeEach(() => window.confirm.mockReturnValue(false));

  it.each(
    Object.entries(drafts).flatMap(([name, draft]) =>
      ['goBack', 'goForward'].map(direction => [name, direction, draft]),
    ),
  )(
    'warns about %s on %s and stays on the builder when canceled',
    async (name, direction, draft) => {
      const history = await openBuilderWithHistory();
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
    const history = await openBuilderWithHistory();
    typeQuestionDraft('New question');
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    await waitFor(() => expect(axios.post).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save Form' })).toBeEnabled());
    act(() => history.goBack());
    expect(await screen.findByText('Another page')).toBeInTheDocument();
    expect(window.confirm).not.toHaveBeenCalled();
  });

  it('allows leaving with unsaved changes when the user confirms', async () => {
    const history = await openBuilderWithHistory();
    typeQuestionDraft('Draft');
    window.confirm.mockReturnValue(true);
    act(() => history.goForward());
    expect(await screen.findByText('Another page')).toBeInTheDocument();
    expect(window.confirm).toHaveBeenCalledOnce();
  });
});
