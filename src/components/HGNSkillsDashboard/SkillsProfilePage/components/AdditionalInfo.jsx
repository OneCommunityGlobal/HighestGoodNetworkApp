import axios from 'axios';
import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import styles from '../styles/AdditionalInfo.module.css';
import { ENDPOINTS } from '~/utils/URL';
import {
  AVAILABILITY_DAYS as days,
  AVAILABILITY_TIMES as times,
  formatTimeLabel,
} from '~/utils/hgnAvailability';

const FOLLOW_UP_FIELDS = [
  { qno: 1, key: 'platform' },
  { qno: 2, key: 'mern_work_experience', long: true },
  { qno: 3, key: 'other_skills' },
];

const ANSWER_LABELS = { yes: 'Yes', no: 'No', maybe: 'Maybe' };
const formatAnswer = value => ANSWER_LABELS[value] || '';

const toHour24 = (hour, period) => {
  const base = Number(hour) % 12;
  return period.toUpperCase() === 'PM' ? base + 12 : base;
};

const RANGE_PATTERN = /(\d{1,2})\s*(AM|PM)\s*-\s*(\d{1,2})\s*(AM|PM)/gi;

const getSelectedHours = value => {
  const hours = new Set();
  if (typeof value !== 'string') return hours;
  [...value.matchAll(RANGE_PATTERN)].forEach(([, startH, startP, endH, endP]) => {
    const start = toHour24(startH, startP);
    const end = toHour24(endH, endP);
    for (let h = start; h < end; h += 1) hours.add(h);
  });
  return hours;
};

const isMarkedNA = value => typeof value === 'string' && value.trim().toUpperCase() === 'N/A';

const getSlotStartHour = time => {
  const match = time.match(/(\d{1,2})\s*(AM|PM)/i);
  return match ? toHour24(match[1], match[2]) : null;
};

function QuestionAnswer({ question, value, long = false }) {
  const hasValue = typeof value === 'string' ? value.trim() !== '' : Boolean(value);
  const classes = [styles.answerText, long && styles.answerLong, !hasValue && styles.answerEmpty]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={styles['question-and-response-box']}>
      <div className={styles['question-box']}>
        <p>{question}</p>
      </div>
      <p className={classes}>{hasValue ? value : 'Not provided'}</p>
    </div>
  );
}

function AdditionalInfo() {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const profileData = useSelector(state => state.userSkills.profileData);
  const darkMode = useSelector(state => state.theme.darkMode);

  const general = profileData?.skillInfo?.general || {};
  const followUp = profileData?.skillInfo?.followUp || {};
  const availability = general.availability || {};

  useEffect(() => {
    let isMounted = true; // don't set state if the profile page was closed mid-request

    const fetchQuestions = async () => {
      try {
        const response = await axios.get(ENDPOINTS.HGN_FORM_GET_QUESTION, {
          params: { page: 5, title: 'followup' },
        });
        if (isMounted) setQuestions(response.data);
      } catch (error) {
        if (isMounted) {
          setLoadError(true);
          toast.error('Error fetching questions. Please try again later.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchQuestions();
    return () => {
      isMounted = false;
    };
  }, []);

  if (loading) return <div>Loading...</div>;

  return (
    <div className={`${styles.AdditionalInfoBox} ${darkMode ? 'dark-mode' : ''}`}>
      <div className={styles.workExpInfoBox}>
        <h3>Work Experience and Additional Info:</h3>
      </div>
      <hr className="horizontal-separator" />

      {loadError && <p className={styles.errorText}>Some questions could not be loaded.</p>}

      {FOLLOW_UP_FIELDS.map(({ qno, key, long }) => {
        const question = questions.find(q => q.qno === qno);
        if (!question) return null;
        return (
          <QuestionAnswer key={key} question={question.text} value={followUp[key]} long={long} />
        );
      })}

      <QuestionAnswer
        question="Can you attend the standup meetings?"
        value={formatAnswer(general.standup)}
      />
      <QuestionAnswer
        question="Interested in management training?"
        value={formatAnswer(general.manager)}
      />

      <div className={styles['question-and-response-box']}>
        <div className={styles['question-box']}>
          <p>Standup meeting availability in Pacific Time Zone (PT):</p>
        </div>
        <div className={styles.availabilityScroll}>
          <div className={`${styles.availabilityGrid}`}>
            <div className={`${styles.availabilityHeader}`}>
              <div className={`${styles.cornerCell}`} />
              {times.map(time => (
                <div key={`time-${time}`} className={`${styles.timeCell}`}>
                  {time === 'N/A' ? 'N/A' : formatTimeLabel(time)}
                </div>
              ))}
            </div>

            {days.map(day => {
              const dayValue = availability[day];
              const notAvailable = isMarkedNA(dayValue);
              const selectedHours = getSelectedHours(dayValue);

              return (
                <div key={`day-${day}`} className={`${styles.availabilityRow}`}>
                  <div className={`${styles.dayLabel}`}>{day}</div>
                  {times.map((time, timeIndex) => (
                    <div key={`${day}-${time}`} className={`${styles.checkboxCell}`}>
                      <input
                        type="checkbox"
                        aria-label={`${day} ${time.trim()} Pacific Time`}
                        checked={
                          time === 'N/A' ? notAvailable : selectedHours.has(getSlotStartHour(time))
                        }
                        name={`${day.toLowerCase()}-${timeIndex}`}
                        className={`${styles.availabilityCheckbox}`}
                        disabled
                      />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
export default AdditionalInfo;
