import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';

/**
 * Event-scoped FAQ API (Community Portal). Reads are open to signed-in portal users; writes are
 * accepted by the server only from the event's organizer or an Owner/Administrator (403 otherwise).
 */

export const getEventFaqErrorMessage = (error, fallback) =>
  error?.response?.data?.error || error?.response?.data?.message || error?.message || fallback;

export async function getEventFaqs(eventId) {
  const { data } = await axios.get(ENDPOINTS.EVENT_FAQS(eventId));
  return {
    faqs: Array.isArray(data?.faqs) ? data.faqs : [],
    canManage: data?.canManage === true,
  };
}

export async function createEventFaq(eventId, faq) {
  const { data } = await axios.post(ENDPOINTS.EVENT_FAQS(eventId), faq);
  return data;
}

export async function updateEventFaq(eventId, faqId, faq) {
  const { data } = await axios.put(ENDPOINTS.EVENT_FAQ_BY_ID(eventId, faqId), faq);
  return data;
}

export async function deleteEventFaq(eventId, faqId) {
  const { data } = await axios.delete(ENDPOINTS.EVENT_FAQ_BY_ID(eventId, faqId));
  return data;
}
