import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import thunk from 'redux-thunk';
import axios from 'axios';
import { vi } from 'vitest';
import emailTemplateReducer from '../../../reducers/emailTemplateReducer';
import { ENDPOINTS } from '../../../utils/URL';
import IntegratedEmailSender from '../email-sender/IntegratedEmailSender';
import { sanitizeEmailHtml } from '../shared';
import EmailTemplateList from '../template-management/templates/EmailTemplateList';

vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('react-toastify', () => ({
  toast: { error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const UNSAFE_HTML =
  '<h1 style="color: red;">Hello</h1><script>window.hacked = 1;</script>' +
  '<img src="x" alt="logo" onerror="window.hacked = 1">' +
  '<a href="https://example.com" target="_blank">Read more</a>' +
  '<a href="javascript:window.hacked = 1">Bad link</a>' +
  '<iframe src="https://example.com" title="frame"></iframe>';
const template = { _id: 't1', name: 'Welcome', subject: 'Hi', variables: [] };
const fullTemplate = { ...template, html_content: UNSAFE_HTML };

const renderPage = page => {
  const store = createStore(
    combineReducers({
      emailTemplates: emailTemplateReducer,
      auth: (state = { user: { userid: 'u1', email: 'ann@example.com', role: 'Owner' } }) => state,
      theme: (state = { darkMode: false }) => state,
    }),
    applyMiddleware(thunk),
  );
  render(
    <Provider store={store}>
      <MemoryRouter>{page}</MemoryRouter>
    </Provider>,
  );
};

const expectSafePreview = async () => {
  const dialog = within(await screen.findByRole('dialog'));
  expect(await dialog.findByRole('heading', { name: 'Hello' })).toHaveStyle(
    'color: rgb(255, 0, 0)',
  );
  expect(dialog.getByAltText('logo')).toHaveAttribute('src', 'x');
  expect(dialog.getByAltText('logo')).not.toHaveAttribute('onerror');
  expect(dialog.getByText('Read more')).toHaveAttribute('href', 'https://example.com');
  expect(dialog.getByText('Read more')).toHaveAttribute('target', '_blank');
  expect(dialog.getByText('Bad link')).not.toHaveAttribute('href');
  expect(dialog.queryByTitle('frame')).not.toBeInTheDocument();
  return dialog;
};

describe('email previews', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    axios.get.mockImplementation(url =>
      Promise.resolve({
        data: url.startsWith(`${ENDPOINTS.EMAIL_TEMPLATES}?`)
          ? { success: true, templates: [template] }
          : { success: true, template: fullTemplate },
      }),
    );
  });

  describe('sanitizeEmailHtml', () => {
    it('removes scripts, event handlers and frames but keeps the email content', () => {
      expect(sanitizeEmailHtml(UNSAFE_HTML)).toBe(
        '<h1 style="color: red;">Hello</h1><img src="x" alt="logo">' +
          '<a href="https://example.com" target="_blank">Read more</a><a>Bad link</a>',
      );
    });

    it.each([undefined, null, ''])('returns an empty string for %s', html => {
      expect(sanitizeEmailHtml(html)).toBe('');
    });
  });

  it('cleans the HTML in the template details', async () => {
    renderPage(<EmailTemplateList onCreateTemplate={vi.fn()} onEditTemplate={vi.fn()} />);

    fireEvent.click(await screen.findByLabelText('Show details for Welcome'));

    await expectSafePreview();
  });

  describe('in the email sender', () => {
    const openPreview = async () => {
      renderPage(
        <IntegratedEmailSender
          preSelectedTemplate={fullTemplate}
          initialRecipients="bob@example.com"
        />,
      );
      const recipients = await screen.findByPlaceholderText(/email/i);
      fireEvent.change(recipients, { target: { value: 'bob@example.com' } });
      const button = screen.getByRole('button', { name: /Preview & Send/ });
      await waitFor(() => expect(button).toBeEnabled());
      fireEvent.click(button);
    };

    it('cleans the preview that comes from the backend, but sends the email unchanged', async () => {
      axios.post.mockResolvedValue({
        data: { success: true, preview: { subject: 'Hi', htmlContent: UNSAFE_HTML } },
      });
      await openPreview();

      const dialog = await expectSafePreview();
      fireEvent.click(dialog.getByRole('button', { name: /Send Email/ }));

      await waitFor(() =>
        expect(axios.post).toHaveBeenCalledWith(
          ENDPOINTS.POST_EMAILS,
          expect.objectContaining({ to: ['bob@example.com'], html: UNSAFE_HTML }),
        ),
      );
    });

    it('cleans the basic preview used when the backend preview fails', async () => {
      axios.post.mockRejectedValue(new Error('down'));
      await openPreview();

      await expectSafePreview();
    });
  });
});
