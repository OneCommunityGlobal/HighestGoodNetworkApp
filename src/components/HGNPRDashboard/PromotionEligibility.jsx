import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { toast } from 'react-toastify';
import { FaCheck } from 'react-icons/fa';
import { useSelector } from 'react-redux';
import {
  getPromotionEligibility,
  getReviewerGroups,
  postPromotionEligibility,
} from '../../actions/promotionActions';
import styles from './PromotionEligibility.module.css';

const DEFAULT_REVIEWER_GROUPS = [
  { key: 'all', label: 'All Members' },
  { key: '95xx', label: '95XXPRT Members' },
  { key: '97xx', label: '97XXPRT Members' },
];

const WEEKLY_FILTER_OPTIONS = [
  { key: 'all', label: 'All' },
  { key: 'met', label: 'Met Weekly Req' },
  { key: 'not_met', label: 'Not Met' },
  { key: 'eligible', label: 'Eligible to Promote' },
];

const mapReviewerData = data =>
  (Array.isArray(data) ? data : []).map(r => ({
    ...r,
    requiredPRs: r.requiredPRs ?? (Number.isFinite(r.pledgedHours) ? r.pledgedHours / 2 : 0),
    promoteEligible: typeof r.remainingWeeks === 'number' ? r.remainingWeeks <= 0 : false,
    id: r.reviewerId,
    reviewerName: r.reviewerName,
    isNewMember: Boolean(r.isNewMember),
  }));

const computeWeeklySummary = (list, reviewerGroupLabel, memberGroupLabel) => {
  const safeList = Array.isArray(list) ? list : [];
  const metCount = safeList.filter(r => r.weeklyRequirementsMet).length;
  const eligibleCount = safeList.filter(r => r.promoteEligible).length;
  return {
    total: safeList.length,
    metCount,
    notMetCount: safeList.length - metCount,
    eligibleCount,
    reviewerGroupLabel,
    memberGroupLabel,
    reviewedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
};

function PromotionEligibility({ currentUser }) {
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState(null);
  const [reviewers, setReviewers] = useState([]);
  const [reviewerGroups, setReviewerGroups] = useState(DEFAULT_REVIEWER_GROUPS);
  const [selectedReviewerGroup, setSelectedReviewerGroup] = useState('all');

  const [selectedForPromotion, setSelectedForPromotion] = useState(new Set());
  const [processing, setProcessing] = useState(false);

  const [selectGroup, setSelectedGroup] = useState('new');
  const [weeklyFilter, setWeeklyFilter] = useState('all');
  const [weeklySummary, setWeeklySummary] = useState(null);

  const darkMode = useSelector(state => state.theme.darkMode);
  const authUser = useSelector(state => state.auth?.user);
  const latestRequestRef = useRef(0);

  const requestor = useMemo(() => {
    if (currentUser) return currentUser;
    const resolvedId = authUser?.userid || authUser?._id;
    if (!resolvedId) return undefined;
    return {
      requestorId: resolvedId,
      role: authUser?.role,
    };
  }, [currentUser, authUser?.userid, authUser?._id, authUser?.role]);

  const fetchGroups = useCallback(async () => {
    try {
      const response = await getReviewerGroups(requestor);
      const groups = Array.isArray(response?.groups) ? response.groups : [];
      if (groups.length > 0) {
        setReviewerGroups(groups);
        return groups;
      }
    } catch {
      // Fallback to default group options if reviewer-groups endpoint is unavailable
    }
    return DEFAULT_REVIEWER_GROUPS;
  }, [requestor]);

  const fetchEligibility = useCallback(
    async (groupKey, { showSpinner = true } = {}) => {
      const requestId = latestRequestRef.current + 1;
      latestRequestRef.current = requestId;

      if (showSpinner) setLoading(true);
      setError(null);

      try {
        const effectiveGroupKey = groupKey && groupKey !== 'all' ? groupKey : undefined;
        const data = await getPromotionEligibility(requestor, effectiveGroupKey);
        if (latestRequestRef.current !== requestId) return null;

        const mappedData = mapReviewerData(data);
        setReviewers(mappedData);
        setSelectedForPromotion(prev => {
          const eligibleIds = new Set(mappedData.filter(r => r.promoteEligible).map(r => r.id));
          return new Set(Array.from(prev).filter(id => eligibleIds.has(id)));
        });
        return mappedData;
      } catch (e) {
        if (latestRequestRef.current !== requestId) return null;
        const msg = 'Failed to load Reviewers.';
        setError(msg);
        toast.error(msg);
        return null;
      } finally {
        if (latestRequestRef.current === requestId && showSpinner) {
          setLoading(false);
        }
      }
    },
    [requestor],
  );

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  useEffect(() => {
    fetchEligibility(selectedReviewerGroup);
  }, [fetchEligibility, selectedReviewerGroup]);

  const newMembers = useMemo(() => reviewers.filter(r => r.isNewMember), [reviewers]);
  const existingMembers = useMemo(() => reviewers.filter(r => !r.isNewMember), [reviewers]);
  const memberGroupList = selectGroup === 'new' ? newMembers : existingMembers;

  const filteredMembers = useMemo(() => {
    if (weeklyFilter === 'met') return memberGroupList.filter(r => r.weeklyRequirementsMet);
    if (weeklyFilter === 'not_met') return memberGroupList.filter(r => !r.weeklyRequirementsMet);
    if (weeklyFilter === 'eligible') return memberGroupList.filter(r => r.promoteEligible);
    return memberGroupList;
  }, [memberGroupList, weeklyFilter]);

  const activeReviewerGroupLabel = useMemo(() => {
    const match = reviewerGroups.find(g => g.key === selectedReviewerGroup);
    return match ? match.label : 'All Members';
  }, [reviewerGroups, selectedReviewerGroup]);

  const activeMemberGroupLabel = selectGroup === 'new' ? 'New Member' : 'Existing Member';

  const toggleSelectPromotion = (id, promoteEligible) => {
    if (!promoteEligible || processing || reviewing) return;
    setSelectedForPromotion(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) newSet.delete(id);
      else newSet.add(id);
      return newSet;
    });
  };

  const handleReviewForThisWeek = async () => {
    if (processing || reviewing) return;
    setReviewing(true);

    try {
      const [groupsResult, mappedData] = await Promise.all([
        fetchGroups(),
        fetchEligibility(selectedReviewerGroup, { showSpinner: false }),
      ]);

      if (!mappedData) return;

      const scopedMembers = mappedData.filter(r =>
        selectGroup === 'new' ? r.isNewMember : !r.isNewMember,
      );
      const groupList = Array.isArray(groupsResult) ? groupsResult : reviewerGroups;
      const groupMatch = groupList.find(g => g.key === selectedReviewerGroup);
      const summary = computeWeeklySummary(
        scopedMembers,
        groupMatch ? groupMatch.label : activeReviewerGroupLabel,
        activeMemberGroupLabel,
      );

      setWeeklySummary(summary);
      setWeeklyFilter('all');

      if (summary.total === 0) {
        toast.info(
          `Reviewed ${summary.reviewerGroupLabel} (${summary.memberGroupLabel}): no reviewers in this group for this week.`,
        );
      } else {
        toast.success(
          `Reviewed ${summary.total} reviewer(s) for this week: ${summary.metCount} met weekly requirement, ${summary.eligibleCount} eligible for promotion.`,
        );
      }
    } finally {
      setReviewing(false);
    }
  };

  const handleProcessPromotions = async () => {
    if (selectedForPromotion.size === 0) {
      toast.info('No reviewers selected for promotion.');
      return;
    }

    setProcessing(true);

    try {
      const selectedIds = Array.from(selectedForPromotion);
      const selectedReviewers = reviewers.filter(r => selectedIds.includes(r.id));

      const ineligible = selectedReviewers.filter(r => !r.promoteEligible);
      const eligible = selectedReviewers.filter(r => r.promoteEligible);

      if (ineligible.length > 0) {
        toast.warn(
          `The following users are not eligible and were skipped: ${ineligible
            .map(r => r.reviewerName)
            .join(', ')}`,
        );
      }

      if (eligible.length === 0) {
        toast.info('No eligible reviewers to promote.');
        return;
      }

      await postPromotionEligibility(
        eligible.map(r => r.id),
        requestor,
      );
      toast.success(`Successfully promoted ${eligible.length} reviewer(s).`);

      const promotedIds = new Set(eligible.map(e => e.id));
      const remainingReviewers = reviewers.filter(r => !promotedIds.has(r.id));
      setReviewers(remainingReviewers);
      setSelectedForPromotion(new Set());

      if (weeklySummary) {
        const remainingScoped = remainingReviewers.filter(r =>
          selectGroup === 'new' ? r.isNewMember : !r.isNewMember,
        );
        setWeeklySummary(
          computeWeeklySummary(remainingScoped, activeReviewerGroupLabel, activeMemberGroupLabel),
        );
      }
    } catch (err) {
      toast.error('Failed to process promotions.');
    } finally {
      setProcessing(false);
    }
  };

  const renderRow = ({
    id,
    reviewerName,
    weeklyRequirementsMet,
    requiredPRs,
    totalReviews,
    remainingWeeks,
    promoteEligible,
  }) => {
    const isChecked = selectedForPromotion.has(id);
    const isDisabled = !promoteEligible || processing || reviewing;

    return (
      <tr key={id}>
        <td data-label="Reviewer Name">{reviewerName}</td>
        <td
          data-label="Weekly Requirements"
          className={weeklyRequirementsMet ? styles.status_met : styles.status_not_met}
        >
          {weeklyRequirementsMet ? '✓ Has Met' : '✗ Has not Met'}
        </td>
        <td data-label="Required PRs">{requiredPRs}</td>
        <td data-label="Total Reviews Done">{totalReviews}</td>
        <td data-label="Remaining Weeks">{remainingWeeks}</td>
        <td data-label="Promote?">
          <div
            role="checkbox"
            tabIndex={isDisabled ? -1 : 0}
            aria-checked={isChecked}
            aria-disabled={isDisabled}
            aria-label={`Select ${reviewerName} for promotion`}
            onClick={() => toggleSelectPromotion(id, promoteEligible)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleSelectPromotion(id, promoteEligible);
              }
            }}
            className={`${styles.custom_circular_checkbox_wrapper} ${
              isDisabled ? styles.disabled : ''
            }`}
          >
            <div
              data-testid={`checkbox-indicator-${id}`}
              className={`${styles.custom_circular_checkbox} ${isChecked ? styles.checked : ''}`}
            >
              {isChecked && <FaCheck className={styles.check_icon} />}
            </div>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div
      data-testid="promotion-eligibility-page"
      className={`${styles.pageWrapper} ${darkMode ? styles.dark : ''}`}
    >
      <div
        data-testid="promotion-eligibility-container"
        className={`${styles.promo_table_container} ${darkMode ? styles.dark : ''}`}
      >
        <div className={styles.promo_table_header}>
          <h2 className={styles.headerTitle}>Promotion Eligibility</h2>
          <div className={styles.headerControls}>
            <select
              aria-label="Reviewer group filter"
              className={`${styles.selectGroup} ${darkMode ? styles.dark : ''}`}
              value={selectedReviewerGroup}
              disabled={processing || reviewing}
              onChange={e => {
                setSelectedReviewerGroup(e.target.value);
                setWeeklySummary(null);
                setWeeklyFilter('all');
              }}
            >
              {reviewerGroups.map(group => (
                <option key={group.key} value={group.key}>
                  {group.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Member status filter"
              className={`${styles.selectGroup} ${darkMode ? styles.dark : ''}`}
              value={selectGroup}
              disabled={processing || reviewing}
              onChange={e => {
                setSelectedGroup(e.target.value);
                setWeeklySummary(null);
                setWeeklyFilter('all');
              }}
            >
              <option value="new">New Member</option>
              <option value="existing">Existing Member</option>
            </select>
            <button
              type="button"
              onClick={handleReviewForThisWeek}
              disabled={processing || reviewing || loading}
              className={styles.review_btn}
            >
              {reviewing ? 'Reviewing...' : 'Review for this week'}
            </button>
            <button
              type="button"
              onClick={handleProcessPromotions}
              disabled={processing || reviewing || loading}
              className={styles.process_promo_btn}
            >
              {processing ? 'Processing...' : 'Process Promotions'}
            </button>
          </div>
        </div>

        {weeklySummary && (
          <div className={styles.weeklySummaryBar} role="status" aria-live="polite">
            <div className={styles.weeklySummaryStats}>
              <span className={styles.weeklySummaryTitle}>
                This Week Review ({weeklySummary.reviewerGroupLabel} ·{' '}
                {weeklySummary.memberGroupLabel})
              </span>
              <span className={styles.summaryBadge}>Reviewed: {weeklySummary.total}</span>
              <span className={`${styles.summaryBadge} ${styles.summaryBadgeMet}`}>
                Met Weekly Req: {weeklySummary.metCount}
              </span>
              <span className={`${styles.summaryBadge} ${styles.summaryBadgeNotMet}`}>
                Not Met: {weeklySummary.notMetCount}
              </span>
              <span className={`${styles.summaryBadge} ${styles.summaryBadgeEligible}`}>
                Eligible to Promote: {weeklySummary.eligibleCount}
              </span>
            </div>
            <div className={styles.weeklyFilterControls}>
              {WEEKLY_FILTER_OPTIONS.map(option => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setWeeklyFilter(option.key)}
                  className={`${styles.filterChip} ${
                    weeklyFilter === option.key ? styles.filterChipActive : ''
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={styles.tableWrapper}>
          <table className={styles.promo_table}>
            <thead>
              <tr>
                <th>Reviewer Name</th>
                <th>Weekly Requirements</th>
                <th>Required PRs</th>
                <th>Total Reviews Done</th>
                <th>Remaining Weeks</th>
                <th>Promote?</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan="6" className={styles.stateCell}>
                    Loading...
                  </td>
                </tr>
              )}

              {!loading && error && (
                <tr>
                  <td colSpan="6" className={`${styles.stateCell} ${styles.errorText}`}>
                    {error}
                  </td>
                </tr>
              )}

              {!loading && !error && filteredMembers.length === 0 && (
                <tr>
                  <td colSpan="6" className={styles.stateCell}>
                    No reviewers found.
                  </td>
                </tr>
              )}

              {!loading && !error && filteredMembers.length > 0 && filteredMembers.map(renderRow)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

PromotionEligibility.propTypes = {
  currentUser: PropTypes.shape({
    requestorId: PropTypes.string,
    userid: PropTypes.string,
    role: PropTypes.string,
  }),
};

PromotionEligibility.defaultProps = {
  currentUser: undefined,
};

export default PromotionEligibility;
