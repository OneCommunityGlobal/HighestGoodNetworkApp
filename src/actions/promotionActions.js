import axios from 'axios';
import { ENDPOINTS } from '../utils/URL';

export const getPromotionEligibility = async (requestor, groupKey) => {
  const payload = groupKey ? { requestor, groupKey } : { requestor };
  const res = await axios.post(ENDPOINTS.PROMOTION_ELIGIBILITY, payload);
  return res.data;
};

export const getReviewerGroups = async requestor => {
  const res = await axios.post(ENDPOINTS.REVIEWER_GROUPS, { requestor });
  return res.data;
};

export const getPromotionPending = async requestor => {
  const res = await axios.post(ENDPOINTS.PROMOTION_PENDING, { requestor });
  return res.data;
};

export const postPromotionEligibility = async (memberIds, requestor) => {
  const res = await axios.post(ENDPOINTS.PROMOTE_MEMBERS, {
    memberIds,
    requestor,
  });
  return res.data;
};
