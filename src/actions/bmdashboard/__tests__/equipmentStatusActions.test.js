import axios from 'axios';
import { updateEquipment } from '../equipmentActions';

vi.mock('axios', () => ({ default: { put: vi.fn() } }));

describe('equipment status request', () => {
  const data = {
    condition: 'Out of Order',
    statusLabel: 'End of life',
    lastUsedBy: 'Volunteer 2',
    lastUsedFor: 'Garden',
    replacementRequired: 'yes',
    replacementReason: 'Broken housing',
    description: 'Inspection required',
    notes: 'Keep aside',
  };
  const getState = () => ({ auth: { user: { userid: 'user-1' } } });

  beforeEach(() => {
    vi.clearAllMocks();
    axios.put.mockResolvedValue({ data: { _id: 'equipment-1' } });
  });

  it('sends the exact label and replacement details in JSON', async () => {
    await updateEquipment('equipment-1', data)(vi.fn(), getState);
    expect(axios.put.mock.calls[0][1]).toMatchObject(data);
  });

  it('sends the same fields alongside an image in multipart requests', async () => {
    const image = new File(['image'], 'tool.png', { type: 'image/png' });
    await updateEquipment('equipment-1', data, image)(vi.fn(), getState);
    const formData = axios.put.mock.calls[0][1];
    expect(formData).toBeInstanceOf(FormData);
    Object.entries(data).forEach(([key, value]) => expect(formData.get(key)).toBe(value));
    expect(formData.get('image')).toBe(image);
  });
});
