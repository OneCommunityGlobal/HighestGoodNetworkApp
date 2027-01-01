import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'react-toastify';

import { fetchAllEquipments } from '../../../../actions/bmdashboard/equipmentActions';
import { fetchTools } from '../../../../actions/bmdashboard/toolActions';
import { fetchBMProjects } from '../../../../actions/bmdashboard/projectActions';
import EquipmentUpdateForm from '../EquipmentUpdateForm';

const mockDispatch = vi.fn();

const mockState = {
  bmProjects: [
    { _id: 'project-1', name: 'Community Center' },
    { _id: 'project-2', name: 'Garden Site' },
  ],
  bmTools: {
    toolslist: [
      {
        project: { _id: 'project-1' },
        itemType: { _id: 'tool-1', name: 'Cordless Drill' },
        count: 3,
      },
      {
        project: { _id: 'project-1' },
        itemType: { _id: 'tool-1', name: 'Cordless Drill' },
        quantity: 9,
      },
      {
        project: { _id: 'project-1' },
        itemType: { _id: 'tool-2', name: 'Circular Saw' },
        number: 2,
      },
      {
        project: { _id: 'project-2' },
        itemType: { _id: 'tool-3', name: 'Hammer' },
        count: 1,
      },
      {
        project: { _id: 'project-1' },
        itemType: { _id: 'tool-4' },
        count: 4,
      },
    ],
  },
  bmEquipments: {
    equipmentslist: [
      {
        project: { _id: 'project-1' },
        itemType: { _id: 'equipment-1', name: 'Mixer' },
        count: 4,
      },
      {
        project: { _id: 'project-1' },
        itemType: { _id: 'equipment-1', name: 'Mixer' },
        quantity: 8,
      },
      {
        project: { _id: 'project-2' },
        itemType: { _id: 'equipment-2', name: 'Generator' },
        number: 2,
      },
    ],
  },
};

vi.mock('react-redux', () => ({
  useDispatch: () => mockDispatch,
  useSelector: selector => selector(mockState),
}));

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('../../../../actions/bmdashboard/equipmentActions', () => ({
  fetchAllEquipments: vi.fn(() => ({ type: 'FETCH_EQUIPMENTS' })),
}));

vi.mock('../../../../actions/bmdashboard/toolActions', () => ({
  fetchTools: vi.fn(() => ({ type: 'FETCH_TOOLS' })),
}));

vi.mock('../../../../actions/bmdashboard/projectActions', () => ({
  fetchBMProjects: vi.fn(() => ({ type: 'FETCH_PROJECTS' })),
}));

const renderForm = () => render(<EquipmentUpdateForm />);

const selectProject = async (user, project = 'project-1') => {
  await user.selectOptions(screen.getByLabelText(/Project/), project);
};

const selectToolOrEquipment = async (user, value) => {
  await user.selectOptions(screen.getByLabelText(/Tool or Equipment/), value);
};

const selectName = async (user, name) => {
  await user.selectOptions(screen.getByLabelText(/^Name/), name);
};

describe('EquipmentUpdateForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads the required lists and renders the initial validation state', () => {
    renderForm();

    expect(fetchBMProjects).toHaveBeenCalledTimes(1);
    expect(fetchTools).toHaveBeenCalledTimes(1);
    expect(fetchAllEquipments).toHaveBeenCalledTimes(1);
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'FETCH_PROJECTS' });
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'FETCH_TOOLS' });
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'FETCH_EQUIPMENTS' });
    expect(screen.getByText('Project is required')).toBeInTheDocument();
    expect(screen.getByText('This field is required')).toBeInTheDocument();
    expect(screen.getByText('Number is required')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Update' })).toBeDisabled();
  });

  it('shows unique project tools, uses the first duplicate count, and previews the update', async () => {
    const user = userEvent;
    renderForm();

    await selectProject(user);
    await selectToolOrEquipment(user, 'Tool');

    const nameSelect = screen.getByLabelText(/^Name/);
    expect(nameSelect).toHaveDisplayValue('Select Name');
    expect(screen.getAllByRole('option', { name: 'Cordless Drill' })).toHaveLength(1);
    expect(screen.getByRole('option', { name: 'Circular Saw' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Hammer' })).not.toBeInTheDocument();

    await selectName(user, 'Cordless Drill');
    await user.type(screen.getByLabelText(/New Total Number/), '7');

    expect(screen.getByText('Current number of selected tools:')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '3' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Community Center' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '7' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Update' })).toBeEnabled();
  });

  it('shows equipment names and falls back to the number count', async () => {
    const user = userEvent;
    renderForm();

    await selectProject(user, 'project-2');
    await selectToolOrEquipment(user, 'Equipment');

    expect(screen.getByRole('option', { name: 'Generator' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Mixer' })).not.toBeInTheDocument();

    await selectName(user, 'Generator');
    expect(screen.getByRole('cell', { name: '2' })).toBeInTheDocument();
  });

  it('rejects non-numeric totals and resets dependent fields when selections change', async () => {
    const user = userEvent;
    renderForm();

    await selectProject(user);
    await selectToolOrEquipment(user, 'Tool');
    await selectName(user, 'Cordless Drill');

    const numberInput = screen.getByLabelText(/New Total Number/);
    await user.type(numberInput, '12abc');
    expect(numberInput).toHaveValue('12');

    await selectProject(user, 'project-2');
    expect(screen.getByLabelText(/^Name/)).toHaveValue('');
    expect(numberInput).toHaveValue('');

    await selectToolOrEquipment(user, 'Equipment');
    expect(screen.getByLabelText(/^Name/)).toHaveValue('');
    expect(screen.getByLabelText(/^Name/)).toBeEnabled();
  });

  it('reports an invalid submit and clears a valid form on submit or cancel', async () => {
    const user = userEvent;
    renderForm();

    fireEvent.submit(screen.getByLabelText(/Project/));
    expect(toast.error).toHaveBeenCalledWith('Please complete all fields before updating.');

    await selectProject(user);
    await selectToolOrEquipment(user, 'Tool');
    await selectName(user, 'Circular Saw');
    await user.type(screen.getByLabelText(/New Total Number/), '5');
    await user.click(screen.getByRole('button', { name: 'Update' }));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Tool/Equipment updated successfully!'),
    );
    expect(screen.getByLabelText(/Project/)).toHaveValue('');
    expect(screen.getByLabelText(/New Total Number/)).toHaveValue('');

    await selectProject(user);
    await selectToolOrEquipment(user, 'Tool');
    await selectName(user, 'Circular Saw');
    await user.type(screen.getByLabelText(/New Total Number/), '5');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.getByLabelText(/Project/)).toHaveValue('');
    expect(screen.getByLabelText(/^Name/)).toHaveValue('');
    expect(screen.getByLabelText(/New Total Number/)).toHaveValue('');
  });
});
