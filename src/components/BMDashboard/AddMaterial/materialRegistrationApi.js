import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';

const associationUrl = id =>
  `${ENDPOINTS.APIEndpoint()}/bm/material-suppliers/${encodeURIComponent(id)}`;

export const registerProjectMaterial = async (projectId, payload, key) => {
  const { data } = await axios.post(
    `${ENDPOINTS.BM_PROJECTS}/${encodeURIComponent(projectId)}/materials`,
    payload,
    { headers: { 'Idempotency-Key': key } },
  );
  return data;
};

export const readMaterialSupplier = async id => (await axios.get(associationUrl(id))).data;

export const updateMaterialSku = async (id, payload) =>
  (await axios.patch(`${associationUrl(id)}/sku`, payload)).data;

export async function listRegistrationProjects() {
  const { data } = await axios.get(ENDPOINTS.BM_PROJECTS);
  return data.filter(
    project =>
      project?.isActive === true &&
      /^[a-f0-9]{24}$/i.test(project._id) &&
      typeof project.name === 'string' &&
      project.name.trim(),
  );
}

export function materialRequestError(error, operation) {
  const status = error.response?.status;
  const data = error.response?.data;
  const message = data?.message;
  switch (status) {
    case undefined:
      return 'Unable to reach the server. Check your connection and try again.';
    case 400:
      return message || 'Check the submitted information and try again.';
    case 401:
      return 'Your session has expired. Sign in and try again.';
    case 403:
      if (operation === 'register' && data?.code === 'PROJECT_ACCESS_DENIED') {
        return 'You do not have access to register materials in this project.';
      }
      return message || 'You do not have permission to perform this action.';
    case 404:
      return message || 'The requested material, supplier or project could not be found.';
    case 409:
      return message || 'The material or SKU conflicts with an existing record.';
    case 503:
      return 'Material inventory is temporarily unavailable. Try again later.';
    default:
      return message || 'The material request could not be completed. Try again.';
  }
}
