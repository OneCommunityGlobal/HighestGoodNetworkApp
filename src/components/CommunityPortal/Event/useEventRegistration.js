import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  cancelEventRegistration,
  getCommunityEvent,
  joinWaitlist,
  leaveWaitlist,
  registerForEvent,
} from '~/actions/eventActions';

const operations = {
  register: registerForEvent,
  cancel: cancelEventRegistration,
  join: joinWaitlist,
  leave: leaveWaitlist,
};

export const eventRequestError = (error, fallback) =>
  error.response?.data?.error || error.response?.data?.message || fallback;

const readEvent = async (eventId, signal) => {
  const { data } = await getCommunityEvent(eventId, signal);
  if (data?._id !== eventId) throw new Error('Event response did not match the selected event');
  return data;
};

export default function useEventRegistration(eventId, onEventUpdated) {
  const userId = useSelector(state => state.auth?.user?.userid);
  const [state, setState] = useState({});
  const requestRef = useRef(null);

  useEffect(() => {
    if (!eventId) return undefined;
    const controller = new AbortController();
    const session = { eventId, userId, controller, pending: false };
    requestRef.current = session;
    setState({ eventId, userId });

    readEvent(eventId, controller.signal)
      .then(event => {
        if (!controller.signal.aborted) setState({ eventId, userId, event });
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setState({
            eventId,
            userId,
            loadError: eventRequestError(error, 'Could not load event details. Please try again.'),
          });
        }
      });

    return () => controller.abort();
  }, [eventId, userId]);

  const changeRegistration = async operation => {
    const session = requestRef.current;
    if (
      !userId ||
      !session ||
      session.eventId !== eventId ||
      session.userId !== userId ||
      session.pending
    ) {
      return;
    }
    session.pending = true;
    const { signal } = session.controller;
    setState(previous => ({ ...previous, pending: operation, actionError: null }));
    try {
      const { data } = await operations[operation](eventId, userId);
      const event = data?.event ?? data;
      if (event?._id !== eventId || (operation === 'register' && !event.isRegistered)) {
        throw new Error('Registration response did not confirm the requested change');
      }
      if (!signal.aborted) {
        onEventUpdated?.(event);
        setState({
          eventId,
          userId,
          event,
          confirmation: operation === 'register' ? event : null,
        });
      }
    } catch (error) {
      if (!signal.aborted) {
        const actionError = eventRequestError(
          error,
          'Could not update registration. Please try again.',
        );
        setState(previous => ({ ...previous, actionError }));
        // A stale seat count or a lost mutation response can be recovered with a fresh read.
        const event = await readEvent(eventId, signal).catch(() => null);
        if (event && !signal.aborted) {
          onEventUpdated?.(event);
          setState(previous => ({ ...previous, event }));
        }
      }
    } finally {
      session.pending = false;
      if (!signal.aborted) setState(previous => ({ ...previous, pending: null }));
    }
  };

  const current = state.eventId === eventId && state.userId === userId ? state : {};
  return {
    ...current,
    userId,
    changeRegistration,
    dismissConfirmation: () => setState(previous => ({ ...previous, confirmation: null })),
  };
}
