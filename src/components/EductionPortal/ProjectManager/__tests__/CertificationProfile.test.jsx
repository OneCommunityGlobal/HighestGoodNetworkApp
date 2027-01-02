import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { vi } from 'vitest';
import CertificationProfile from '../CertificationProfile';

vi.mock('axios');

const educator = {
  educator: { _id: 'educator1', email: 'edu@example.com' },
  certifications: [
    {
      _id: 'assignment1',
      certificationId: { _id: 'cert1', name: 'First Aid', description: 'Basics' },
      status: 'in-progress',
      expiryDate: '2027-01-01T00:00:00.000Z',
    },
  ],
};

const renderModal = (profile = educator) => {
  const props = { educator: profile, darkMode: false, onClose: vi.fn(), onSave: vi.fn() };
  render(<CertificationProfile {...props} />);
  return props;
};

const change = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const click = name => fireEvent.click(screen.getByRole('button', { name }));

describe('CertificationProfile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('token', 'token');
    axios.get.mockResolvedValue({ data: [{ _id: 'cert1', name: 'First Aid' }] });
    axios.post.mockResolvedValue({});
  });

  afterEach(() => localStorage.clear());

  it('closes from the backdrop and the Escape key', () => {
    const { onClose } = renderModal();
    click('Close certifications modal');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('sends the assignment id when editing a certification', async () => {
    const { onSave } = renderModal();
    click('Edit');
    change('Status', 'active');
    change('Expiry Date', '');
    click('Update');

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(axios.post.mock.calls[0][1]).toEqual({
      assignmentId: 'assignment1',
      certificationId: 'cert1',
      status: 'active',
      expiryDate: null,
    });
  });

  it.each(['', 'Updated basics'])('sends an edited description of %j', async description => {
    const { onSave } = renderModal();
    click('Edit');
    change('Description', description);
    click('Update');

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(axios.post.mock.calls[0][1]).toMatchObject({ assignmentId: 'assignment1', description });
  });

  it('blocks an edit without an assignment ID', async () => {
    renderModal({
      ...educator,
      certifications: [{ ...educator.certifications[0], _id: '' }],
    });
    await screen.findByRole('option', { name: 'First Aid' });
    click('Edit');
    click('Update');
    expect(screen.getByText('Certification assignment ID is missing')).toBeInTheDocument();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('drops the assignment ID when switching from Edit to Add', async () => {
    const { onSave } = renderModal();
    click('Edit');
    click('+ Add Certification');
    change('New Certification Name', 'CPR Level 2');
    change('Description', 'Adult and child');
    click('Add');

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(axios.post.mock.calls[0][1]).toEqual({
      certificationName: 'CPR Level 2',
      description: 'Adult and child',
      status: 'in-progress',
    });
  });

  it('asks for a certification before saving', () => {
    renderModal();
    click('Add');
    expect(screen.getByText(/please select a certification/i)).toBeInTheDocument();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('shows the server error when saving an existing certification fails', async () => {
    axios.post.mockRejectedValue({ response: { data: { error: 'Already assigned' } } });
    renderModal();
    await screen.findByRole('option', { name: 'First Aid' });
    change('Select Existing Certification', 'cert1');
    click('Add');
    expect(await screen.findByText('Already assigned')).toBeInTheDocument();
  });

  it('shows an error when certifications cannot be loaded', async () => {
    axios.get.mockRejectedValue(new Error('offline'));
    renderModal();
    expect(await screen.findByText('Failed to load certifications.')).toBeInTheDocument();
  });
});
