/* eslint-disable testing-library/no-node-access */
import { useSelector } from 'react-redux';
import { useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import EventParticipationHeader from './EventParticipationHeader';
import EngagementSummaryCards from './EngagementSummaryCards';
import EventTypePieChart from './EventTypePieChart';
import EngagementBarChart from './EngagementBarChart';
import AnalyticsNavigation from './AnalyticsNavigation';
import MyCases from './MyCases';
import DropOffTracking from './DropOffTracking';
import NoShowInsights from './NoShowInsights';
import ResourceUsage from '../../ResourceUsage/ResourceUsage';
import ResourceUsageTracking from './ResourceUsageTracking';
import EventPopularityBreakdown from './EventPopularityBreakdown';
import EngagementVisuals from './EngagementVisuals';
import styles from './Participation.module.css';

function ParticipationSection({ title, children }) {
  const [expanded, setExpanded] = useState(true);
  const panelId = useId();

  return (
    <div className={styles.collapsibleSection}>
      <h2 className={styles.sectionToggleHeading}>
        <button
          type="button"
          className={styles.sectionToggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded(current => !current)}
        >
          {title}
          <ChevronDown size={20} aria-hidden="true" />
        </button>
      </h2>
      <div id={panelId} className={expanded ? undefined : styles.collapsedSectionContent}>
        {children}
      </div>
    </div>
  );
}

function EventParticipation() {
  const darkMode = useSelector(state => state.theme.darkMode);
  const exportRef = useRef(null);

  return (
    <div
      ref={exportRef}
      className={`participation-landing-page-global ${styles.participationLandingPage} ${
        darkMode ? styles.participationLandingPageDark : ''
      }`}
    >
      <EventParticipationHeader />
      <ParticipationSection title="Engagement Summary and Charts">
        <EngagementSummaryCards />
        <div className={styles.chartsSection}>
          <div className={styles.chartsRow}>
            <EventTypePieChart />
            <EngagementBarChart />
          </div>
        </div>
      </ParticipationSection>
      <ParticipationSection title="Upcoming Events">
        <MyCases />
      </ParticipationSection>
      <ParticipationSection title="Drop-off and No-show Analytics">
        <div className={styles.analyticsSection}>
          <DropOffTracking />
          <NoShowInsights />
        </div>
      </ParticipationSection>
      <ParticipationSection title="Resource Usage Tracking">
        <ResourceUsageTracking darkMode={darkMode} />
      </ParticipationSection>
      <ParticipationSection title="Resource Usage and Insights">
        <ResourceUsage embedded />
      </ParticipationSection>
      <ParticipationSection title="Event Type Breakdown">
        <EventPopularityBreakdown />
      </ParticipationSection>
      <ParticipationSection title="Engagement Metrics and Event Details">
        <EngagementVisuals />
      </ParticipationSection>
      <ParticipationSection title="Detailed Analytics">
        <AnalyticsNavigation />
      </ParticipationSection>

      {/* Print-only footer note */}
    </div>
  );
}

export default EventParticipation;
