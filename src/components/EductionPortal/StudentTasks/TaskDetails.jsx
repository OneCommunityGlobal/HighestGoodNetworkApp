import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import moment from 'moment';
import httpService from '../../../services/httpService';
import { ENDPOINTS } from '../../../utils/URL';
import {
  getStudentTaskComments,
  postTaskComment,
  deleteTaskComment,
} from '../../../services/educationService';
import CommentBox from '../Tasks/CommentBox';
import CommentList from '../Tasks/CommentList';
import styles from './TaskDetails.module.css';

const TASKS_PATH = '/educationportal/student/tasks';

const STATUS_LABELS = {
  assigned: 'Assigned',
  in_progress: 'In progress',
  completed: 'Completed',
  graded: 'Graded',
};

const isDone = status => status === 'completed' || status === 'graded';

const formatDate = date => (date ? moment(date).format('MMM D, YYYY') : 'Not set');

const getTaskProgress = task => {
  if (isDone(task.status)) return 100;
  if (!task.suggestedTotalHours) return 0;
  return Math.min(100, Math.round(((task.loggedHours || 0) / task.suggestedTotalHours) * 100));
};

function ProgressRow({ label, value }) {
  return (
    <div className={styles.progressRow}>
      <div className={styles.progressLabel}>
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <progress className={styles.progressBar} max="100" value={value} aria-label={label} />
    </div>
  );
}

function TaskContent({ task, lessonPlanTasks }) {
  const doneCount = lessonPlanTasks.filter(item => isDone(item.status)).length;
  const planProgress = lessonPlanTasks.length
    ? Math.round((doneCount / lessonPlanTasks.length) * 100)
    : 0;
  const subjects = [...new Set(task.atoms.map(atom => atom.subjectId?.name).filter(Boolean))];

  return (
    <>
      <header className={styles.header}>
        <h2 className={styles.title}>{task.name}</h2>
        <p className={styles.muted}>
          {[task.lessonPlan?.title, ...subjects].filter(Boolean).join(' / ')}
        </p>
      </header>

      <div className={styles.grid}>
        <section className={styles.card}>
          <h3 className={styles.cardTitle}>Details</h3>
          <dl className={styles.details}>
            <dt>Status</dt>
            <dd>{STATUS_LABELS[task.status] ?? task.status}</dd>
            <dt>Type</dt>
            <dd className={styles.capitalize}>{task.type}</dd>
            <dt>Due</dt>
            <dd>{formatDate(task.dueAt)}</dd>
            <dt>Hours logged</dt>
            <dd>
              {task.loggedHours || 0} of {task.suggestedTotalHours || 0}
            </dd>
            {task.status === 'graded' && (
              <>
                <dt>Grade</dt>
                <dd>{task.grade}</dd>
              </>
            )}
          </dl>
          {task.feedback && <p>Feedback: {task.feedback}</p>}
          {task.lessonPlan?.description && <p>{task.lessonPlan.description}</p>}
        </section>

        <section className={styles.card}>
          <h3 className={styles.cardTitle}>Progress</h3>
          <ProgressRow label="Overall Lesson Plan" value={planProgress} />
          <ProgressRow label="This Task" value={getTaskProgress(task)} />
        </section>

        {task.atoms.length > 0 && (
          <section className={styles.card}>
            <h3 className={styles.cardTitle}>Learning topics</h3>
            <ul className={styles.list}>
              {task.atoms.map(atom => (
                <li key={atom._id}>
                  <strong>{atom.name}</strong>
                  {atom.description && <p className={styles.muted}>{atom.description}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {lessonPlanTasks.length > 0 && (
          <section className={styles.card}>
            <h3 className={styles.cardTitle}>Tasks in this lesson plan</h3>
            <ul className={styles.list}>
              {lessonPlanTasks.map(item => (
                <li key={item._id} className={styles.listRow}>
                  {item._id === task._id ? (
                    <strong>{item.name}</strong>
                  ) : (
                    <Link className={styles.link} to={`${TASKS_PATH}/${item._id}`}>
                      {item.name}
                    </Link>
                  )}
                  <span className={styles.muted}>{STATUS_LABELS[item.status] ?? item.status}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

function TaskComments({ taskId }) {
  const currentUserId = useSelector(state => state.auth?.user?.userid) || null;
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadComments = useCallback(
    () =>
      getStudentTaskComments(taskId)
        .then(data => {
          setComments(
            data.map(comment => ({
              id: comment.commentId,
              content: comment.commentText,
              author: comment.userId === currentUserId ? 'You' : comment.userId,
              userId: comment.userId,
              createdAt: new Date(comment.created_at),
            })),
          );
          setError('');
        })
        .catch(err => setError(err?.message || 'Failed to load comments.'))
        .finally(() => setLoading(false)),
    [taskId, currentUserId],
  );

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const handleSubmit = async content => {
    try {
      await postTaskComment(taskId, content);
      await loadComments();
      return true;
    } catch (err) {
      setError(err?.message || 'Failed to post comment.');
      // Returning false tells CommentBox to keep the text so the user can retry
      return false;
    }
  };

  const handleDelete = async commentId => {
    try {
      await deleteTaskComment(taskId, commentId);
      await loadComments();
    } catch (err) {
      setError(err?.message || 'Failed to delete comment.');
    }
  };

  return (
    <section className={styles.commentsSection}>
      {error && (
        <p className={styles.commentError} role="alert">
          {error}
        </p>
      )}
      <CommentBox onSubmit={handleSubmit} />
      <CommentList
        comments={comments}
        loading={loading}
        onDeleteComment={handleDelete}
        currentUserId={currentUserId}
      />
    </section>
  );
}

function TaskDetails() {
  const { id } = useParams();
  const darkMode = useSelector(state => state.theme?.darkMode);
  const [result, setResult] = useState({ id: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    httpService
      .get(ENDPOINTS.STUDENT_TASK_BY_ID(id))
      .then(response => {
        if (!cancelled) setResult({ id, data: response.data });
      })
      .catch(error => {
        if (cancelled) return;
        // The API answers 400 for an id that is not a valid task id
        const notFound = [400, 404].includes(error?.response?.status);
        setResult({ id, notFound, failed: !notFound });
      });
    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  const retry = useCallback(() => {
    setResult({ id: null });
    setAttempt(count => count + 1);
  }, []);

  const renderBody = () => {
    if (result.id !== id) return <output className={styles.message}>Loading task...</output>;
    if (result.notFound) return <p className={styles.message}>Task not found.</p>;
    if (result.failed) {
      return (
        <div className={styles.message} role="alert">
          <p>Unable to load this task.</p>
          <button type="button" className={styles.retryButton} onClick={retry}>
            Retry
          </button>
        </div>
      );
    }
    return (
      <>
        <TaskContent task={result.data.task} lessonPlanTasks={result.data.lessonPlanTasks} />
        {/* Keyed so an unsent comment never carries over to another task */}
        <TaskComments key={id} taskId={id} />
      </>
    );
  };

  return (
    <div className={`${styles.page} ${darkMode ? styles.pageDark : ''}`}>
      <Link className={styles.link} to={TASKS_PATH}>
        Back to tasks
      </Link>
      {renderBody()}
    </div>
  );
}

export default TaskDetails;
