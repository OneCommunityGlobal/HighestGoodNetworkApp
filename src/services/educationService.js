import axios from 'axios';
import { ENDPOINTS } from '../utils/URL';

/**
 * Get student progress data for educator view with molecules visualization
 * @param {string} studentId - The student's user profile ID
 * @returns {Promise} Response containing completed, in-progress, and unearned atoms
 */
export const getEducatorStudentProgress = async studentId => {
  try {
    const response = await axios.get(ENDPOINTS.PROGRESS_EDUCATOR_STUDENT(studentId));
    return response.data;
  } catch (error) {
    if (error.response && error.response.status === 401) {
      const authError = new Error('Unauthorized');
      authError.status = 401;
      throw authError;
    }
    throw new Error('Failed to fetch student progress data');
  }
};

/**
 * Get all education tasks for a student
 * @param {string} studentId - The student's user profile ID
 * @returns {Promise} Response containing student's tasks
 */
export const getStudentTasks = async studentId => {
  try {
    const response = await axios.get(ENDPOINTS.EDUCATION_TASKS_BY_STUDENT(studentId));
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch student tasks');
  }
};

/**
 * Update education task status
 * @param {string} taskId - The task ID
 * @param {string} status - New status (assigned, in_progress, completed, graded)
 * @returns {Promise} Response containing updated task
 */
export const updateTaskStatus = async (taskId, status) => {
  try {
    const response = await axios.patch(ENDPOINTS.EDUCATION_TASK_STATUS(taskId), { status });
    return response.data;
  } catch (error) {
    throw new Error('Failed to update task status');
  }
};

/**
 * Submit task uploads
 * @param {string} taskId - The task ID
 * @param {Array<string>} uploadUrls - Array of upload URLs
 * @returns {Promise} Response containing updated task
 */
export const submitTaskUploads = async (taskId, uploadUrls) => {
  try {
    const response = await axios.patch(ENDPOINTS.EDUCATION_TASK(taskId), {
      uploadUrls,
      status: 'completed',
    });
    return response.data;
  } catch (error) {
    throw new Error('Failed to submit task uploads');
  }
};

/**
 * Get all comments a student has posted on a task (student's own view)
 * @param {string} taskId
 */
export const getStudentTaskComments = async taskId => {
  try {
    const response = await axios.get(ENDPOINTS.TASK_COMMENTS_STUDENT(taskId));
    return response.data;
  } catch (error) {
    throw new Error(error?.response?.data?.message || 'Failed to fetch task comments', {
      cause: error,
    });
  }
};

/**
 * Get all student comments on a task (educator's aggregated view)
 * @param {string} taskId
 */
export const getEducatorTaskComments = async taskId => {
  try {
    const response = await axios.get(ENDPOINTS.TASK_COMMENTS_EDUCATOR(taskId));
    return response.data;
  } catch (error) {
    throw new Error(error?.response?.data?.message || 'Failed to fetch task comments', {
      cause: error,
    });
  }
};

/**
 * Post a new comment on a task (student only)
 * @param {string} taskId
 * @param {string} commentText
 */
export const postTaskComment = async (taskId, commentText) => {
  try {
    const response = await axios.post(ENDPOINTS.TASK_COMMENTS_STUDENT(taskId), { commentText });
    return response.data;
  } catch (error) {
    throw new Error(error?.response?.data?.message || 'Failed to post comment', { cause: error });
  }
};

/**
 * Soft-delete a comment (student, own comment only)
 * @param {string} taskId
 * @param {string} commentId
 */
export const deleteTaskComment = async (taskId, commentId) => {
  try {
    const response = await axios.delete(ENDPOINTS.TASK_COMMENT_DELETE(taskId, commentId));
    return response.data;
  } catch (error) {
    throw new Error(error?.response?.data?.message || 'Failed to delete comment', { cause: error });
  }
};
