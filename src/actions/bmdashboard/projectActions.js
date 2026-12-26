import axios from 'axios';

import { ENDPOINTS } from '~/utils/URL';
import GET_BM_PROJECTS from '../../constants/bmdashboard/projectConstants';
import { GET_ERRORS } from '../../constants/errors';

export const setProjects = payload => {
  return {
    type: GET_BM_PROJECTS,
    payload,
  };
};

export const setErrors = payload => {
  return {
    type: GET_ERRORS,
    payload,
  };
};

export const fetchBMProjects = () => {
  return async dispatch => {
    try {
      const { data } = await axios.get(ENDPOINTS.BM_PROJECTS);
      dispatch(setProjects(data));
      return true;
    } catch (err) {
      dispatch(setErrors(err));
      return false;
    }
  };
};

export const getProjectGlobalDistribution = async (payload) => {
  const url = ENDPOINTS.PROJECT_GLOBAL_DISTRIBUTION

  const res = await axios.get(url, {params: payload});
  
  return res.data
  };
