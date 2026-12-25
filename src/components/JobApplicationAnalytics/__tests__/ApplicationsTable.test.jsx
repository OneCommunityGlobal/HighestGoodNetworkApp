import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { vi } from 'vitest';
import axios from 'axios';
import ApplicationsTable from '../ApplicationsTable';

vi.mock('axios');

const mockStore = configureMockStore([]);

const sampleItem = {
  _id: 'a1',
  formId: 'f1',
  formTitle: 'Software',
  respondent: 'Ada Lovelace',
  email: 'ada@example.com',
  submittedAt: '2026-01-02T12:00:00.000Z',
  resumeUrl: 'https://example.com/resume.pdf',
  answerCount: 2,
};

const sampleDetail = {
  _id: 'a1',
  formTitle: 'Software',
  respondent: 'Ada Lovelace',
  email: 'ada@example.com',
  submittedAt: '2026-01-02T12:00:00.000Z',
  resumeUrl: 'https://example.com/resume.pdf',
  answers: [
    { questionId: 'q1', questionText: 'Why this role?', displayValue: 'Impact' },
    { questionId: 'q2', questionText: 'Hours', displayValue: '—' },
  ],
};

function renderTable(props = {}) {
  const store = mockStore({ theme: { darkMode: false } });
  const defaults = {
    items: [sampleItem],
    total: 30,
    page: 1,
    limit: 25,
    loading: false,
    error: '',
    forms: [{ _id: 'f1', title: 'Software' }],
    filters: { q: '', formId: '', from: '', to: '' },
    onFiltersChange: vi.fn(),
    onApplyFilters: vi.fn(),
    onPageChange: vi.fn(),
    onApplicationUpdated: vi.fn(),
    onApplicationDeleted: vi.fn(),
    onApplicationCreated: vi.fn(),
  };

  return {
    ...defaults,
    ...props,
    ...render(
      <Provider store={store}>
        <ApplicationsTable {...defaults} {...props} />
      </Provider>,
    ),
  };
}

describe('ApplicationsTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockImplementation(url => {
      const href = String(url);
      if (href.includes('/jobforms/applications/a1')) {
        return Promise.resolve({ data: sampleDetail });
      }
      if (href.includes('/jobforms/f1')) {
        return Promise.resolve({
          data: {
            form: {
              questions: [{ _id: 'q1', questionText: 'Why this role?' }],
            },
          },
        });
      }
      return Promise.resolve({ data: {} });
    });
    axios.put.mockResolvedValue({
      data: { ...sampleDetail, respondent: 'Ada Byron', email: 'ada.byron@example.com' },
    });
    axios.post.mockResolvedValue({
      data: {
        _id: 'a2',
        formId: 'f1',
        formTitle: 'Software',
        respondent: 'Grace Hopper',
        email: 'grace@example.com',
        answers: [],
      },
    });
    axios.delete.mockResolvedValue({ data: { deleted: true } });
  });

  it('renders applicant rows, resume links, and fallback values', () => {
    renderTable({
      items: [
        sampleItem,
        {
          _id: 'a3',
          formTitle: '',
          respondent: '',
          email: '',
          submittedAt: 'not-a-date',
          resumeUrl: 'javascript:alert(1)',
          answerCount: 0,
        },
      ],
    });

    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open' })).toHaveAttribute(
      'href',
      'https://example.com/resume.pdf',
    );
    expect(screen.getByText('Anonymous')).toBeInTheDocument();
    expect(screen.getByText('Untitled form')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('shows loading, error, and empty states', () => {
    const { rerender } = renderTable({ loading: true, items: [] });
    expect(screen.getByText('Loading applications…')).toBeInTheDocument();

    const store = mockStore({ theme: { darkMode: true } });
    rerender(
      <Provider store={store}>
        <ApplicationsTable
          items={[]}
          total={0}
          page={1}
          limit={25}
          loading={false}
          error="Unable to load job applications. Please try again."
          forms={[]}
          filters={{ q: '', formId: '', from: '', to: '' }}
          onFiltersChange={vi.fn()}
          onApplyFilters={vi.fn()}
          onPageChange={vi.fn()}
        />
      </Provider>,
    );
    expect(
      screen.getByText('Unable to load job applications. Please try again.'),
    ).toBeInTheDocument();

    rerender(
      <Provider store={store}>
        <ApplicationsTable
          items={[]}
          total={0}
          page={1}
          limit={25}
          loading={false}
          error=""
          forms={[]}
          filters={{ q: '', formId: '', from: '', to: '' }}
          onFiltersChange={vi.fn()}
          onApplyFilters={vi.fn()}
          onPageChange={vi.fn()}
        />
      </Provider>,
    );
    expect(screen.getByText('No applications match the current filters.')).toBeInTheDocument();
  });

  it('updates filters, applies them, and paginates', () => {
    const onFiltersChange = vi.fn();
    const onApplyFilters = vi.fn();
    const onPageChange = vi.fn();
    renderTable({ onFiltersChange, onApplyFilters, onPageChange, page: 2, total: 80 });

    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'Ada' } });
    fireEvent.change(screen.getByLabelText('Form / role'), { target: { value: 'f1' } });
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-11-16' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-16' } });
    fireEvent.keyDown(screen.getByLabelText('Search'), { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(onFiltersChange).toHaveBeenCalled();
    expect(onApplyFilters).toHaveBeenCalled();
    expect(onPageChange).toHaveBeenCalledWith(1);
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it('opens application details and saves edits', async () => {
    const onApplicationUpdated = vi.fn();
    renderTable({ onApplicationUpdated });

    fireEvent.click(
      screen.getByRole('button', { name: /View or edit application for Ada Lovelace/i }),
    );

    await waitFor(() => {
      expect(screen.getByText('Why this role?')).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: 'Open resume' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Click here to edit/i }));
    fireEvent.change(screen.getByLabelText('Applicant name'), { target: { value: 'Ada Byron' } });
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'ada.byron@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Resume URL'), {
      target: { value: 'https://example.com/ada.pdf' },
    });
    fireEvent.change(screen.getByLabelText('1. Why this role?'), { target: { value: 'Service' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(onApplicationUpdated).toHaveBeenCalled();
    });
    expect(axios.put).toHaveBeenCalled();
  });

  it('cancels edit and closes the detail modal', async () => {
    renderTable();
    fireEvent.click(
      screen.getByRole('button', { name: /View or edit application for Ada Lovelace/i }),
    );
    await waitFor(() => {
      expect(screen.getByText('Why this role?')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Click here to edit/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    const closeButtons = screen.getAllByRole('button', { name: 'Close' });
    fireEvent.click(closeButtons[closeButtons.length - 1]);

    await waitFor(() => {
      expect(screen.queryByText('Why this role?')).not.toBeInTheDocument();
    });
  });

  it('shows a detail load error', async () => {
    axios.get.mockRejectedValueOnce({ response: { data: { message: 'Detail failed' } } });
    renderTable();
    fireEvent.click(
      screen.getByRole('button', { name: /View or edit application for Ada Lovelace/i }),
    );
    await waitFor(() => {
      expect(screen.getByText('Detail failed')).toBeInTheDocument();
    });
  });

  it('creates an application after a form is selected', async () => {
    const onApplicationCreated = vi.fn();
    renderTable({ onApplicationCreated });

    fireEvent.click(screen.getByRole('button', { name: 'Add application' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create application' }));
    expect(screen.getByText('Form and email are required.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Form / role', { selector: '#jaa-create-form' }), {
      target: { value: 'f1' },
    });
    await waitFor(() => {
      expect(screen.getByLabelText('1. Why this role?')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Applicant name'), {
      target: { value: 'Grace Hopper' },
    });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'grace@example.com' } });
    fireEvent.change(screen.getByLabelText('Resume URL (optional)'), {
      target: { value: 'https://example.com/grace.pdf' },
    });
    fireEvent.change(screen.getByLabelText('1. Why this role?'), {
      target: { value: 'Compilers' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create application' }));

    await waitFor(() => {
      expect(onApplicationCreated).toHaveBeenCalled();
    });
    expect(axios.post).toHaveBeenCalled();
  });

  it('deletes an application after confirmation', async () => {
    const onApplicationDeleted = vi.fn();
    renderTable({ onApplicationDeleted });

    fireEvent.click(screen.getByRole('button', { name: /Delete application for Ada Lovelace/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: /Delete application for Ada Lovelace/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(onApplicationDeleted).toHaveBeenCalledWith('a1');
    });
  });

  it('keeps the delete dialog open when the request fails', async () => {
    axios.delete.mockRejectedValueOnce({ response: { data: { message: 'Delete failed' } } });
    renderTable();
    fireEvent.click(screen.getByRole('button', { name: /Delete application for Ada Lovelace/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(screen.getByText('Delete failed')).toBeInTheDocument();
    });
  });
});
