import {
  ArrowLeftIcon,
  CalendarIcon,
  ClockIcon,
  FileTextIcon,
  StarIcon,
  UserCircleIcon,
  UsersIcon,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useHistory, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import axios from 'axios';
import { ENDPOINTS } from '../../../../../utils/URL';
import { Avatar, AvatarFallback, AvatarImage } from './components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { DescriptionSection } from './sections/DescriptionSection';
import { EventStatusSection } from './sections/EventStatusSection';
import { ScheduleSection } from './sections/ScheduleSection';
import styles from './EventPageOrganizer.module.css';

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

const getResolvedTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const extractIsoDate = (value, timeZone = getResolvedTimeZone()) => {
  if (!value) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (DATE_ONLY_REGEX.test(trimmed)) return trimmed;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).formatToParts(d);
  const year = parts.find(p => p.type === 'year')?.value;
  const month = parts.find(p => p.type === 'month')?.value;
  const day = parts.find(p => p.type === 'day')?.value;
  return year && month && day ? `${year}-${month}-${day}` : '';
};

const formatShortTime = (value, timeZone = getResolvedTimeZone()) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone,
  });
};

const getShortTzName = (value, timeZone = getResolvedTimeZone()) => {
  const parsed = new Date(value);
  const target = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZoneName: 'short',
    timeZone,
  }).formatToParts(target);
  return parts.find(p => p.type === 'timeZoneName')?.value || timeZone || '';
};

const resolveOrganizer = raw => {
  if (raw?.organizer && typeof raw.organizer === 'object') {
    if (raw.organizer.name) return raw.organizer;
    const fullName = [raw.organizer.firstName, raw.organizer.lastName].filter(Boolean).join(' ');
    if (fullName) return { ...raw.organizer, name: fullName };
  }
  if (typeof raw?.organizer === 'string' && raw.organizer.trim()) {
    return { name: raw.organizer.trim() };
  }
  if (raw?.organizerName) {
    return { name: raw.organizerName };
  }
  return { name: '—' };
};

const resolveAttendees = raw => {
  const list = Array.isArray(raw?.attendees) ? raw.attendees : raw?.resources;
  if (!Array.isArray(list)) return [];
  return list.map(item => ({
    name: item?.name || 'Participant',
    avatar: item?.avatar || item?.profilePic || item?.src || '',
  }));
};

const resolveCapacity = (raw, attendeeCount) => {
  if (raw?.capacity && typeof raw.capacity === 'object') {
    return {
      used: Number(raw.capacity.used) || 0,
      total: Number(raw.capacity.total) || 0,
    };
  }
  const used =
    raw?.currentAttendees !== undefined ? Number(raw.currentAttendees) || 0 : attendeeCount;
  const total = Number(raw?.maxAttendees ?? raw?.capacity) || 0;
  return { used, total };
};

const resolveEventTime = (raw, timeZone) => {
  if (raw?.time && typeof raw.time === 'object') {
    return {
      start: raw.time.start || '—',
      end: raw.time.end || '',
      timezone: raw.time.timezone || '',
    };
  }
  const startSource = raw?.startTime || raw?.startDate;
  const fallbackTime = typeof raw?.time === 'string' ? raw.time : '';
  const start = formatShortTime(startSource, timeZone) || fallbackTime || '—';
  const end = formatShortTime(raw?.endTime, timeZone);
  const timezone = startSource ? getShortTzName(startSource, timeZone) : '';
  return { start, end, timezone };
};

const resolveAvailableDates = (raw, isoDate) => {
  if (Array.isArray(raw?.availableDates) && raw.availableDates.length > 0) {
    return raw.availableDates;
  }
  return isoDate ? [isoDate] : [];
};

const normalizeEventData = (raw, fallbackId) => {
  const timeZone = getResolvedTimeZone();
  const attendees = resolveAttendees(raw);
  const isoDate = extractIsoDate(raw?.startTime || raw?.startDate || raw?.date, timeZone);
  const availableDates = resolveAvailableDates(raw, isoDate);

  return {
    id: raw?._id || raw?.id || fallbackId,
    name: raw?.title || raw?.name || 'Untitled Event',
    eventType: raw?.eventType || raw?.type || '—',
    coverImage: raw?.coverImage || raw?.image || '',
    location: raw?.location || raw?.venue || '—',
    zoomLink: raw?.zoomLink || raw?.meetingLink || raw?.link || '',
    status: raw?.status || 'Active',
    rating: raw?.rating ?? 0,
    organizer: resolveOrganizer(raw),
    capacity: resolveCapacity(raw, attendees.length),
    attendees,
    availableDates,
    selectedDate: raw?.selectedDate || availableDates[0] || '',
    time: resolveEventTime(raw, timeZone),
    description: raw?.description || '',
  };
};

export const EventPageOrganizer = () => {
  const { activityId } = useParams();
  const [evt, setEvt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const darkMode = useSelector(state => state.theme?.darkMode);
  const history = useHistory();

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!activityId) {
        setError('Event ID is missing.');
        setEvt(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');
      setEvt(null);
      try {
        const response = await axios.get(ENDPOINTS.EVENTS_BY_ID(activityId));
        const raw = response.data?.event || response.data;
        if (!mounted) return;
        if (!raw || raw._isMock) {
          setError('Event not found.');
          return;
        }
        setEvt(normalizeEventData(raw, activityId));
      } catch (err) {
        if (!mounted) return;
        if (err?.response?.status === 404) {
          setError('Event not found.');
        } else {
          setError('Failed to load event details. Please try again.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, [activityId]);

  const containerClassName = `${styles.container} ${darkMode ? styles.containerDark : ''}`;
  const eventCardClassName = `${styles.eventCard} ${darkMode ? styles.eventCardDark : ''}`;
  const tabsListClassName = `${styles.tabsList} ${darkMode ? styles.tabsListDark : ''}`;
  const tabsTriggerClassName = `${styles.tabTrigger} ${darkMode ? styles.tabTriggerDark : ''}`;
  const placeholderPanelClassName = `${styles.placeholderPanel} ${
    darkMode ? styles.placeholderPanelDark : ''
  }`;
  const backButtonClassName = `${styles.backBtn} ${darkMode ? styles.backBtnDark : ''}`;
  const stateCardClassName = `${styles.stateCard} ${darkMode ? styles.stateCardDark : ''}`;

  const handleBack = () => {
    if (history.length > 1) {
      history.goBack();
    } else {
      history.push('/communityportal/activities');
    }
  };

  if (loading && !evt) {
    return (
      <div
        className={containerClassName}
        data-model-id="3572:7958"
        data-testid="event-organizer-page"
      >
        <div className={styles.contentWrapper}>
          <button
            type="button"
            className={backButtonClassName}
            onClick={handleBack}
            aria-label="Go back"
          >
            <ArrowLeftIcon size={16} className={styles.backIcon} />
            Back
          </button>
          <div className={stateCardClassName}>
            <p className={styles.stateText}>Loading event details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !evt) {
    return (
      <div
        className={containerClassName}
        data-model-id="3572:7958"
        data-testid="event-organizer-page"
      >
        <div className={styles.contentWrapper}>
          <button
            type="button"
            className={backButtonClassName}
            onClick={handleBack}
            aria-label="Go back"
          >
            <ArrowLeftIcon size={16} className={styles.backIcon} />
            Back
          </button>
          <div className={stateCardClassName} role="alert">
            <p className={styles.errorText}>{error || 'Event not found.'}</p>
          </div>
        </div>
      </div>
    );
  }

  const timeRangeDisplay =
    evt.time?.end && evt.time.end !== '—'
      ? `${evt.time.start} - ${evt.time.end}`
      : evt.time?.start || '—';

  return (
    <div
      className={containerClassName}
      data-model-id="3572:7958"
      data-testid="event-organizer-page"
    >
      <div className={styles.contentWrapper}>
        <button
          type="button"
          className={backButtonClassName}
          onClick={handleBack}
          aria-label="Go back"
        >
          <ArrowLeftIcon size={16} className={styles.backIcon} />
          Back
        </button>

        <EventStatusSection />

        <div className={eventCardClassName}>
          <div className={styles.eventCardContent}>
            <div className={styles.eventImageSection}>
              <div
                className={styles.eventImage}
                style={{ backgroundImage: evt.coverImage ? `url(${evt.coverImage})` : 'none' }}
              />
              <div className={styles.statusBadge}>
                <div className={styles.statusText}>{evt.status ?? '—'}</div>
              </div>
            </div>

            <div className={styles.eventDetailsSection}>
              <div className={styles.eventHeader}>
                <div className={styles.eventType}>
                  Event&nbsp;&nbsp;/&nbsp;&nbsp;{evt.eventType ?? '—'}
                </div>
                <div className={styles.eventTitle}>{evt.name ?? 'Event Name'}</div>
              </div>

              <div className={styles.eventLinks}>
                <div className={styles.linkRow}>
                  <span className={styles.linkLabel}>Location:</span>
                  <span className={styles.linkLabel}>{evt.location ?? '—'}</span>
                </div>
                <div className={styles.linkRow}>
                  <span className={styles.linkLabel}>Link:</span>
                  {evt.zoomLink ? (
                    <a
                      href={evt.zoomLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.linkValue}
                    >
                      {evt.zoomLink}
                    </a>
                  ) : (
                    <span className={styles.linkLabel}>—</span>
                  )}
                </div>
              </div>

              <div className={styles.divider} />

              <div className={styles.detailsGrid}>
                <div className={styles.detailItem}>
                  <div className={styles.detailLabel}>
                    <CalendarIcon className={`${styles.detailIcon} ${styles.iconSm}`} />
                    <span className={styles.detailLabelText}>Date</span>
                  </div>
                  <select
                    className={`${styles.detailValue} ${styles.dateSelect}`}
                    value={evt.selectedDate ?? ''}
                    onChange={e => {
                      const date = e.target.value;
                      setEvt(prev => ({ ...prev, selectedDate: date }));
                    }}
                  >
                    {evt.availableDates.length > 0 ? (
                      evt.availableDates.map(d => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))
                    ) : (
                      <option value="">Date TBD</option>
                    )}
                  </select>
                </div>

                <div className={styles.detailItem}>
                  <div className={styles.detailLabel}>
                    <ClockIcon className={`${styles.detailIcon} ${styles.iconMd}`} />
                    <span className={styles.detailLabelText}>Time</span>
                  </div>
                  <div className={styles.detailInlineRow}>
                    <span className={styles.detailValue}>{timeRangeDisplay}</span>
                    {evt.time?.timezone && (
                      <span className={styles.detailValue}>{evt.time.timezone}</span>
                    )}
                  </div>
                </div>

                <div className={styles.detailItem}>
                  <div className={styles.detailLabel}>
                    <UserCircleIcon className={`${styles.detailIcon} ${styles.iconMd}`} />
                    <span className={styles.detailLabelText}>Organizer</span>
                  </div>
                  <div className={styles.detailValue}>{evt.organizer?.name ?? '—'}</div>
                </div>

                <div className={styles.detailItem}>
                  <div className={styles.detailLabel}>
                    <UsersIcon className={`${styles.detailIcon} ${styles.iconMdWide}`} />
                    <span className={styles.detailLabelText}>Capacity</span>
                  </div>
                  <div className={styles.capacityValue}>
                    <span className={styles.capacityUsed}>
                      {evt.capacity?.used ?? 0}&nbsp;&nbsp;
                    </span>
                    <span className={styles.capacityTotal}>
                      /&nbsp;&nbsp;{evt.capacity?.total ?? 0}
                    </span>
                  </div>
                </div>

                <div className={styles.detailItem}>
                  <div className={styles.detailLabel}>
                    <StarIcon className={`${styles.detailIcon} ${styles.iconLg}`} />
                    <span className={styles.detailLabelText}>Overall Rating</span>
                  </div>
                  <div className={styles.detailInlineRow}>
                    <span className={styles.detailValue}>{evt.rating ?? 0}</span>
                  </div>
                </div>

                <div className={styles.detailItem}>
                  <div className={styles.detailLabel}>
                    <FileTextIcon className={`${styles.detailIcon} ${styles.iconLg}`} />
                    <span className={styles.detailLabelText}>Status</span>
                  </div>
                  <div className={`${styles.detailValue} ${styles.statusActive}`}>
                    {evt.status ?? '—'}
                  </div>
                </div>
              </div>

              <div className={styles.divider} />

              <div className={styles.attendeesRow}>
                {(evt.attendees ?? []).map((attendee, index) => (
                  <Avatar
                    key={attendee.name ?? index}
                    className={`${styles.avatar} ${index > 0 ? styles.avatarOverlap : ''}`}
                  >
                    <AvatarImage
                      src={attendee.avatar || attendee.src}
                      alt={attendee.name || attendee.alt}
                    />
                    <AvatarFallback>{(attendee.name || '')[0] ?? 'A'}</AvatarFallback>
                  </Avatar>
                ))}
                <div className={styles.moreCount}>
                  <span className={styles.moreCountText}>
                    +{Math.max(0, (evt.capacity?.used ?? 0) - (evt.attendees?.length ?? 0))}
                  </span>
                </div>
              </div>
            </div>

            <div className={styles.calendarSection}>
              <ScheduleSection
                availableDates={evt.availableDates ?? []}
                selectedDate={evt.selectedDate ?? ''}
                onDateSelect={date => {
                  setEvt(prev => ({ ...prev, selectedDate: date }));
                }}
                darkMode={darkMode}
              />
            </div>
          </div>
        </div>

        <Tabs defaultValue="description" className={styles.tabsContainer}>
          <TabsList className={tabsListClassName}>
            <TabsTrigger
              value="description"
              className={`${tabsTriggerClassName} ${styles.tabTriggerFlex}`}
            >
              Description
            </TabsTrigger>

            <TabsTrigger
              value="analysis"
              className={`${tabsTriggerClassName} ${styles.tabTriggerFlex}`}
            >
              Analysis
            </TabsTrigger>

            <TabsTrigger
              value="resource"
              className={`${tabsTriggerClassName} ${styles.tabTriggerFlex}`}
            >
              Resource
            </TabsTrigger>

            <TabsTrigger
              value="engagement"
              className={`${tabsTriggerClassName} ${styles.tabTriggerFlex}`}
            >
              Engagement
            </TabsTrigger>
          </TabsList>

          <TabsContent
            value="description"
            className={`${styles.tabContentSpacing} ${styles.tabContent}`}
            forceMount
          >
            <DescriptionSection
              key={activityId}
              activityId={activityId}
              initialDescription={evt.description ?? ''}
              onSaveDescription={next => {
                setEvt(prev => ({ ...prev, description: next }));
                toast.success('Description saved');
              }}
            />
          </TabsContent>

          <TabsContent value="analysis" className={styles.tabContentSpacing}>
            <div className={placeholderPanelClassName}>
              <span className={styles.placeholderText}>Analysis content</span>
            </div>
          </TabsContent>

          <TabsContent value="resource" className={styles.tabContentSpacing}>
            <div className={placeholderPanelClassName}>
              <span className={styles.placeholderText}>Resource content</span>
            </div>
          </TabsContent>

          <TabsContent value="engagement" className={styles.tabContentSpacing}>
            <div className={placeholderPanelClassName}>
              <span className={styles.placeholderText}>Engagement content</span>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};
