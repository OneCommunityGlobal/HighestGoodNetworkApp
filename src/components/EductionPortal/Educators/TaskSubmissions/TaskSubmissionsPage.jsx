import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { getGroups, getGroupMembers, normalizeMemberIds } from '~/services/studentGroupsService';
import SubmissionCard from './SubmissionCard';
import styles from './TaskSubmissionsPage.module.css';
import { FiChevronDown, FiChevronUp, FiChevronLeft, FiChevronRight } from 'react-icons/fi';

const isLateSubmission = sub => {
  const { submittedAt, dueAt } = sub;
  return (
    submittedAt &&
    dueAt &&
    !Number.isNaN(new Date(submittedAt).getTime()) &&
    !Number.isNaN(new Date(dueAt).getTime()) &&
    new Date(submittedAt) > new Date(dueAt)
  );
};

// Remembers which course/task/filter the educator had open so that navigating to a
// submission's review page and back (or hitting the browser back button) restores the
// same view instead of the page picking a fresh default on remount.
const VIEW_STATE_STORAGE_KEY = 'educatorTaskSubmissions:lastView';

const loadStoredViewState = () => {
  try {
    const raw = sessionStorage.getItem(VIEW_STATE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

function renderSubmissionContent({
  groupId,
  membersReady,
  membersFailed,
  membership,
  setMembersRetry,
  activeClassTasks,
  activeClassId,
  handleExpand,
  expandedTasks,
  handleKeyPress,
  darkMode,
}) {
  if (groupId && !membersReady) {
    if (membersFailed)
      return (
        <div className={styles.noData} role="alert">
          Could not load group members.{' '}
          <button
            type="button"
            className={styles.retryButton}
            onClick={() => setMembersRetry(value => value + 1)}
          >
            Retry members
          </button>
        </div>
      );
    return <output className={`${styles.noData} d-block`}>Loading group members…</output>;
  }
  if (groupId && membership.ids.size === 0) {
    return <div className={styles.noData}>This group has no members.</div>;
  }
  if (Object.keys(activeClassTasks).length === 0) {
    return (
      <div className={styles.noData}>
        <p>
          {activeClassId
            ? 'No tasks in this course match the current filter.'
            : 'No submissions match the current filter.'}
        </p>
      </div>
    );
  }
  return Object.entries(activeClassTasks).map(([taskName, subs]) => (
    <div key={taskName} className={styles.taskSection}>
      <div
        className={styles.sectionHeader}
        onClick={() => handleExpand(taskName)}
        role="button"
        tabIndex={0}
        aria-expanded={!!expandedTasks[taskName]}
        onKeyPress={e => handleKeyPress(e, taskName)}
      >
        <div className={styles.sectionInfo}>
          <h3>{taskName}</h3>
          {subs[0]?.dueAt && (
            <p className={styles.dueDate}>
              Due{' '}
              {new Date(subs[0].dueAt).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              })}{' '}
              at{' '}
              {new Date(subs[0].dueAt).toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              })}
            </p>
          )}
        </div>
        <div className={styles.sectionActions}>
          <span className={styles.submissionCount}>
            {subs.length} {subs.length === 1 ? 'submission' : 'submissions'}
          </span>
          <span className={styles.expandIcon}>
            {expandedTasks[taskName] ? <FiChevronUp /> : <FiChevronDown />}
          </span>
        </div>
      </div>
      {expandedTasks[taskName] && (
        <div className={styles.cardsGrid}>
          {subs.map(submission => (
            <SubmissionCard
              key={
                submission._id ||
                `${submission.studentEmail}-${submission.taskName}-${submission.submittedAt}`
              }
              submission={submission}
              darkMode={darkMode}
            />
          ))}
        </div>
      )}
    </div>
  ));
}

const TaskSubmissionsPage = () => {
  const darkMode = useSelector(state => state.theme.darkMode);
  const storedViewState = useRef(loadStoredViewState()).current;

  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [activeClassId, setActiveClassId] = useState(storedViewState?.activeClassId || '');
  const [filterStatus, setFilterStatus] = useState(storedViewState?.filterStatus || 'submissions');
  const [expandedTasks, setExpandedTasks] = useState(storedViewState?.expandedTasks || {});
  // Every course tab the educator has, independent of the current filter. Populated once
  // on mount from every status the UI can filter by, so a course is never missing from
  // the tab strip just because its tasks don't match whichever filter is selected.
  const [knownClasses, setKnownClasses] = useState(new Map());
  const isFirstLoad = useRef(true);
  const tabsContainerRef = useRef(null);

  const [groups, setGroups] = useState([]);
  const [groupsStatus, setGroupsStatus] = useState('loading');
  const [groupId, setGroupId] = useState(storedViewState?.groupId || '');
  const [membership, setMembership] = useState({ id: '', status: 'idle' });
  const [groupsRetry, setGroupsRetry] = useState(0);
  const [membersRetry, setMembersRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setGroupsStatus('loading');
    getGroups()
      .then(data => {
        if (!cancelled) {
          setGroups(data);
          setGroupId(current => (data.some(group => group.id === current) ? current : ''));
          setGroupsStatus('ready');
        }
      })
      .catch(() => {
        if (!cancelled) setGroupsStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [groupsRetry]);

  useEffect(() => {
    if (groupsStatus !== 'ready' || !groupId || !groups.some(group => group.id === groupId)) {
      return undefined;
    }
    let cancelled = false;
    setMembership({ id: groupId, status: 'loading' });
    getGroupMembers(groupId)
      .then(data => {
        if (!cancelled)
          setMembership({ id: groupId, status: 'ready', ids: new Set(normalizeMemberIds(data)) });
      })
      .catch(() => {
        if (!cancelled) setMembership({ id: groupId, status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [groupId, membersRetry, groupsStatus, groups]);

  const membersReady = membership.id === groupId && membership.status === 'ready';
  const membersFailed = membership.id === groupId && membership.status === 'error';

  const mergeKnownClasses = subs => {
    setKnownClasses(prevKnownClasses => {
      const nextKnownClasses = new Map(prevKnownClasses);
      subs.forEach(sub => {
        if (sub.lessonPlanId && !nextKnownClasses.has(sub.lessonPlanId)) {
          nextKnownClasses.set(
            sub.lessonPlanId,
            sub.lessonPlanTitle || `Class ${String(sub.lessonPlanId).slice(-6)}`,
          );
        }
      });
      return nextKnownClasses;
    });
  };

  useEffect(() => {
    const discoverAllClasses = async () => {
      const statuses = ['completed', 'assigned', 'graded'];
      const responses = await Promise.all(
        statuses.map(status =>
          axios
            .get(`${process.env.REACT_APP_APIENDPOINT}/educationportal/educator/task-submissions`, {
              params: { status },
            })
            .then(res => res.data || [])
            .catch(() => []),
        ),
      );
      mergeKnownClasses(responses.flat());
    };
    discoverAllClasses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const fetchSubmissions = async () => {
      try {
        if (isFirstLoad.current) {
          setLoading(true);
        } else {
          setRefreshing(true);
        }
        const params = (() => {
          if (filterStatus === 'pending_submissions') return { status: 'pending submissions' };
          if (filterStatus === 'graded') return { status: 'graded' };
          return {};
        })();
        const res = await axios.get(
          `${process.env.REACT_APP_APIENDPOINT}/educationportal/educator/task-submissions`,
          { params },
        );
        const rawSubmissions = res.data || [];
        const fetchedSubmissions =
          filterStatus === 'late' ? rawSubmissions.filter(isLateSubmission) : rawSubmissions;
        setSubmissions(fetchedSubmissions);

        const classTitleById = new Map();
        fetchedSubmissions.forEach(sub => {
          if (sub.lessonPlanId && !classTitleById.has(sub.lessonPlanId)) {
            classTitleById.set(
              sub.lessonPlanId,
              sub.lessonPlanTitle || `Class ${String(sub.lessonPlanId).slice(-6)}`,
            );
          }
        });
        const defaultClassId =
          [...classTitleById.keys()].sort((a, b) =>
            classTitleById.get(a).localeCompare(classTitleById.get(b)),
          )[0] || '';

        mergeKnownClasses(fetchedSubmissions);

        // Keep whatever course the user already has selected, even if this filter has
        // zero matches for it -- only pick a default course on the very first load.
        setActiveClassId(prevActiveClassId => prevActiveClassId || defaultClassId);

        setExpandedTasks(prevExpandedTasks => {
          const availableTaskNames = new Set(fetchedSubmissions.map(sub => sub.taskName));
          const preserved = Object.fromEntries(
            Object.entries(prevExpandedTasks).filter(([taskName]) =>
              availableTaskNames.has(taskName),
            ),
          );
          if (Object.keys(preserved).length > 0 || !isFirstLoad.current) {
            return preserved;
          }

          const firstTaskName = fetchedSubmissions.find(sub => sub.lessonPlanId === defaultClassId)
            ?.taskName;
          return firstTaskName ? { [firstTaskName]: true } : {};
        });
      } catch (err) {
        setError('Failed to load submissions. Please try again.');
      } finally {
        setLoading(false);
        setRefreshing(false);
        isFirstLoad.current = false;
      }
    };
    fetchSubmissions();
  }, [filterStatus]);

  // Fallback: if the current filter's own fetch found nothing to select a default from,
  // but other statuses discovered courses, select one as soon as any become known.
  useEffect(() => {
    if (activeClassId || knownClasses.size === 0) return;
    const firstKnownClassId = [...knownClasses.keys()].sort((a, b) =>
      knownClasses.get(a).localeCompare(knownClasses.get(b)),
    )[0];
    setActiveClassId(firstKnownClassId);
  }, [knownClasses, activeClassId]);

  const groupedData = useMemo(() => {
    const data = {};
    submissions.forEach(sub => {
      if (!sub.lessonPlanId || !sub.taskName) return;
      if (groupId && (!membersReady || !membership.ids.has(String(sub.studentId)))) return;

      const classId = sub.lessonPlanId;
      const className = sub.lessonPlanTitle || `Class ${String(classId).slice(-6)}`;

      if (!data[classId]) {
        data[classId] = { className, tasks: {} };
      }
      if (!data[classId].tasks[sub.taskName]) {
        data[classId].tasks[sub.taskName] = [];
      }
      data[classId].tasks[sub.taskName].push(sub);
    });
    return data;
  }, [submissions, groupId, membersReady, membership]);

  const activeClassTasks = useMemo(() => {
    return activeClassId ? groupedData[activeClassId]?.tasks || {} : {};
  }, [activeClassId, groupedData]);

  const sortedClassIds = useMemo(() => {
    return [...knownClasses.keys()].sort((a, b) =>
      knownClasses.get(a).localeCompare(knownClasses.get(b)),
    );
  }, [knownClasses]);

  useEffect(() => {
    if (!activeClassId || !tabsContainerRef.current) return;
    const activeTabButton = tabsContainerRef.current.querySelector(`.${styles.activeTab}`);
    if (activeTabButton) {
      activeTabButton.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeClassId]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        VIEW_STATE_STORAGE_KEY,
        JSON.stringify({ activeClassId, filterStatus, expandedTasks, groupId }),
      );
    } catch {
      // sessionStorage may be unavailable (e.g. private browsing); losing view-state
      // persistence is a minor UX regression, not worth failing the page over.
    }
  }, [activeClassId, filterStatus, expandedTasks, groupId]);

  const handleExpand = taskName => {
    setExpandedTasks(prev => ({
      ...prev,
      [taskName]: !prev[taskName],
    }));
  };

  const handleKeyPress = (e, taskName) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleExpand(taskName);
    }
  };

  const scrollTabs = direction => {
    const tabsElement = document.querySelector(`.${styles.tabs}`);
    if (tabsElement) {
      const scrollAmount = direction === 'left' ? -200 : 200;
      tabsElement.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  if (loading) {
    return (
      <div className={`${styles.container} ${darkMode ? styles.darkMode : ''}`}>
        <div className={styles.loadingState}>
          <div className={styles.spinner} />
          <p>Loading Submissions...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${styles.container} ${darkMode ? styles.darkMode : ''}`}>
        <div className={styles.errorState}>
          <p>{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={styles.retryButton}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.container} ${darkMode ? styles.darkMode : ''}`}>
      <div className={styles.header}>
        <h1 className={styles.title}>Submissions Overview</h1>
        <div className={styles.filterWrapper}>
          <select
            aria-label="Filter by Student Group"
            className={styles.filterSelect}
            value={groupId}
            onChange={e => setGroupId(e.target.value)}
          >
            <option value="">All students</option>
            <optgroup label="Student Group">
              {groups.map(group => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
              {groupsStatus !== 'ready' &&
                groupId &&
                !groups.some(group => group.id === groupId) && (
                  <option value={groupId}>Saved group (not yet verified)</option>
                )}
            </optgroup>
          </select>
          <FiChevronDown className={styles.filterIcon} />
        </div>
        <div className={styles.filterWrapper}>
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className={styles.filterSelect}
            aria-label="Filter Submissions"
            disabled={refreshing}
          >
            <option value="submissions">Submissions</option>
            <option value="pending_submissions">Pending submissions</option>
            <option value="graded">Graded</option>
            <option value="late">Late Submissions</option>
          </select>
          <FiChevronDown className={styles.filterIcon} />
        </div>
      </div>

      {groupsStatus === 'loading' && (
        <output className={`${styles.noData} d-block`}>Loading groups…</output>
      )}
      {groupsStatus === 'error' && (
        <div role="alert" className={styles.noData}>
          Could not load groups.{' '}
          <button
            type="button"
            className={styles.retryButton}
            onClick={() => setGroupsRetry(value => value + 1)}
          >
            Retry groups
          </button>
        </div>
      )}
      {groupsStatus === 'ready' && groups.length === 0 && (
        <div className={styles.noData}>No Student Groups available.</div>
      )}

      <div className={`${styles.tabsContainer} ${refreshing ? styles.refreshing : ''}`}>
        <button
          type="button"
          className={styles.scrollButton}
          onClick={() => scrollTabs('left')}
          aria-label="Scroll left"
        >
          <FiChevronLeft size={20} />
        </button>

        <div className={styles.tabs} ref={tabsContainerRef}>
          {sortedClassIds.map(classId => (
            <button
              key={classId}
              type="button"
              className={`${styles.tab} ${activeClassId === classId ? styles.activeTab : ''}`}
              onClick={() => setActiveClassId(classId)}
            >
              {knownClasses.get(classId)}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={styles.scrollButton}
          onClick={() => scrollTabs('right')}
          aria-label="Scroll right"
        >
          <FiChevronRight size={20} />
        </button>
      </div>

      <div className={`${styles.content} ${refreshing ? styles.refreshing : ''}`}>
        {renderSubmissionContent({
          groupId,
          membersReady,
          membersFailed,
          membership,
          setMembersRetry,
          activeClassTasks,
          activeClassId,
          handleExpand,
          expandedTasks,
          handleKeyPress,
          darkMode,
        })}
      </div>
    </div>
  );
};

export default TaskSubmissionsPage;
