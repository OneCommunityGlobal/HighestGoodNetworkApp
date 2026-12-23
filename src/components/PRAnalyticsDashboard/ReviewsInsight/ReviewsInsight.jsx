import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Select from 'react-select';
import { getAllTeamCode } from '../../../actions/allTeamsAction';
import {
  fetchReviewsInsights,
  resetReviewsInsightsLoading,
} from '../../../actions/prAnalytics/reviewsInsightsAction';
import ActionDoneGraph from './ActionDoneGraph';
import PRQualityGraph from './PRQualityGraph';
import sharedStyles from './ReviewsInsight.module.css';

const DURATION_MAPPING = {
  'Last Week': 'lastWeek',
  'Last 2 weeks': 'last2weeks',
  'Last Month': 'lastMonth',
  'All Time': 'allTime',
};

const ALL_TEAMS_OPTION = { value: 'All', label: 'All Teams' };

const getSelectOptionBackground = (isFocused, darkMode) => {
  if (isFocused) {
    return darkMode ? '#23304d' : '#e6e6e6';
  }
  return darkMode ? '#1c2541' : '#fff';
};

const resolveSelectedTeams = (selectedOptions, actionMeta, previousTeams) => {
  const next = Array.isArray(selectedOptions) ? selectedOptions : [];
  if (next.length === 0) {
    return [];
  }

  if (actionMeta?.action === 'select-option') {
    if (actionMeta.option?.value === 'All') {
      return [ALL_TEAMS_OPTION];
    }
    return next.filter(team => team.value !== 'All');
  }

  const hadAllPreviously = previousTeams.some(team => team.value === 'All');
  const hasAllNow = next.some(team => team.value === 'All');
  if (hasAllNow && next.length > 1) {
    return hadAllPreviously ? next.filter(team => team.value !== 'All') : [ALL_TEAMS_OPTION];
  }

  return next;
};

function ReviewsInsight() {
  const [duration, setDuration] = useState('Last Week');
  const [selectedTeams, setSelectedTeams] = useState([ALL_TEAMS_OPTION]);
  const [dataViewActive, setDataViewActive] = useState(false);
  const dispatch = useDispatch();

  const { loading, data, error } = useSelector(state => state.reviewsInsights);
  const teamCodes = useSelector(state => state.allTeamsData.allTeamCode?.distinctTeamCodes);
  const darkMode = useSelector(state => state.theme.darkMode);

  useEffect(() => {
    dispatch(getAllTeamCode(true));
  }, [dispatch]);

  useEffect(() => {
    if (selectedTeams.length === 0) {
      dispatch(resetReviewsInsightsLoading());
      return undefined;
    }

    const controller = new AbortController();
    const isAllSelected = selectedTeams.some(team => team.value === 'All');
    const queryParams = {
      duration: DURATION_MAPPING[duration] || 'lastWeek',
      teams: isAllSelected ? '' : selectedTeams.map(team => team.value).join(','),
    };

    const token = localStorage.getItem('token');
    dispatch(fetchReviewsInsights(queryParams, token, controller.signal));

    return () => {
      controller.abort();
    };
  }, [duration, selectedTeams, dispatch]);

  const { teamData, qualityData, orderedTeamIds } = useMemo(() => {
    if (selectedTeams.length === 0 || !data || !Array.isArray(data.teams)) {
      return { teamData: {}, qualityData: {}, orderedTeamIds: [] };
    }

    const formattedTeamData = {};
    const formattedQualityData = {};
    const teamIds = [];

    data.teams.forEach(team => {
      if (!team?._id) return;
      const actionSummary = Array.isArray(team.actionSummary) ? team.actionSummary : [];
      const qualityDistribution = Array.isArray(team.qualityDistribution)
        ? team.qualityDistribution
        : [];

      formattedTeamData[team._id] = {
        actionSummary: {
          Approved: actionSummary.find(a => a.actionTaken === 'Approved')?.count || 0,
          'Changes Requested':
            actionSummary.find(a => a.actionTaken === 'Changes Requested')?.count || 0,
          Commented: actionSummary.find(a => a.actionTaken === 'Commented')?.count || 0,
        },
        memberCount: team.memberCount || 0,
      };

      formattedQualityData[team._id] = {
        NotApproved: qualityDistribution.find(q => q.qualityLevel === 'Not approved')?.count || 0,
        LowQuality: qualityDistribution.find(q => q.qualityLevel === 'Low Quality')?.count || 0,
        Sufficient: qualityDistribution.find(q => q.qualityLevel === 'Sufficient')?.count || 0,
        Exceptional: qualityDistribution.find(q => q.qualityLevel === 'Exceptional')?.count || 0,
      };

      teamIds.push(team._id);
    });

    const sortedTeamIds = [...new Set(teamIds)].sort((a, b) => a.localeCompare(b));
    return {
      teamData: formattedTeamData,
      qualityData: formattedQualityData,
      orderedTeamIds: sortedTeamIds,
    };
  }, [data, selectedTeams]);

  const handleDurationChange = event => {
    setDuration(event.target.value);
  };

  const handleTeamChange = (selectedOptions, actionMeta) => {
    setSelectedTeams(prevTeams => resolveSelectedTeams(selectedOptions, actionMeta, prevTeams));
  };

  const teamOptions = [
    ALL_TEAMS_OPTION,
    ...(teamCodes || []).map(team => ({ value: team, label: team })),
  ];

  const isAllTeamsSelected = selectedTeams.some(team => team.value === 'All');
  let selectedTeamsSummary = `Selected Teams: ${selectedTeams.map(team => team.label).join(', ')}`;
  if (selectedTeams.length === 0) {
    selectedTeamsSummary = 'No teams selected';
  } else if (isAllTeamsSelected) {
    selectedTeamsSummary = 'Selected Teams: All Teams';
  }

  return (
    <div
      className={`${sharedStyles.reviewsInsightContainer} ${darkMode ? sharedStyles.darkMode : ''}`}
    >
      <h1>PR Reviews Insights</h1>

      <div className={sharedStyles.riFilters}>
        <div className={sharedStyles.riFilterItem}>
          <label htmlFor="ri-duration-filter">Duration:</label>
          <select
            id="ri-duration-filter"
            className={`${sharedStyles.riDurationFilter} ${
              darkMode ? sharedStyles.riDurationFilterDarkMode : ''
            }`}
            value={duration}
            onChange={handleDurationChange}
          >
            <option value="Last Week">Last Week</option>
            <option value="Last 2 weeks">Last 2 weeks</option>
            <option value="Last Month">Last Month</option>
            <option value="All Time">All Time</option>
          </select>
        </div>

        <div className={sharedStyles.riFilterItem}>
          <label htmlFor="team-filter">Team Code:</label>
          <Select
            inputId="team-filter"
            isMulti
            options={teamOptions}
            value={selectedTeams}
            onChange={handleTeamChange}
            placeholder="Search and select teams..."
            classNamePrefix="react-select"
            styles={{
              control: base => ({
                ...base,
                backgroundColor: darkMode ? '#1c2541' : '#fff',
                boxShadow: '2px 2px 4px 1px black',
                border: 'none',
                color: darkMode ? '#f1f1f1' : '#000',
                minHeight: '40px',
              }),

              input: base => ({
                ...base,
                color: darkMode ? '#f1f1f1' : '#000',
              }),

              menu: base => ({
                ...base,
                backgroundColor: darkMode ? '#1c2541' : '#fff',
                color: darkMode ? '#f1f1f1' : '#000',
              }),

              menuList: base => ({
                ...base,
                backgroundColor: darkMode ? '#1c2541' : '#fff',
                color: darkMode ? '#f1f1f1' : '#000',
              }),

              option: (base, state) => ({
                ...base,
                backgroundColor: getSelectOptionBackground(state.isFocused, darkMode),
                color: darkMode ? '#f1f1f1' : '#000',
                cursor: 'pointer',
              }),
            }}
          />
        </div>

        <div
          className={`${sharedStyles.riFilterItem} ${
            darkMode ? sharedStyles.darkModeForeground : ''
          }`}
        >
          <span className={sharedStyles.riDataviewTitle}>Data View</span>
          <div className={sharedStyles.riToggleWrap}>
            <label className={sharedStyles.riSwitch}>
              <input
                type="checkbox"
                checked={dataViewActive}
                onChange={() => setDataViewActive(v => !v)}
                aria-label="Toggle data view: Percent vs Number"
                className={sharedStyles.riSwitchInput}
              />
              <span
                className={`${sharedStyles.riSlider} ${
                  darkMode ? sharedStyles.riSliderDarkMode : ''
                }`}
              />
            </label>

            <span
              className={`${sharedStyles.riModeLabel} ${
                darkMode ? sharedStyles.darkModeForeground : ''
              }`}
            >
              {dataViewActive ? 'PERCENT' : 'NUMBER'}
            </span>
          </div>
        </div>
      </div>

      <div className={sharedStyles.riSelectedTeams}>
        <p
          className={`${sharedStyles.riSelectedTeams} ${
            darkMode ? sharedStyles.darkModeForeground : ''
          }`}
        >
          {selectedTeamsSummary}
        </p>
      </div>

      {selectedTeams.length === 0 ? (
        <div
          className={`${sharedStyles.noData} ${darkMode ? sharedStyles.darkModeForeground : ''}`}
        >
          Please select a team or &quot;All Teams&quot; to view PR review insights.
        </div>
      ) : (
        <>
          {loading && <div className={sharedStyles.riLoading}>Loading...</div>}
          {error && <div className={sharedStyles.riError}>{error}</div>}
          {!loading && !error && (
            <>
              {orderedTeamIds.length === 0 && (
                <div
                  className={`${sharedStyles.noDataNotice} ${
                    darkMode ? sharedStyles.darkModeForeground : ''
                  }`}
                >
                  No PR review data found for{' '}
                  {isAllTeamsSelected ? 'any team' : 'the selected team(s)'} in {duration}. Try
                  choosing another team or changing Duration (e.g. &quot;All Time&quot;).
                </div>
              )}
              <div
                className={`${sharedStyles.riGraphs} ${
                  darkMode ? sharedStyles.darkModeForeground : ''
                }`}
              >
                <ActionDoneGraph
                  selectedTeams={selectedTeams}
                  teamData={teamData}
                  orderedTeamIds={orderedTeamIds}
                />
                <PRQualityGraph
                  selectedTeams={selectedTeams}
                  qualityData={qualityData}
                  isDataViewActive={dataViewActive}
                  orderedTeamIds={orderedTeamIds}
                  teamData={teamData}
                />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default ReviewsInsight;
