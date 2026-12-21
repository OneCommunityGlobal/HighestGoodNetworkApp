import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { toast } from 'react-toastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import PurchaseForm from '../PurchaseForm';
import { purchaseEquipment } from '~/actions/bmdashboard/equipmentActions';

const { mockGoBack, mockLocation } = vi.hoisted(() => ({
  mockGoBack: vi.fn(),
  mockLocation: { state: { projectId: 'project-1' } },
}));

vi.mock('react-router-dom', () => ({
  useHistory: () => ({ goBack: mockGoBack }),
  useLocation: () => mockLocation,
}));

vi.mock('~/actions/bmdashboard/equipmentActions', () => ({
  purchaseEquipment: vi.fn(),
}));

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

const mockStore = configureMockStore();
const initialState = {
  bmProjects: [
    { _id: 'project-1', name: 'Project One' },
    { _id: 'project-2', name: 'Project Two' },
  ],
  bmInvTypes: {
    list: [
      { _id: 'equipment-1', name: 'Excavator' },
      { _id: 'equipment-2', name: 'Generator' },
    ],
  },
};

const renderForm = (state = initialState) => {
  render(
    <Provider store={mockStore(state)}>
      <PurchaseForm />
    </Provider>,
  );
};

const fillValidForm = () => {
  fireEvent.change(screen.getByLabelText('Equipment'), { target: { value: 'equipment-1' } });
  fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText('Priority'), { target: { value: 'High' } });
  fireEvent.change(screen.getByLabelText('Est. Time of Use'), { target: { value: '2 weeks' } });
  fireEvent.change(screen.getByLabelText('Usage Description'), {
    target: { value: 'Pouring the foundation.' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: '' }), {
    target: { value: 'Model X' },
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  mockLocation.state = { projectId: 'project-1' };
});

describe('Equipment purchase form', () => {
  it('renders project and equipment choices with the supplied project preselected', () => {
    renderForm();

    expect(screen.getByLabelText('Project')).toHaveValue('project-1');
    expect(screen.getByRole('option', { name: 'Project One' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Excavator' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });

  it('shows a validation error and skips the request for an invalid quantity', async () => {
    renderForm();
    fillValidForm();
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '0' } });

    fireEvent.submit(screen.getByRole('button', { name: 'Submit' }));

    expect(await screen.findByText('Invalid form data. Please try again.')).toBeInTheDocument();
    expect(purchaseEquipment).not.toHaveBeenCalled();
  });

  it('clears a validation error when the user edits a field', async () => {
    renderForm();
    fillValidForm();
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '0' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Submit' }));

    expect(await screen.findByText('Invalid form data. Please try again.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '1' } });

    expect(screen.queryByText('Invalid form data. Please try again.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
  });

  it('submits the request, resets the form, and shows a success toast', async () => {
    purchaseEquipment.mockResolvedValue({ status: 201 });
    renderForm();
    fillValidForm();

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() =>
      expect(purchaseEquipment).toHaveBeenCalledWith({
        projectId: 'project-1',
        equipmentId: 'equipment-1',
        quantity: '2',
        priority: 'High',
        estTime: '2 weeks',
        desc: 'Pouring the foundation.',
        makeModel: 'Model X',
      }),
    );
    expect(toast.success).toHaveBeenCalledWith('Success: your purchase request has been logged.');
    expect(screen.getByLabelText('Project')).toHaveValue('');
    expect(screen.getByLabelText('Equipment')).toHaveValue('');
    expect(screen.getByLabelText('Quantity')).toHaveValue(null);
    expect(screen.getByLabelText('Priority')).toHaveValue('Low');
    expect(screen.getByLabelText('Est. Time of Use')).toHaveValue('');
    expect(screen.getByLabelText('Usage Description')).toHaveValue('');
    expect(screen.getByRole('textbox', { name: '' })).toHaveValue('');
  });

  it.each([
    [400, 'error', 'Error: 400 Bad Request.'],
    [200, 'warning', 'Warning: unexpected status 200.'],
  ])('reports a %s response without throwing', async (status, toastType, message) => {
    purchaseEquipment.mockResolvedValue({
      status,
      statusText: status === 400 ? 'Bad Request' : '',
    });
    renderForm();
    fillValidForm();

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => expect(toast[toastType]).toHaveBeenCalledWith(message));
  });

  it('returns to the previous page when cancel is clicked', () => {
    renderForm();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
});
