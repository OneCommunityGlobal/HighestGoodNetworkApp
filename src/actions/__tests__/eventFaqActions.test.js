import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import {
  createEventFaq,
  deleteEventFaq,
  getEventFaqErrorMessage,
  getEventFaqs,
  updateEventFaq,
} from '../eventFaqActions';

vi.mock('axios');

const EVENT_ID = '64b7f0c2a1b2c3d4e5f60718';
const FAQ_ID = '64b7f0c2a1b2c3d4e5f60799';
const faq = { question: 'Where do we meet?', answer: 'At the main gate.' };

describe('eventFaqActions', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('getEventFaqErrorMessage', () => {
    it('prefers the server error, then the server message, then the error message', () => {
      const error = { response: { data: { error: 'Forbidden', message: 'No' } }, message: '403' };
      expect(getEventFaqErrorMessage(error, 'fallback')).toBe('Forbidden');
      expect(
        getEventFaqErrorMessage({ response: { data: { message: 'No' } }, message: '403' }, 'x'),
      ).toBe('No');
      expect(getEventFaqErrorMessage(new Error('Network Error'), 'x')).toBe('Network Error');
    });

    it('uses the fallback when the error has no details', () => {
      expect(getEventFaqErrorMessage(undefined, 'fallback')).toBe('fallback');
      expect(getEventFaqErrorMessage({}, 'fallback')).toBe('fallback');
    });
  });

  describe('getEventFaqs', () => {
    it('returns the FAQs and manage permission for the event', async () => {
      axios.get.mockResolvedValueOnce({ data: { faqs: [faq], canManage: true } });

      await expect(getEventFaqs(EVENT_ID)).resolves.toEqual({ faqs: [faq], canManage: true });
      expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.EVENT_FAQS(EVENT_ID));
    });

    it.each([undefined, {}, { faqs: 'invalid', canManage: 'true' }])(
      'defaults to no FAQs and no manage permission for the response %j',
      async data => {
        axios.get.mockResolvedValueOnce({ data });

        await expect(getEventFaqs(EVENT_ID)).resolves.toEqual({ faqs: [], canManage: false });
      },
    );
  });

  it('creates an FAQ and returns the response data', async () => {
    const created = { _id: FAQ_ID, ...faq };
    axios.post.mockResolvedValueOnce({ data: created });

    await expect(createEventFaq(EVENT_ID, faq)).resolves.toEqual(created);
    expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.EVENT_FAQS(EVENT_ID), faq);
  });

  it('updates an FAQ and returns the response data', async () => {
    const updated = { _id: FAQ_ID, ...faq };
    axios.put.mockResolvedValueOnce({ data: updated });

    await expect(updateEventFaq(EVENT_ID, FAQ_ID, faq)).resolves.toEqual(updated);
    expect(axios.put).toHaveBeenCalledWith(ENDPOINTS.EVENT_FAQ_BY_ID(EVENT_ID, FAQ_ID), faq);
  });

  it('deletes an FAQ and returns the response data', async () => {
    const result = { message: 'FAQ deleted' };
    axios.delete.mockResolvedValueOnce({ data: result });

    await expect(deleteEventFaq(EVENT_ID, FAQ_ID)).resolves.toEqual(result);
    expect(axios.delete).toHaveBeenCalledWith(ENDPOINTS.EVENT_FAQ_BY_ID(EVENT_ID, FAQ_ID));
  });

  it('passes request failures on to the caller', async () => {
    const error = new Error('Request failed with status code 403');
    axios.post.mockRejectedValueOnce(error);

    await expect(createEventFaq(EVENT_ID, faq)).rejects.toBe(error);
  });
});
