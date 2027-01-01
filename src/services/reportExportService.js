import httpService from './httpService';
import { ENDPOINTS } from '../utils/URL';

export const getExportClasses = async () => {
  const classes = [];
  const seenCursors = new Set();
  let cursor;
  do {
    // Use the shared authenticated client and LessonPlan endpoint, not BrowsableLessonPlan IDs.
    // Each request depends on the previous cursor; publish options only after every page succeeds.
    // eslint-disable-next-line no-await-in-loop
    const { data } = await httpService.get(ENDPOINTS.EDUCATOR_LESSON_PLANS(), {
      params: { limit: 50, ...(cursor ? { cursor } : {}) },
    });
    if (
      !Array.isArray(data?.items) ||
      (data.nextCursor !== null &&
        (typeof data.nextCursor !== 'string' || !/^[a-f\d]{24}$/i.test(data.nextCursor)))
    ) {
      throw new Error('Invalid lesson plan response');
    }
    classes.push(
      ...data.items.map(plan => {
        if (typeof plan?._id !== 'string' || !/^[a-f\d]{24}$/i.test(plan._id)) {
          throw new Error('Invalid lesson plan ID');
        }
        return { id: plan._id, displayName: plan.title || 'Unnamed class' };
      }),
    );
    cursor = data.nextCursor;
    // Reject a broken pagination cycle instead of hanging or exposing an incomplete list.
    if (cursor && seenCursors.has(cursor)) throw new Error('Repeated lesson plan cursor');
    seenCursors.add(cursor);
  } while (cursor);
  return classes;
};
