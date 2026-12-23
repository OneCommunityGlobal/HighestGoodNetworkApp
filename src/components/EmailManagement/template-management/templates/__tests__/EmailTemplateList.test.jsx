import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import thunk from 'redux-thunk';
import axios from 'axios';
import { toast } from 'react-toastify';
import { vi } from 'vitest';
import emailTemplateReducer from '../../../../../reducers/emailTemplateReducer';
import { ENDPOINTS } from '../../../../../utils/URL';
import EmailTemplateList from '../EmailTemplateList';

vi.mock('axios', () => ({ default: { get: vi.fn(), delete: vi.fn() } }));
vi.mock('react-toastify', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const LIST_URL = ENDPOINTS.EMAIL_TEMPLATES;
const person = (firstName, lastName) => ({ firstName, lastName });

const welcome = {
  _id: 't1',
  name: 'Welcome',
  created_by: person('Ann', 'Lee'),
  updated_by: person('Bob', 'Ray'),
  created_at: '2026-03-01T10:00:00Z',
  updated_at: '2026-03-05T10:00:00Z',
};
const reminder = {
  _id: 't2',
  name: 'reminder',
  created_by: person('Cara', 'Diaz'),
  created_at: '2026-01-01T10:00:00Z',
  updated_at: '2026-06-01T10:00:00Z',
};
const blank = { _id: 't3', created_at: '2026-02-01T10:00:00Z' };
const invalid = [
  null,
  { name: 'No id' },
  { _id: 42, name: 'Number id' },
  { _id: '', name: 'Empty' },
];

const ok = data => Promise.resolve({ data: { success: true, ...data } });
const httpError = message =>
  Object.assign(new Error('Request failed with status code 500'), {
    response: { data: { message } },
  });

// The list endpoint and the details endpoint, the way the backend answers them.
const serve = ({ list = [welcome, reminder, blank], details = {} } = {}) => {
  axios.get.mockImplementation(url =>
    url.startsWith(`${LIST_URL}?`) ? ok({ templates: list }) : ok({ template: details }),
  );
};

const listCalls = () => axios.get.mock.calls.map(([url]) => url).filter(url => url.includes('?'));
const rowNames = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map(row => within(row).getAllByRole('cell')[0].textContent);

// The component does not catch a failed load (see the PR note), so the test store
// catches rejected thunks here to keep them from failing the whole test run.
let rejected;
const catchRejections = () => next => action => {
  const result = next(action);
  if (result && typeof result.catch === 'function') result.catch(err => rejected.push(err));
  return result;
};

const setup = (props = {}) => {
  const store = createStore(
    combineReducers({ emailTemplates: emailTemplateReducer }),
    applyMiddleware(catchRejections, thunk),
  );
  const handlers = { onCreateTemplate: vi.fn(), onEditTemplate: vi.fn(), ...props };
  const view = render(
    <Provider store={store}>
      <EmailTemplateList {...handlers} />
    </Provider>,
  );
  return { ...view, ...handlers, store };
};

const loaded = async () => {
  const result = setup();
  await screen.findByText('Showing 3 templates');
  return result;
};

const openInfo = name => fireEvent.click(screen.getByLabelText(`Show details for ${name}`));

describe('EmailTemplateList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rejected = [];
    serve();
  });

  describe('loading the list', () => {
    it('asks for the templates once on mount', async () => {
      await loaded();

      expect(listCalls()).toEqual([`${LIST_URL}?sortBy=created_at&includeEmailContent=false`]);
    });

    // The component asks for page 1, 10 per page, newest first, but fetchEmailTemplates
    // only sends search and sortBy, so the backend never gets page, limit or sort order.
    it('does not send the page, page size or sort order it asks for', async () => {
      await loaded();

      const [url] = listCalls();
      expect(url).not.toMatch(/page=|limit=|sortOrder=/);
    });

    it('shows valid templates newest first and skips ones without a text id', async () => {
      serve({ list: [...invalid, reminder, welcome, blank] });
      setup();

      await screen.findByText('Showing 3 templates');
      expect(rowNames()).toEqual(['Welcome', 'Unnamed Template', 'reminder']);
    });

    it('fills in missing names, people and dates', async () => {
      serve({
        list: [
          { ...blank, created_at: 'not a date' },
          { _id: 't4', name: 7, created_by: person('Solo', ''), updated_by: person('', 'Ray') },
        ],
      });
      setup();

      await screen.findByText('Showing 2 templates');
      const [first, second] = screen.getAllByRole('row').slice(1);
      expect(within(first).getByText('Invalid Date')).toBeInTheDocument();
      expect(within(second).getAllByText('Unknown')).toHaveLength(4);
      expect(within(second).getByText('Unnamed Template')).toBeInTheDocument();
    });

    it('shows full names and dates when they are there', async () => {
      await loaded();

      const row = screen.getAllByRole('row')[1];
      expect(within(row).getByText('Ann Lee')).toBeInTheDocument();
      expect(within(row).getByText('Bob Ray')).toBeInTheDocument();
      expect(within(row).getAllByText(/2026/)).toHaveLength(2);
    });

    it('shows a spinner and disables the controls while loading', async () => {
      axios.get.mockReturnValue(new Promise(() => {}));
      setup();

      expect(await screen.findByText('Loading templates...')).toBeInTheDocument();
      expect(screen.getByLabelText('Search templates')).toBeDisabled();
      expect(screen.getByLabelText('Sort templates')).toBeDisabled();
      expect(screen.getByRole('button', { name: /Create Template/ })).toBeDisabled();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument();
    });

    it('offers to create the first template when there are none', async () => {
      serve({ list: [] });
      const { onCreateTemplate } = setup();

      expect(await screen.findByText('No email templates found')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Create your first template/ }));
      expect(onCreateTemplate).toHaveBeenCalledTimes(1);
    });

    it('treats a missing templates list from the backend as empty', async () => {
      axios.get.mockImplementation(() => ok({ templates: undefined }));
      setup();

      expect(await screen.findByText('Showing 0 templates')).toBeInTheDocument();
    });
  });

  describe('sorting', () => {
    it.each([
      ['name-asc', ['Unnamed Template', 'reminder', 'Welcome']],
      ['name-desc', ['Welcome', 'reminder', 'Unnamed Template']],
      ['created_at-asc', ['reminder', 'Unnamed Template', 'Welcome']],
      ['updated_at-desc', ['reminder', 'Welcome', 'Unnamed Template']],
      ['updated_at-asc', ['Unnamed Template', 'Welcome', 'reminder']],
    ])('sorts by %s in the browser', async (option, expected) => {
      await loaded();

      fireEvent.change(screen.getByLabelText('Sort templates'), { target: { value: option } });

      await waitFor(() => expect(rowNames()).toEqual(expected));
      expect(screen.getByLabelText('Sort templates')).toHaveValue(option);
    });

    it('asks the backend again with the new sort field', async () => {
      await loaded();

      fireEvent.change(screen.getByLabelText('Sort templates'), { target: { value: 'name-asc' } });

      await waitFor(() => expect(listCalls()).toHaveLength(2));
      expect(listCalls()[1]).toBe(`${LIST_URL}?sortBy=name&includeEmailContent=false`);
    });

    it('keeps the order of templates that tie', async () => {
      serve({
        list: [
          { ...reminder, name: 'Same' },
          { ...welcome, name: 'same' },
        ],
      });
      setup();
      await screen.findByText('Showing 2 templates');

      fireEvent.change(screen.getByLabelText('Sort templates'), { target: { value: 'name-asc' } });

      await waitFor(() => expect(screen.getByLabelText('Sort templates')).toHaveValue('name-asc'));
      expect(rowNames()).toEqual(['Same', 'same']);
    });

    it.each(['name-asc', 'created_at-asc', 'updated_at-desc'])(
      'puts templates missing that field together for %s',
      async option => {
        serve({ list: [{ _id: 'a' }, welcome, { _id: 'b' }] });
        setup();
        await screen.findByText('Showing 3 templates');

        fireEvent.change(screen.getByLabelText('Sort templates'), { target: { value: option } });

        await waitFor(() => expect(screen.getByLabelText('Sort templates')).toHaveValue(option));
        expect(rowNames()).toEqual(
          option === 'updated_at-desc'
            ? ['Welcome', 'Unnamed Template', 'Unnamed Template']
            : ['Unnamed Template', 'Unnamed Template', 'Welcome'],
        );
      },
    );

    it('ignores a sort value it does not know', async () => {
      await loaded();
      const select = screen.getByLabelText('Sort templates');

      fireEvent.change(select, { target: { value: 'size-sideways' } });

      expect(select).toHaveValue('created_at-desc');
      expect(listCalls()).toHaveLength(1);
    });
  });

  describe('searching', () => {
    it('saves the search and asks the backend after the user stops typing', async () => {
      const { store } = await loaded();

      fireEvent.change(screen.getByLabelText('Search templates'), { target: { value: 'wel' } });

      expect(store.getState().emailTemplates.searchTerm).toBe('wel');
      await new Promise(resolve => setTimeout(resolve, 300));
      expect(listCalls()).toHaveLength(1);
      await waitFor(() => expect(listCalls()).toHaveLength(2), { timeout: 2000 });
      expect(listCalls()[1]).toBe(
        `${LIST_URL}?search=wel&sortBy=created_at&includeEmailContent=false`,
      );
    });

    it('shows the search in the count and an empty message when nothing matches', async () => {
      await loaded();
      serve({ list: [] });

      fireEvent.change(screen.getByLabelText('Search templates'), { target: { value: 'zzz' } });

      expect(
        await screen.findByText('Showing 0 templates for "zzz"', {}, { timeout: 2000 }),
      ).toBeInTheDocument();
      expect(screen.getByText('No templates found')).toBeInTheDocument();
      expect(screen.getByText('Try adjusting your search terms or filters.')).toBeInTheDocument();
      expect(screen.queryByText(/Create your first template/)).not.toBeInTheDocument();
    });
  });

  describe('create and edit buttons', () => {
    it('calls onCreateTemplate from the top button', async () => {
      const { onCreateTemplate } = await loaded();

      fireEvent.click(screen.getByRole('button', { name: /Create Template/ }));

      expect(onCreateTemplate).toHaveBeenCalledTimes(1);
    });

    it('calls onEditTemplate with the row template', async () => {
      const { onEditTemplate } = await loaded();

      fireEvent.click(screen.getByLabelText('Edit template Welcome'));

      expect(onEditTemplate).toHaveBeenCalledWith(welcome);
    });

    it('uses a plain label for a template with no name', async () => {
      await loaded();

      expect(screen.getByLabelText('Edit template template')).toBeInTheDocument();
      expect(screen.getByLabelText('Delete template template')).toBeInTheDocument();
    });
  });

  describe('details modal', () => {
    const full = {
      ...welcome,
      subject: 'Hello {{name}}',
      html_content: '<p>Hi there</p>',
      variables: [
        { name: 'name', type: 'text' },
        { name: 'photo', type: 'image' },
        { type: 'odd' },
        {},
      ],
    };

    it('loads the full template and shows its details', async () => {
      serve({ details: full });
      await loaded();

      openInfo('Welcome');

      expect(screen.getByText('Loading template details...')).toBeInTheDocument();
      expect(await screen.findByText('Hi there')).toBeInTheDocument();
      expect(axios.get).toHaveBeenLastCalledWith(`${LIST_URL}/t1`);
      expect(screen.getByText('Template Details: Welcome')).toBeInTheDocument();
      expect(screen.getByText('Hello {{name}}')).toBeInTheDocument();
      const badges = screen.getAllByTitle(/^Type: /).map(badge => badge.textContent);
      expect(badges).toEqual(['📄 name', '🖼️ photo', '📄 Unnamed', '📄 Unnamed']);
    });

    it('shows who made it and fills in what is missing', async () => {
      serve({
        details: { _id: 't1', created_by: person('Ann', ''), updated_by: person('Bob', '') },
      });
      await loaded();

      openInfo('Welcome');

      await screen.findByText('No subject');
      const body = screen.getByRole('dialog');
      expect(body).toHaveTextContent('Template Name: Unnamed Template');
      expect(body).toHaveTextContent('Created By: Ann');
      expect(body).toHaveTextContent('Updated By: Not specified');
      expect(body).toHaveTextContent('Created At: Unknown');
      expect(body).not.toHaveTextContent('Variables:');
      expect(body).not.toHaveTextContent('Content Preview:');
    });

    it.each([
      ['no one is set', {}, 'Unknown'],
      ['the creator has no name', { created_by: {} }, 'Unknown'],
    ])('shows Created By as Unknown when %s', async (_label, fields, expected) => {
      serve({ details: { _id: 't1', ...fields } });
      await loaded();

      openInfo('Welcome');

      await screen.findByText('No subject');
      expect(screen.getByRole('dialog')).toHaveTextContent(`Created By: ${expected}`);
    });

    it('shows the updater full name', async () => {
      serve({ details: full });
      await loaded();

      openInfo('Welcome');

      expect(await screen.findByText('Hi there')).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toHaveTextContent('Updated By: Bob Ray');
    });

    it('edits the loaded template from the modal', async () => {
      serve({ details: full });
      const { onEditTemplate } = await loaded();
      openInfo('Welcome');
      await screen.findByText('Hi there');

      fireEvent.click(screen.getByRole('button', { name: 'Edit Template' }));

      expect(onEditTemplate).toHaveBeenCalledWith(full);
      await waitFor(() => expect(screen.queryByText('Hi there')).not.toBeInTheDocument());
    });

    it.each([
      ['the Close button', () => screen.getByText('Close', { selector: 'button' })],
      ['the header X', () => screen.getByLabelText('Close')],
    ])('closes with %s', async (_label, getButton) => {
      serve({ details: full });
      await loaded();
      openInfo('Welcome');
      await screen.findByText('Hi there');

      fireEvent.click(getButton());

      await waitFor(() => expect(screen.queryByText('Hi there')).not.toBeInTheDocument());
    });

    it('closes with the Escape key', async () => {
      serve({ details: full });
      await loaded();
      openInfo('Welcome');
      await screen.findByText('Hi there');

      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', keyCode: 27, which: 27 });
      fireEvent.keyUp(screen.getByRole('dialog'), { key: 'Escape', keyCode: 27, which: 27 });

      await waitFor(() => expect(screen.queryByText('Hi there')).not.toBeInTheDocument());
    });

    it.each([
      [
        'the backend says it failed',
        () => ok({ success: false, message: 'Not allowed' }),
        'Not allowed',
      ],
      ['the answer has no template', () => ok({}), 'Invalid response format'],
      ['the request fails with a message', () => Promise.reject(httpError('Gone')), 'Gone'],
      ['the request fails', () => Promise.reject(new Error('Network Error')), 'Network Error'],
      [
        'the request fails with nothing',
        () => Promise.reject(new Error('')),
        'Failed to load template details',
      ],
    ])('shows an error when %s', async (_label, answer, message) => {
      const { onEditTemplate } = await loaded();
      vi.spyOn(console, 'error').mockImplementation(() => {});
      axios.get.mockImplementation(answer);

      openInfo('Welcome');

      expect(await screen.findByText('No template data available')).toBeInTheDocument();
      expect(toast.error).toHaveBeenCalledWith(message);
      fireEvent.click(screen.getByRole('button', { name: 'Edit Template' }));
      expect(toast.error).toHaveBeenLastCalledWith('Cannot edit template: Invalid template data');
      expect(onEditTemplate).not.toHaveBeenCalled();
    });

    // The preview puts the saved HTML straight into the page with no sanitizing, so an
    // event handler in a template runs in the browser of whoever opens it.
    it('renders the template HTML as is, event handlers included', async () => {
      serve({ details: { ...full, html_content: '<img src="x" onerror="window.hacked=1">' } });
      await loaded();

      openInfo('Welcome');

      const image = await within(screen.getByRole('dialog')).findByRole('img');
      expect(image).toHaveAttribute('onerror', 'window.hacked=1');
    });
  });

  describe('deleting', () => {
    const askToDelete = async name => {
      fireEvent.click(screen.getByLabelText(`Delete template ${name}`));
      return screen.findByText(/Are you sure you want to delete the template/);
    };

    it('deletes after confirming, refreshes the list and says so', async () => {
      axios.delete.mockImplementation(() => ok({}));
      await loaded();
      const question = await askToDelete('Welcome');
      expect(question).toHaveTextContent('"Welcome"? This action cannot be undone.');
      serve({ list: [reminder, blank] });

      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

      await waitFor(() => expect(rowNames()).toEqual(['Unnamed Template', 'reminder']));
      expect(screen.getByText('Showing 2 templates')).toBeInTheDocument();
      expect(axios.delete).toHaveBeenCalledWith(`${LIST_URL}/t1`);
      expect(toast.success).toHaveBeenCalledWith('Template "Welcome" deleted successfully');
      expect(listCalls()).toHaveLength(2);
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('names a template with no name in the question', async () => {
      await loaded();

      expect(await askToDelete('template')).toHaveTextContent('"Unnamed Template"?');
    });

    it.each([
      ['Cancel', () => screen.getByRole('button', { name: 'Cancel' })],
      ['the header X', () => screen.getByLabelText('Close')],
    ])('does nothing when %s is clicked', async (_label, getButton) => {
      await loaded();
      await askToDelete('Welcome');

      fireEvent.click(getButton());

      await waitFor(() => expect(screen.queryByText(/Are you sure/)).not.toBeInTheDocument());
      expect(axios.delete).not.toHaveBeenCalled();
    });

    // A failed delete is stored as the list error, so the whole list is replaced by
    // "Failed to load templates", and the toast shows axios's text, not the server's.
    it('replaces the list with a load error when the delete fails', async () => {
      axios.delete.mockImplementation(() => Promise.reject(httpError('Template is in use')));
      await loaded();
      await askToDelete('Welcome');

      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

      expect(await screen.findByText('Failed to load templates')).toBeInTheDocument();
      expect(toast.error).toHaveBeenCalledWith(
        'Failed to delete template: Request failed with status code 500',
      );
      expect(toast.error).toHaveBeenCalledWith(
        'Failed to load templates: Template is in use',
        expect.any(Object),
      );
      expect(screen.getByText(/Are you sure/)).toBeInTheDocument();
    });

    it('says Unknown error when the failure has no message', async () => {
      axios.delete.mockImplementation(() => ok({ success: false }));
      axios.delete.mockImplementationOnce(() => Promise.reject(new Error('')));
      await loaded();
      await askToDelete('Welcome');

      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith('Failed to delete template: Unknown error'),
      );
    });

    it('reports a failed delete when the backend answers without success', async () => {
      axios.delete.mockImplementation(() => ok({ success: false, message: 'Locked' }));
      await loaded();
      await askToDelete('Welcome');

      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith('Failed to delete template: Locked'),
      );
    });

    // If the refresh after a delete fails, the user is told both that it worked and that it failed.
    it('shows success and failure when the refresh after deleting fails', async () => {
      axios.delete.mockImplementation(() => ok({}));
      await loaded();
      await askToDelete('Welcome');
      axios.get.mockImplementation(() => Promise.reject(httpError('Timed out')));

      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          'Failed to delete template: Request failed with status code 500',
        ),
      );
      expect(toast.success).toHaveBeenCalledWith('Template "Welcome" deleted successfully');
    });
  });

  describe('when loading fails', () => {
    const failFirstLoad = message => {
      axios.get.mockImplementationOnce(() => Promise.reject(httpError(message)));
    };

    it('shows the error, one line per row, and toasts it once', async () => {
      failFirstLoad('Server down\nTry later');
      setup();

      expect(await screen.findByText('Failed to load templates')).toBeInTheDocument();
      expect(screen.getByText('Server down')).toBeInTheDocument();
      expect(screen.getByText('Try later')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(toast.error).toHaveBeenCalledWith(
        'Failed to load templates: Server down\nTry later',
        expect.objectContaining({ autoClose: 5000 }),
      );
    });

    // The mount fetch rejects and the component never catches it.
    it('leaves the failed load as an uncaught promise rejection', async () => {
      failFirstLoad('Server down');
      setup();

      await screen.findByText('Failed to load templates');
      await waitFor(() => expect(rejected).toHaveLength(1));
      expect(rejected[0].response.data.message).toBe('Server down');
    });

    it('loads again on Retry and says so', async () => {
      failFirstLoad('Server down');
      setup();
      await screen.findByText('Failed to load templates');

      fireEvent.click(screen.getByRole('button', { name: /Retry/ }));

      expect(await screen.findByText('Showing 3 templates')).toBeInTheDocument();
      expect(toast.success).toHaveBeenCalledWith('Templates loaded successfully');
      expect(listCalls()[1]).toBe(`${LIST_URL}?sortBy=created_at&includeEmailContent=false`);
    });

    it('shows Retrying while it waits', async () => {
      failFirstLoad('Server down');
      setup();
      await screen.findByText('Failed to load templates');
      let finish;
      axios.get.mockImplementationOnce(() => new Promise(resolve => (finish = resolve)));

      fireEvent.click(screen.getByRole('button', { name: /Retry/ }));

      // The retry clears the error first, so the spinner replaces the error box.
      expect(await screen.findByText('Loading templates...')).toBeInTheDocument();
      finish({ data: { success: true, templates: [] } });
      expect(await screen.findByText('Showing 0 templates')).toBeInTheDocument();
    });

    it('counts failed retries and only toasts a new error', async () => {
      failFirstLoad('Server down');
      setup();
      await screen.findByText('Failed to load templates');
      axios.get.mockImplementation(() => Promise.reject(httpError('Server down')));

      fireEvent.click(screen.getByRole('button', { name: /Retry/ }));
      expect(await screen.findByText('Retry attempt: 1')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Retry/ }));
      expect(await screen.findByText('Retry attempt: 2')).toBeInTheDocument();

      expect(toast.error).toHaveBeenCalledWith('Retry failed: Request failed with status code 500');
      const loadToasts = toast.error.mock.calls.filter(([text]) =>
        text.startsWith('Failed to load'),
      );
      expect(loadToasts).toHaveLength(1);

      axios.get.mockImplementation(() => Promise.reject(httpError('Other problem')));
      fireEvent.click(screen.getByRole('button', { name: /Retry/ }));
      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          'Failed to load templates: Other problem',
          expect.any(Object),
        ),
      );
    });

    it('says Unknown error when a retry fails with no message', async () => {
      failFirstLoad('Server down');
      setup();
      await screen.findByText('Failed to load templates');
      axios.get.mockImplementation(() => Promise.reject(new Error('')));

      fireEvent.click(screen.getByRole('button', { name: /Retry/ }));

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Retry failed: Unknown error'));
    });

    it('still offers Create Template', async () => {
      failFirstLoad('Server down');
      const { onCreateTemplate } = setup();
      await screen.findByText('Failed to load templates');

      fireEvent.click(screen.getAllByRole('button', { name: /Create Template/ })[1]);

      expect(onCreateTemplate).toHaveBeenCalledTimes(1);
    });
  });
});
