import httpService from './httpService';
import { ENDPOINTS } from '~/utils/URL';

const errorMessage = (err, fallback) =>
  err?.response?.data?.error || err?.response?.data?.message || fallback;

/** Saved submissions (files + links) for one of the logged-in student's tasks, newest first. */
export const fetchTaskUploads = async taskId => {
  try {
    const { data } = await httpService.get(ENDPOINTS.STUDENT_TASK_UPLOADS(taskId));
    return Array.isArray(data?.uploads) ? data.uploads : [];
  } catch (err) {
    throw new Error(errorMessage(err, 'Failed to load uploaded documents.'));
  }
};

/** Upload one file to a task. Returns the saved upload record from the server. */
export const uploadTaskFile = async (taskId, file, onProgress) => {
  const formData = new FormData();
  formData.append('file', file);
  try {
    const { data } = await httpService.post(ENDPOINTS.STUDENT_TASK_UPLOAD(taskId), formData, {
      headers: { 'Content-Type': undefined },
      onUploadProgress: evt => {
        if (onProgress && evt.total) onProgress(Math.round((evt.loaded / evt.total) * 100));
      },
    });
    return data.upload;
  } catch (err) {
    throw new Error(errorMessage(err, `Failed to upload ${file.name}.`));
  }
};

/** Submit a link (with the student's comment) to a task. Returns the saved upload record. */
export const uploadTaskLink = async (taskId, url, comment) => {
  try {
    const { data } = await httpService.post(ENDPOINTS.STUDENT_TASK_UPLOAD(taskId), {
      url,
      comment,
    });
    return data.upload;
  } catch (err) {
    throw new Error(errorMessage(err, 'Failed to submit link.'));
  }
};

export const downloadLocalTaskFile = async (taskId, fileId, name) => {
  const { data } = await httpService.get(
    `${ENDPOINTS.STUDENT_TASK_UPLOADS(taskId)}/${encodeURIComponent(fileId)}`,
    { responseType: 'blob' },
  );
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(data);
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 60000);
};
