import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { Router } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import configureMockStore from 'redux-mock-store';
import PurchaseForm from '../PurchaseForm';

vi.mock('react-toastify', () => ({
  __esModule: true,
  toast: { error: vi.fn(), success: vi.fn() },
}));

const mockStore = configureMockStore();

const projects = [{ _id: 'p1', name: 'Building 3' }];
const materials = [{ _id: 'm1', name: 'Cement', unit: 'bags' }];

const todayLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const shiftDate = (dateStr, days) => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const renderForm = ({ showPurchaseContext = true, submitFormAction, fetchCostEstimate } = {}) => {
  const store = mockStore({ projects, materials, errors: {} });
  const submit = submitFormAction || vi.fn().mockResolvedValue({ status: 201 });
  const estimate =
    fetchCostEstimate || vi.fn().mockResolvedValue({ unitCost: 12.5, sampleSize: 2 });
  render(
    <Provider store={store}>
      <Router history={createMemoryHistory()}>
        <PurchaseForm
          fetchPrimaryDataAction={() => ({ type: 'FETCH_PROJECTS' })}
          fetchSecondaryDataAction={() => ({ type: 'FETCH_MATERIALS' })}
          submitFormAction={submit}
          primaryDataSelector={state => state.projects}
          secondaryDataSelector={state => state.materials}
          errorSelector={state => state.errors}
          formLabels={{
            headerText: 'Purchase Request: Materials',
            primarySelectLabel: 'Project',
            primarySelectDefaultOption: 'Select Project...',
            secondarySelectLabel: 'Material',
            secondarySelectDefaultOption: 'Select Material...',
            quantityLabel: 'Quantity',
            priorityLabel: 'Priority',
            brandLabel: 'Preferred Brand (optional)',
          }}
          showPurchaseContext={showPurchaseContext}
          fetchCostEstimate={showPurchaseContext ? estimate : undefined}
        />
      </Router>
    </Provider>,
  );
  return { submit, estimate };
};

const fillRequired = () => {
  fireEvent.change(screen.getByLabelText(/Project/), { target: { value: 'p1' } });
  fireEvent.change(screen.getByLabelText(/^Material/), { target: { value: 'm1' } });
  fireEvent.change(screen.getByLabelText(/Quantity/), { target: { value: '4' } });
};

describe('PurchaseForm purchase context', () => {
  it('does not render the context fields when showPurchaseContext is off', () => {
    renderForm({ showPurchaseContext: false });
    expect(screen.queryByLabelText('Needed By Date')).not.toBeInTheDocument();
    expect(screen.queryByText('Request Summary')).not.toBeInTheDocument();
  });

  it('blocks past dates on the Needed By picker', () => {
    renderForm();
    const input = screen.getByLabelText('Needed By Date');
    expect(input).toHaveAttribute('min', todayLocal());

    fireEvent.change(input, { target: { value: shiftDate(todayLocal(), -1) } });
    fireEvent.blur(input);
    expect(screen.getByText('Needed By date cannot be in the past')).toBeInTheDocument();
  });

  it('shows estimated unit and total cost with an estimate note', async () => {
    const { estimate } = renderForm();
    fillRequired();

    await waitFor(() => expect(estimate).toHaveBeenCalledWith('m1'));
    expect(await screen.findByText('$12.50')).toBeInTheDocument();
    // total appears in the estimate box and the summary panel
    expect(screen.getAllByText('$50.00')).toHaveLength(2);
    expect(screen.getByText(/Estimates are based on past purchase prices/)).toBeInTheDocument();
  });

  it('says so when there is no price history', async () => {
    renderForm({ fetchCostEstimate: vi.fn().mockResolvedValue({ unitCost: null }) });
    fillRequired();
    expect(await screen.findAllByText('No price history')).toHaveLength(2);
  });

  it('summarises the request near the submit button', async () => {
    renderForm();
    fillRequired();
    const neededBy = shiftDate(todayLocal(), 10);
    fireEvent.change(screen.getByLabelText('Needed By Date'), { target: { value: neededBy } });

    const summary = screen.getByRole('region', { name: 'Request summary' });
    expect(summary).toHaveTextContent('Building 3');
    expect(summary).toHaveTextContent('Cement');
    expect(summary).toHaveTextContent('4 bags');
    expect(summary).toHaveTextContent('Low');
    await waitFor(() => expect(summary).toHaveTextContent('$50.00'));
  });

  it('sends neededBy and justification as JSON when there is no attachment', async () => {
    const { submit } = renderForm();
    fillRequired();
    const neededBy = shiftDate(todayLocal(), 3);
    fireEvent.change(screen.getByLabelText('Needed By Date'), { target: { value: neededBy } });
    fireEvent.change(screen.getByLabelText('Purpose / Justification'), {
      target: { value: '  Foundation work  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Purchase Request' }));

    await waitFor(() => expect(submit).toHaveBeenCalled());
    expect(submit.mock.calls[0][0]).toEqual({
      primaryId: 'p1',
      secondaryId: 'm1',
      quantity: '4',
      priority: 'Low',
      brand: '',
      neededBy,
      justification: 'Foundation work',
    });
  });

  it('sends multipart form data when an attachment is chosen', async () => {
    const { submit } = renderForm();
    fillRequired();
    const file = new File(['quote'], 'quote.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText('Attachment (optional)'), {
      target: { files: [file] },
    });
    expect(screen.getByText('quote.pdf')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Purchase Request' }));

    await waitFor(() => expect(submit).toHaveBeenCalled());
    const payload = submit.mock.calls[0][0];
    expect(payload).toBeInstanceOf(FormData);
    expect(payload.get('attachment')).toBe(file);
    expect(payload.get('primaryId')).toBe('p1');
  });

  it('rejects unsupported attachment types', () => {
    renderForm();
    const file = new File(['x'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(screen.getByLabelText('Attachment (optional)'), {
      target: { files: [file] },
    });
    expect(
      screen.getByText('Attachment must be a PDF, PNG, JPG, or JPEG file'),
    ).toBeInTheDocument();
  });
});
