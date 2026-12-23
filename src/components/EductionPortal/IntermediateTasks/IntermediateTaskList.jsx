import React, { useState, useEffect } from 'react';
import { Container, Button, Modal, ModalHeader, ModalBody, ModalFooter } from 'reactstrap';
import { useSelector, useDispatch } from 'react-redux';
import { toast } from 'react-toastify';
import styles from './IntermediateTaskList.module.css';
import IntermediateTaskForm from './IntermediateTaskForm';
import {
  DEMO_TASK_MESSAGE,
  isDemoTaskId,
  fetchIntermediateTasks,
  createIntermediateTask,
  updateIntermediateTask,
  deleteIntermediateTask,
  markIntermediateTaskAsDone,
} from '~/actions/intermediateTasks';
import { fetchStudentTasks } from '~/actions/studentTasks';

const IntermediateTaskList = () => {
  const dispatch = useDispatch();
  const authUser = useSelector(state => state.auth.user);
  const { taskItems: parentTasks, fetching, error: tasksError } = useSelector(
    state => state.studentTasks,
  );
  const darkMode = useSelector(state => state.theme.darkMode);

  const [expandedTasks, setExpandedTasks] = useState({});
  const [intermediateTasks, setIntermediateTasks] = useState({});
  const [loadingTasks, setLoadingTasks] = useState({});
  const [failedTasks, setFailedTasks] = useState({});
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [selectedParentTaskId, setSelectedParentTaskId] = useState(null);
  const [isEducator, setIsEducator] = useState(false);
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, task: null, parentTaskId: null });

  // Check if user is educator (you may need to adjust this based on your role system)
  useEffect(() => {
    // Check user role - adjust based on your role system
    const userRole = authUser?.role;
    setIsEducator(userRole === 'Administrator' || userRole === 'Owner' || userRole === 'Manager');
  }, [authUser]);

  // Fetch parent tasks on mount
  useEffect(() => {
    dispatch(fetchStudentTasks());
  }, [dispatch]);

  // Load sub-tasks for a parent task. Failures are recorded so they are not shown as an empty list.
  const loadSubTasks = async taskId => {
    setLoadingTasks(prev => ({ ...prev, [taskId]: true }));
    setFailedTasks(prev => ({ ...prev, [taskId]: false }));
    try {
      const tasks = await dispatch(fetchIntermediateTasks(taskId));
      setIntermediateTasks(prev => ({ ...prev, [taskId]: tasks || [] }));
    } catch (error) {
      // The action already notifies the user
      setFailedTasks(prev => ({ ...prev, [taskId]: true }));
    } finally {
      setLoadingTasks(prev => ({ ...prev, [taskId]: false }));
    }
  };

  // Toggle expand/collapse for a task
  const toggleTask = taskId => {
    const isExpanded = expandedTasks[taskId];
    const needsLoad = !intermediateTasks[taskId] || failedTasks[taskId];

    if (!isExpanded && needsLoad && !isDemoTaskId(taskId)) {
      loadSubTasks(taskId);
    }

    setExpandedTasks(prev => ({
      ...prev,
      [taskId]: !isExpanded,
    }));
  };

  // Handle add intermediate task
  const handleAddTask = parentTaskId => {
    setSelectedParentTaskId(parentTaskId);
    setEditingTask(null);
    setShowForm(true);
  };

  // Handle edit intermediate task
  const handleEditTask = (task, parentTaskId) => {
    setSelectedParentTaskId(parentTaskId);
    // Ensure task has id field for consistency
    const taskWithId = { ...task, id: task.id || task._id };
    setEditingTask(taskWithId);
    setShowForm(true);
  };

  // Handle delete intermediate task - open confirmation modal
  const handleDeleteTask = (task, parentTaskId) => {
    setDeleteModal({ isOpen: true, task, parentTaskId });
  };

  // Confirm deletion
  const confirmDelete = async () => {
    const { task, parentTaskId } = deleteModal;
    try {
      const taskId = task.id || task._id;
      await dispatch(deleteIntermediateTask(taskId, parentTaskId));
      await loadSubTasks(parentTaskId);
      setDeleteModal({ isOpen: false, task: null, parentTaskId: null });
    } catch (error) {
      // Error is handled in the action
      setDeleteModal({ isOpen: false, task: null, parentTaskId: null });
    }
  };

  // Cancel deletion
  const cancelDelete = () => {
    setDeleteModal({ isOpen: false, task: null, parentTaskId: null });
  };

  // Handle mark as done (for students)
  const handleMarkAsDone = async (task, parentTaskId) => {
    try {
      const taskId = task.id || task._id;
      await dispatch(markIntermediateTaskAsDone(taskId));
      await loadSubTasks(parentTaskId);
    } catch (error) {
      // Error is handled in the action
    }
  };

  // Handle form submit
  const handleFormSubmit = async formData => {
    try {
      if (editingTask) {
        const taskId = editingTask.id || editingTask._id;
        await dispatch(
          updateIntermediateTask(taskId, {
            ...formData,
            parentTaskId: selectedParentTaskId,
          }),
        );
      } else {
        await dispatch(
          createIntermediateTask({
            ...formData,
            parentTaskId: selectedParentTaskId,
          }),
        );
      }

      // Close the form once saved, so a failed refresh cannot lead to a duplicate submission
      setShowForm(false);
      setEditingTask(null);
      setSelectedParentTaskId(null);

      await loadSubTasks(selectedParentTaskId);
    } catch (error) {
      // Error is handled in the action
    }
  };

  // Calculate progress for a parent task based on intermediate tasks
  const calculateProgress = parentTaskId => {
    const tasks = intermediateTasks[parentTaskId] || [];
    if (tasks.length === 0) return 0;
    const completedCount = tasks.filter(t => t.status === 'completed').length;
    return Math.round((completedCount / tasks.length) * 100);
  };

  const hasParentTasks = parentTasks?.length > 0;
  const hasTasksError = Boolean(tasksError) && tasksError !== 'none';

  // Shown in place of the task list when there is nothing to list
  const renderTasksPlaceholder = () => {
    if (hasTasksError) {
      return (
        <div className={styles.emptyState} role="alert">
          <p>Unable to load tasks. Please try again.</p>
          <Button color="primary" size="sm" onClick={() => dispatch(fetchStudentTasks())}>
            Retry
          </Button>
        </div>
      );
    }
    if (fetching) {
      return (
        <div className={styles.loadingState}>
          <div className={styles.spinner}></div>
          <p>Loading tasks...</p>
        </div>
      );
    }
    return (
      <div className={styles.emptyState}>
        <p>No tasks found. Tasks will appear here once assigned.</p>
      </div>
    );
  };

  // Shown in place of the sub-task list; returns null when the list should be displayed
  const renderSubTasksPlaceholder = (taskId, subTasks) => {
    if (isDemoTaskId(taskId)) {
      return (
        <div className={styles.emptySubTasks}>
          <p>{DEMO_TASK_MESSAGE}</p>
        </div>
      );
    }
    if (loadingTasks[taskId]) {
      return (
        <div className={styles.loadingState}>
          <div className={styles.spinner}></div>
          <p>Loading sub-tasks...</p>
        </div>
      );
    }
    if (failedTasks[taskId]) {
      return (
        <div className={styles.emptySubTasks} role="alert">
          <p>Unable to load sub-tasks. Please try again.</p>
          <Button color="primary" size="sm" onClick={() => loadSubTasks(taskId)}>
            Retry
          </Button>
        </div>
      );
    }
    if (subTasks.length === 0) {
      return (
        <div className={styles.emptySubTasks}>
          <p>No sub-tasks found. {isEducator && 'Click "Add Intermediate Task" to create one.'}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className={styles.dashboard}>
      <Container className={styles.mainContainer}>
        <div className={styles.header}>
          <h1 className={styles.title}>Intermediate Tasks</h1>
          <p className={styles.subtitle}>Manage sub-tasks for main tasks</p>
        </div>

        {showForm && (
          <IntermediateTaskForm
            task={editingTask}
            onSubmit={handleFormSubmit}
            onCancel={() => {
              setShowForm(false);
              setEditingTask(null);
              setSelectedParentTaskId(null);
            }}
          />
        )}

        <div className={styles.tasksSection}>
          {!hasParentTasks || hasTasksError
            ? renderTasksPlaceholder()
            : parentTasks.map(parentTask => {
                const isExpanded = expandedTasks[parentTask.id];
                const subTasks = intermediateTasks[parentTask.id] || [];
                const isDemoTask = isDemoTaskId(parentTask.id);
                const progress = calculateProgress(parentTask.id);

                return (
                  <div key={parentTask.id} className={styles.taskCard}>
                    <div className={styles.taskHeader}>
                      <div className={styles.taskHeaderContent}>
                        <h3 className={styles.taskTitle}>
                          {parentTask.course_name || parentTask.title}
                        </h3>
                        {parentTask.subtitle && (
                          <p className={styles.taskSubtitle}>{parentTask.subtitle}</p>
                        )}
                        <div className={styles.taskMeta}>
                          <span className={styles.taskStatus}>
                            Status: {parentTask.status || 'assigned'}
                          </span>
                          {subTasks.length > 0 && (
                            <span className={styles.progressInfo}>
                              Progress: {progress}% (
                              {subTasks.filter(t => t.status === 'completed').length}/
                              {subTasks.length} completed)
                            </span>
                          )}
                        </div>
                      </div>
                      <div className={styles.taskActions}>
                        {isEducator && (
                          <Button
                            color="primary"
                            size="sm"
                            onClick={() => handleAddTask(parentTask.id)}
                            className={styles.addButton}
                            disabled={isDemoTask}
                            title={isDemoTask ? DEMO_TASK_MESSAGE : undefined}
                          >
                            Add Intermediate Task
                          </Button>
                        )}
                        <button
                          className={`${styles.expandButton} ${isExpanded ? styles.expanded : ''}`}
                          onClick={() => toggleTask(parentTask.id)}
                          aria-label={isExpanded ? 'Collapse' : 'Expand'}
                        >
                          <svg
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <polyline points="6 9 12 15 18 9" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className={styles.subTasksContainer}>
                        {renderSubTasksPlaceholder(parentTask.id, subTasks) || (
                          <div className={styles.subTasksList}>
                            {subTasks.map(subTask => (
                              <div key={subTask.id || subTask._id} className={styles.subTaskItem}>
                                <div className={styles.subTaskContent}>
                                  <h4 className={styles.subTaskTitle}>{subTask.title}</h4>
                                  {subTask.description && (
                                    <p className={styles.subTaskDescription}>
                                      {subTask.description}
                                    </p>
                                  )}
                                  <div className={styles.subTaskMeta}>
                                    <span className={styles.subTaskHours}>
                                      Expected: {subTask.expected_hours || 0}h
                                    </span>
                                    {subTask.due_date && (
                                      <span className={styles.subTaskDueDate}>
                                        Due: {new Date(subTask.due_date).toLocaleDateString()}
                                      </span>
                                    )}
                                    <span
                                      className={`${styles.subTaskStatus} ${
                                        styles[`status${subTask.status}`]
                                      }`}
                                    >
                                      {subTask.status || 'pending'}
                                    </span>
                                  </div>
                                </div>
                                <div className={styles.subTaskActions}>
                                  {isEducator && (
                                    <>
                                      <button
                                        className={styles.editButton}
                                        onClick={() => handleEditTask(subTask, parentTask.id)}
                                        title="Edit"
                                      >
                                        <svg
                                          width="16"
                                          height="16"
                                          viewBox="0 0 24 24"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="2"
                                        >
                                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                        </svg>
                                      </button>
                                      <button
                                        className={styles.deleteButton}
                                        onClick={() => handleDeleteTask(subTask, parentTask.id)}
                                        title="Delete"
                                      >
                                        <svg
                                          width="16"
                                          height="16"
                                          viewBox="0 0 24 24"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="2"
                                        >
                                          <polyline points="3 6 5 6 21 6" />
                                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                        </svg>
                                      </button>
                                    </>
                                  )}
                                  {!isEducator && subTask.status !== 'completed' && (
                                    <button
                                      className={styles.markDoneButton}
                                      onClick={() => handleMarkAsDone(subTask, parentTask.id)}
                                      title="Mark as Done"
                                    >
                                      Mark as Done
                                    </button>
                                  )}
                                  {!isEducator && subTask.status === 'completed' && (
                                    <span className={styles.completedBadge}>Completed</span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
        </div>

        {/* Delete Confirmation Modal */}
        <Modal isOpen={deleteModal.isOpen} toggle={cancelDelete} className={styles.itModal}>
          <ModalHeader toggle={cancelDelete}>Confirm Deletion</ModalHeader>
          <ModalBody>
            <p>Are you sure you want to delete this sub-task?</p>
            {deleteModal.task && (
              <p>
                <strong>{deleteModal.task.title}</strong>
              </p>
            )}
            <p className="text-muted">This action cannot be undone.</p>
          </ModalBody>
          <ModalFooter>
            <Button color="secondary" onClick={cancelDelete}>
              Cancel
            </Button>
            <Button color="danger" onClick={confirmDelete}>
              Delete
            </Button>
          </ModalFooter>
        </Modal>
      </Container>
    </div>
  );
};

export default IntermediateTaskList;
