import { toast } from 'react-toastify';
import * as types from '../constants/studentTasks';
import { ENDPOINTS } from '~/utils/URL';
import { mockTasks } from '../components/EductionPortal/StudentDashboard/mockData';
import httpService from '../services/httpService';

/**
 * Set a flag that fetching Student Tasks
 */
export const setStudentTasksStart = () => {
  return {
    type: types.FETCH_STUDENT_TASKS_START,
  };
};

/**
 * Set Student Tasks in store
 * @param payload : Student Task []
 */
export const setStudentTasks = (taskItems) => {
  return {
    type: types.RECEIVE_STUDENT_TASKS,
    taskItems,
  };
};

/**
 * Error when fetching student tasks
 * @param payload : error status code
 */
export const setStudentTasksError = (err) => {
  return {
    type: types.FETCH_STUDENT_TASKS_ERROR,
    err,
  };
};

/**
 * Update a specific student task
 */
export const updateStudentTask = (taskId, updatedTask) => {
  return {
    type: types.UPDATE_STUDENT_TASK,
    taskId,
    updatedTask,
  };
};

/**
 * Transform a single task to flat format
 * @param {Object} task - The task object
 * @param {Object} subjectData - The subject data containing subject info
 * @param {string} subjectKey - The subject key
 * @returns {Object} Transformed task in flat format
 */
const transformTaskToFlatFormat = (task, subjectData, subjectKey) => {
  const status =
    typeof task.status === 'string'
      ? task.status.trim().toLowerCase().replace(/\s+/g, '_') || 'assigned'
      : 'assigned';

  return {
    id: task._id,
    course_name: subjectData.subject?.name || subjectKey || 'Unknown Subject',
    subtitle: (typeof task.name === 'string' ? task.name.trim() : '') || task.lessonPlan?.title || task.atom?.name || 'No Description',
    task_type: task.type || null,
    logged_hours: task.loggedHours || 0,
    suggested_total_hours: task.suggestedTotalHours ?? null,
    last_logged_date: task.completedAt || task.assignedAt,
    created_at: task.assignedAt,
    is_completed: status === 'completed' || status === 'graded',
    has_upload: task.uploadUrls && task.uploadUrls.length > 0,
    has_comments: task.feedback && task.feedback.length > 0,
    status,
    _id: task._id,
    grade: task.grade,
    feedback: task.feedback,
    dueAt: task.dueAt,
    lessonPlan: task.lessonPlan,
    subject: task.subject,
    atom: task.atom,
    color_level: task.color_level,
    difficulty_level: task.difficulty_level,
    activity_group: task.activity_group,
  };
};

/**
 * Flatten grouped tasks structure to individual tasks array
 * @param {Object} groupedTasks - The grouped tasks from API response
 * @returns {Array} Array of flattened, deduplicated tasks
 */
const flattenGroupedTasks = (groupedTasks) => {
  const taskMap = new Map();

  Object.entries(groupedTasks).forEach(([subjectKey, subjectData]) => {
    Object.values(subjectData.colorLevels).forEach(colorLevel => {
      Object.values(colorLevel.activityGroups).forEach(activityGroup => {
        activityGroup.tasks.forEach(task => {
          if (!taskMap.has(task._id)) {
            const transformedTask = transformTaskToFlatFormat(task, subjectData, subjectKey);
            taskMap.set(task._id, transformedTask);
          }
        });
      });
    });
  });

  const flattenedTasks = Array.from(taskMap.values());

  const uniqueTasks = flattenedTasks.filter((task, index, self) =>
    index === self.findIndex(t => t._id === task._id)
  );

  return uniqueTasks;
};

/**
 * Fetch tasks from the primary API endpoint
 * @returns {Promise<Array>} Array of flattened tasks
 */
export const fetchTasksFromPrimaryEndpoint = async () => {

  const response = await httpService.get(ENDPOINTS.STUDENT_TASKS());

  // The API returns grouped tasks, we need to flatten them for our UI
  const groupedTasks = response.data.tasks;
  const uniqueTasks = flattenGroupedTasks(groupedTasks);

  return uniqueTasks;
};

/**
 * Handle API error and fall back to demo data
 * @param {Error} apiError - The caught API error
 * @param {Function} dispatch - Redux dispatch function
 * @returns {Array} Mock tasks for demo purposes
 */
const handleApiError = (apiError, dispatch) => {
  return mockTasks;
};

/**
 * Fetch all student tasks for the logged-in user
 */
export const fetchStudentTasks = () => {
  return async (dispatch, getState) => {
    dispatch(setStudentTasksStart());

    try {
      let tasks = [];
      try {
        tasks = await fetchTasksFromPrimaryEndpoint();
      } catch (apiError) {
        tasks = handleApiError(apiError, dispatch);
      }

      // Fall back to mock data if API returned nothing
      if (!tasks || tasks.length === 0) {
        toast.info('Using demo data. Student tasks API is not yet available.');
        dispatch(setStudentTasks(mockTasks));
      } else {
        dispatch(setStudentTasks(tasks));
      }
    } catch (err) {
      dispatch(setStudentTasksError(err.message || 'Failed to fetch student tasks'));
      toast.error('Failed to fetch student tasks. Please try again later.');
    }
  };
};

/**
 * Validate if a task can be marked as completed
 * @param {Object} task - The task to validate
 * @returns {Object} Validation result with valid flag and optional error message
 */
const validateTaskCompletion = (task) => {
  if (task.is_completed) {
    return { valid: false, errorMessage: 'Task is already completed' };
  }

  if (task.task_type !== 'read') {
    return { valid: false, errorMessage: 'Only read tasks can be marked as complete manually' };
  }

  if (!Number.isFinite(task.suggested_total_hours) || task.suggested_total_hours <= 0) {
    return { valid: false, errorMessage: 'Task suggested hours are missing or invalid' };
  }

  if (task.logged_hours < task.suggested_total_hours) {
    return {
      valid: false,
      errorMessage: `Insufficient hours logged. Required: ${task.suggested_total_hours}, Logged: ${task.logged_hours}`
    };
  }

  return { valid: true };
};

/**
 * Call the mark-complete API endpoint
 * @param {string} taskId - The task ID
 * @param {string} userId - The user ID
 * @returns {Promise<void>}
 */
const callMarkCompleteAPI = async (taskId, userId) => {
  await httpService.post(`${ENDPOINTS.APIEndpoint()}/education-tasks/student/mark-complete`, {
    taskId: taskId,
    studentId: userId,
    requestor: {
      requestorId: userId
    }
  });
};

/**
 * Mark a student task as done
 */
export const markStudentTaskAsDone = (taskId) => {
  return async (dispatch, getState) => {
    try {
      const state = getState();
      const task = state.studentTasks.taskItems.find(t => t.id === taskId);

      if (!task) {
        throw new Error('Task not found');
      }

      const validation = validateTaskCompletion(task);
      if (!validation.valid) {
        if (task.is_completed) {
          toast.warning(validation.errorMessage);
        } else {
          toast.error(validation.errorMessage);
        }
        return;
      }

      try {
        await callMarkCompleteAPI(taskId, state.auth.user.userid);

        dispatch(updateStudentTask(taskId, {
          ...task,
          is_completed: true,
          status: 'completed'
        }));

        toast.success('Task marked as completed successfully!');
      } catch (apiError) {
        const errorMessage = apiError.response?.data?.error || apiError.message || 'Failed to mark task as complete';
        toast.error(`Error: ${errorMessage}`);
      }
    } catch (err) {
      toast.error('Failed to mark task as done. Please try again.');
    }
  };
};

/**
 * Log hours against a student task.
 * @param {string} taskId - The task ID
 * @param {number} hours  - Hours to add (positive number)
 */
export const logStudentTaskHours = (taskId, hours) => {
  return async (dispatch, getState) => {
    try {
      const state = getState();
      const userId = state.auth.user.userid;

      const response = await httpService.post(ENDPOINTS.STUDENT_TASK_LOG_HOURS(taskId), {
        hours,
        requestor: { requestorId: userId },
      });

      const { loggedHours, suggestedTotalHours, status, canMarkDone } = response.data;

      dispatch({
        type: types.LOG_STUDENT_TASK_HOURS,
        taskId,
        loggedHours,
        suggestedTotalHours,
        status,
        canMarkDone,
      });

      toast.success(`${hours} hour(s) logged successfully!`);
      return true;
    } catch (error) {
      const msg = error.response?.data?.error || 'Failed to log hours. Please try again.';
      toast.error(msg);
      return false;
    }
  };
};

/** Upload a write-task submission, then refresh without falling back to demo tasks. */
export const uploadStudentTaskFile = (taskId, file) => async dispatch => {
  let data;
  try {
    const formData = new FormData();
    formData.append('file', file);
    const response = await httpService.post(`${ENDPOINTS.STUDENT_TASKS()}/${taskId}/upload`, formData, {
      headers: { 'Content-Type': undefined },
    });
    data = response.data;
  } catch (error) {
    const message = error.response?.data?.error || error.response?.data?.message || 'Upload failed. Please try again.';
    toast.error(message);
    return { success: false, error: message };
  }

  dispatch(updateStudentTask(taskId, {
    status: data.status,
    is_completed: data.status === 'completed' || data.status === 'graded',
    logged_hours: data.loggedHours,
    suggested_total_hours: data.suggestedTotalHours,
    has_upload: true,
    last_logged_date: data.completedAt,
  }));
  toast.success('Submission uploaded successfully!');
  try {
    dispatch(setStudentTasks(await fetchTasksFromPrimaryEndpoint()));
  } catch {
    toast.warning('Upload succeeded, but task refresh failed. Showing the saved completion.');
  }
  return { success: true };
};
