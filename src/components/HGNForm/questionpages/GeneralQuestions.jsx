import axios from 'axios';
import React, { useEffect, useState } from 'react';
import { FaEdit, FaRegSave } from 'react-icons/fa';
import { useDispatch, useSelector } from 'react-redux';
import { useHistory, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Spinner } from 'reactstrap';
import { setformData } from '~/actions/hgnFormAction';
import { ENDPOINTS } from '~/utils/URL';
import styles from '../styles/GeneralQuestions.module.css';

function GeneralQuestions() {
  const navigate = useHistory();
  const dispatch = useDispatch();
  const location = useLocation();
  const [questions, setQuestions] = useState([]);
  const formData = useSelector(state => state.hgnForm);
  const darkMode = useSelector(state => state.theme.darkMode);
  const [newVolunteer, setNewVolunteer] = useState(formData);

  const { isOwner } = location.state || {}; // Set to `true` if the user is the owner

  const [preferenceWarning, setPreferenceWarning] = useState('');
  const [availabilityWarning, setAvailabilityWarning] = useState('');

  const [editingIndex, setEditingIndex] = useState(null);
  const [editedText, setEditedText] = useState('');
  const [loading, setLoading] = useState(true);

  // Fetch data from database
  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        const response = await axios.get(`${ENDPOINTS.HGN_FORM_GET_QUESTION}`, {
          params: {
            page: 2,
            title: 'general',
          },
        });
        setQuestions(response.data);
      } catch (error) {
        toast.error('Error fetching questions. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchQuestions();
  }, [ENDPOINTS.HGN_FORM_GET_QUESTION]);

  useEffect(() => {
    if (!newVolunteer.availability) {
      setNewVolunteer({
        ...newVolunteer,
        availability: {
          Monday: {},
          Tuesday: {},
          Wednesday: {},
        },
      });
    }

    if (!newVolunteer.preferences) {
      setNewVolunteer({
        ...newVolunteer,
        preferences: [],
      });
    }
  }, [formData, setNewVolunteer]);

  const handleBack = () => {
    navigate.goBack('/hgnform');
  };

  const handleNext = e => {
    e.preventDefault();
    // Check if at least one preference is selected
    if (!newVolunteer.preferences || newVolunteer.preferences.length === 0) {
      setPreferenceWarning(
        "Please choose at least one preference. If you don’t have any specific preferences, select 'No Preference'.",
      );
      return;
    }
    setPreferenceWarning('');

    // Check if availability data exists and is not empty
    const missingDays = getMissingDays(newVolunteer.availability);
    if (missingDays.length > 0) {
      setAvailabilityWarning(
        `Please select your availability for: ${missingDays.join(
          ', ',
        )}. If you're unavailable on a day, choose 'N/A'.`,
      );
      return;
    }
    setAvailabilityWarning('');
    dispatch(setformData(newVolunteer));

    navigate.push('/hgnform/page3', { isOwner });
  };

  const handleRadioChange = e => {
    const { name, value } = e.target;
    setNewVolunteer({ ...newVolunteer, [name]: value });
  };

  const handlePreferenceChange = event => {
    const { value, checked } = event.target;
    let updatedPreferences = newVolunteer.preferences ? [...newVolunteer.preferences] : [];

    if (value === 'No Preference') {
      // If "no-preference" is selected, clear other preferences
      updatedPreferences = checked ? ['No Preference'] : [];
    } else {
      // If any other option is selected, remove "no-preference"
      updatedPreferences = updatedPreferences.filter(pref => pref !== 'No Preference');
      if (checked) {
        updatedPreferences.push(value);
      } else {
        updatedPreferences = updatedPreferences.filter(pref => pref !== value);
      }
    }

    setNewVolunteer({ ...newVolunteer, preferences: updatedPreferences });

    // Update or clear the warning based on the selection
    if (updatedPreferences.length === 0) {
      setPreferenceWarning(
        "Please choose at least one preference. If you don’t have any specific preferences, select 'No Preference'.",
      );
    } else {
      setPreferenceWarning('');
    }
  };

  const handleTextChange = e => {
    setNewVolunteer({ ...newVolunteer, [e.target.name]: e.target.value });
  };

  const handleAvailabilityChange = (day, time, checked) => {
    const updatedAvailability = {
      ...newVolunteer.availability,
      [day]: { ...(newVolunteer.availability?.[day] || {}) },
    };

    if (time === 'N/A' && checked) {
      // N/A clears every other slot for that day
      updatedAvailability[day] = { 'N/A': true };
    } else {
      updatedAvailability[day][time] = checked;
      // picking a real slot (or unchecking N/A) removes the N/A flag
      delete updatedAvailability[day]['N/A'];
    }

    setNewVolunteer({ ...newVolunteer, availability: updatedAvailability });

    // only clear the warning once every day is complete
    if (availabilityWarning && getMissingDays(updatedAvailability).length === 0) {
      setAvailabilityWarning('');
    }
  };

  const days = ['Monday', 'Tuesday', 'Wednesday'];
  const times = [
    'N/A',
    ' 5AM- 6AM',
    ' 6AM- 7AM',
    ' 7AM- 8AM',
    ' 8AM- 9AM',
    '9AM-10AM',
    '10AM-11AM',
    '11AM-12PM',
    '12PM-1PM',
    '1PM-2PM',
    '2PM-3PM',
    '3PM-4PM',
    '4PM-5PM',
    '5PM-6PM',
    '6PM-7PM',
    '7PM-8PM',
  ];

  const formatTimeLabel = time => {
    const m = time.trim().match(/^(\d+)(AM|PM)\s*-\s*(\d+)(AM|PM)$/);
    if (!m) return time;
    const [, start, startPeriod, end, endPeriod] = m;
    return startPeriod === endPeriod
      ? `${start}-${end} ${endPeriod}`
      : `${start}${startPeriod}-${end} ${endPeriod}`;
  };

  const getMissingDays = availability =>
    days.filter(
      day => !Object.values(availability?.[day] || {}).some(selected => selected === true),
    );

  // Handle edit button click to start editing a question
  const handleEditClick = index => {
    setEditingIndex(index);
    setEditedText(questions[index].text); // Set the current question text to be edited
  };

  // Save edited question
  const handleSaveClick = async index => {
    try {
      // Save the updated question to the database
      await axios.put(ENDPOINTS.HGN_FORM_UPDATE_QUESTION(questions[index]._id), {
        text: editedText,
        page: '2',
        title: 'general',
      });
      setQuestions(prevQuestions => {
        const updatedQuestions = [...prevQuestions];
        updatedQuestions[index].text = editedText; // Update the question text locally
        return updatedQuestions;
      });
      setEditingIndex(null); // Exit editing mode
      toast.success('Question saved successfully.');
    } catch (error) {
      toast.error('Error saving question. Please try again.');
    }
  };

  const searchQuestion = (page, qno) => {
    const questiontext = questions.find(question => question.page === page && question.qno === qno);
    return questiontext.text;
  };

  const renderEditableQuestion = index => {
    return (
      <div className={`${styles.questionContainer}`}>
        {editingIndex === index && isOwner ? (
          <div className={`${styles.editQuestionContainer}`}>
            <p className={`${styles.editTitle}`}>Edit Question</p>
            <div className={`${styles.editQuestion}`}>
              <input
                type="text"
                value={editedText}
                onChange={e => setEditedText(e.target.value)}
                className={`${styles.editInput}`}
              />
              <FaRegSave
                title="Save"
                className={`${styles.saveIcon}`}
                onClick={() => handleSaveClick(index)}
              />
            </div>
          </div>
        ) : (
          <p className={`${styles.question}`}>
            {searchQuestion(2, index + 1)}
            {isOwner && (
              <FaEdit
                className={`${styles.editIcon}`}
                onClick={() => handleEditClick(index)}
                title="Edit"
              />
            )}
          </p>
        )}
      </div>
    );
  };
  if (loading) {
    return (
      <div>
        <Spinner color="primary" className={`${styles.spinnerHgnform}`} />;
      </div>
    );
  }

  return (
    <div className={`${styles.generalQuestions} ${darkMode ? styles.darkContainer : ''}`}>
      <h3 className={`${styles.blueStrip} ${darkMode ? styles.darkStrip : ''}`}>
        General Questions
      </h3>
      <form onSubmit={handleNext}>
        <div className={`${styles.hours}`}>
          {renderEditableQuestion(0)}
          <div className={`${styles.hoursRadio}`}>
            <input
              type="radio"
              name="hours"
              id="10-19"
              value="10-19"
              checked={newVolunteer.hours === '10-19'}
              onChange={handleRadioChange}
              required
            />
            <label htmlFor="10-19">10-19 Hour Team</label>

            <input
              type="radio"
              name="hours"
              id="20-29"
              value="20-29"
              checked={newVolunteer.hours === '20-29'}
              onChange={handleRadioChange}
            />
            <label htmlFor="20-29">20-29 Hour Team</label>

            <input
              type="radio"
              name="hours"
              id="30+"
              value="30+"
              checked={newVolunteer.hours === '30+'}
              onChange={handleRadioChange}
            />
            <label htmlFor="30+">30+ Hour Team</label>
          </div>
        </div>

        <div className={`${styles.period}`}>
          {renderEditableQuestion(1)}
          <div className={`${styles.periodRadio}`}>
            <div>
              <input
                type="radio"
                name="period"
                id="1"
                value=">2"
                checked={newVolunteer.period === '>2'}
                onChange={handleRadioChange}
                required
              />
              <label htmlFor="1">Less than 2 months</label>
            </div>
            <div>
              <input
                type="radio"
                name="period"
                id="2"
                value="2"
                checked={newVolunteer.period === '2'}
                onChange={handleRadioChange}
              />
              <label htmlFor="2">2 months</label>
            </div>
            <div>
              <input
                type="radio"
                name="period"
                id="3"
                value="3-6"
                checked={newVolunteer.period === '3-6'}
                onChange={handleRadioChange}
              />
              <label htmlFor="3">3-6 months</label>
            </div>
            <div>
              <input
                type="radio"
                name="period"
                id="4"
                value="7-12"
                checked={newVolunteer.period === '7-12'}
                onChange={handleRadioChange}
              />
              <label htmlFor="4">7-12 months</label>
            </div>
            <div>
              <input
                type="radio"
                name="period"
                id="5"
                value="<1"
                checked={newVolunteer.period === '<1'}
                onChange={handleRadioChange}
              />
              <label htmlFor="5">More than 1 year</label>
            </div>
          </div>
        </div>

        <div className={`${styles.standup}`}>
          {renderEditableQuestion(2)}
          <div className={`${styles.standupRadio}`}>
            <input
              type="radio"
              name="standup"
              id="yes"
              value="yes"
              checked={newVolunteer.standup === 'yes'}
              onChange={handleRadioChange}
              required
            />
            <label htmlFor="yes">Yes</label>

            <input
              type="radio"
              name="standup"
              id="no"
              value="no"
              checked={newVolunteer.standup === 'no'}
              onChange={handleRadioChange}
            />
            <label htmlFor="no">No</label>

            <input
              type="radio"
              name="standup"
              id="maybe"
              value="maybe"
              checked={newVolunteer.standup === 'maybe'}
              onChange={handleRadioChange}
            />
            <label htmlFor="maybe">Maybe</label>
          </div>
        </div>

        <div className={`${styles.locations}`}>
          {renderEditableQuestion(3)}
          <input
            type="text"
            name="location"
            id="location"
            value={newVolunteer.location || ''}
            onChange={handleTextChange}
            required
          />
        </div>

        <div className="manager">
          {renderEditableQuestion(4)}
          <div className={`${styles.standupRadio}`}>
            <input
              type="radio"
              name="manager"
              id="yes_m"
              value="yes"
              checked={newVolunteer.manager === 'yes'}
              onChange={handleRadioChange}
              required
            />
            <label htmlFor="yes_m">Yes</label>

            <input
              type="radio"
              name="manager"
              id="no_m"
              value="no"
              checked={newVolunteer.manager === 'no'}
              onChange={handleRadioChange}
            />
            <label htmlFor="no_m">No</label>

            <input
              type="radio"
              name="manager"
              id="maybe_m"
              value="maybe"
              checked={newVolunteer.manager === 'maybe'}
              onChange={handleRadioChange}
            />
            <label htmlFor="maybe_m">Maybe</label>
          </div>
        </div>

        <div className="combined_frontend_backend">
          {renderEditableQuestion(5)}
          <div className={`${styles.radioRating}`}>
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i}>
                <label htmlFor={`f${i + 1}`}>{i + 1}</label>
                <input
                  type="radio"
                  name="combined_frontend_backend"
                  id={`f${i + 1}`}
                  value={i + 1}
                  onChange={handleRadioChange}
                  checked={newVolunteer.combined_frontend_backend === (i + 1).toString()}
                  required
                />
              </div>
            ))}
          </div>
        </div>

        {/* <div className="combined_skills">
          {renderEditableQuestion(6)}
          <div className={`${styles.radioRating}`}>
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i}>
                <label htmlFor={`b${i + 1}`}>{i + 1}</label>
                <input
                  type="radio"
                  name="combined_skills"
                  id={`b${i + 1}`}
                  value={i + 1}
                  onChange={handleRadioChange}
                  checked={newVolunteer.combined_skills === (i + 1).toString()}
                  required
                />
              </div>
            ))}
          </div>
        </div> */}

        <div className="mern_skills">
          {renderEditableQuestion(6)}
          <div className={`${styles.radioRating}`}>
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i}>
                <label htmlFor={`b${i + 1}`}>{i + 1}</label>
                <input
                  type="radio"
                  name="mern_skills"
                  id={`b${i + 1}`}
                  value={i + 1}
                  onChange={handleRadioChange}
                  checked={newVolunteer.mern_skills === (i + 1).toString()}
                  required
                />
              </div>
            ))}
          </div>
        </div>

        <div className="leadership_skills">
          {renderEditableQuestion(7)}
          <div className={`${styles.radioRating}`}>
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i}>
                <label htmlFor={`b${i + 1}`}>{i + 1}</label>
                <input
                  type="radio"
                  name="leadership_skills"
                  id={`b${i + 1}`}
                  value={i + 1}
                  onChange={handleRadioChange}
                  checked={newVolunteer.leadership_skills === (i + 1).toString()}
                  required
                />
              </div>
            ))}
          </div>
        </div>

        <div className="leadership_experience">
          {renderEditableQuestion(8)}
          <div className={`${styles.radioRating}`}>
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i}>
                <label htmlFor={`b${i + 1}`}>{i + 1}</label>
                <input
                  type="radio"
                  name="leadership_experience"
                  id={`b${i + 1}`}
                  value={i + 1}
                  onChange={handleRadioChange}
                  checked={newVolunteer.leadership_experience === (i + 1).toString()}
                  required
                />
              </div>
            ))}
          </div>
        </div>

        <div className="preferences">
          {renderEditableQuestion(9)}
          <div className={`${styles.preferencesCheckbox}`}>
            {[
              'frontend',
              'backend',
              'design',
              'testing',
              'deployment',
              'management',
              'No Preference',
            ].map(pref => (
              <div key={pref}>
                <input
                  type="checkbox"
                  name="preferences"
                  value={pref}
                  onChange={handlePreferenceChange}
                  checked={newVolunteer.preferences && newVolunteer.preferences.includes(pref)}
                />
                <label>{pref.charAt(0).toUpperCase() + pref.slice(1)}</label>
              </div>
            ))}
          </div>
          {preferenceWarning && (
            <p style={{ color: 'red', fontSize: '0.9em' }}>{preferenceWarning}</p>
          )}
        </div>

        <div className="availability">
          {renderEditableQuestion(10)}
          <div className={`${styles.availabilitySelector}`}>
            <div className={`${styles.availabilityGrid}`}>
              <div className={`${styles.availabilityHeader}`}>
                <div className={`${styles.cornerCell}`} />
                {times.map(time => (
                  <div key={`time-${time}`} className={`${styles.timeCell}`}>
                    {time === 'N/A' ? (
                      'N/A'
                    ) : (
                      <>
                        {formatTimeLabel(time)}
                        <span className={`${styles.tzLabel}`}>Pacific Time</span>
                      </>
                    )}
                  </div>
                ))}
              </div>

              {days.map(day => (
                <div key={`day-${day}`} className={`${styles.availabilityRow}`}>
                  <div className={`${styles.dayLabel}`}>{day}</div>
                  {times.map((time, timeIndex) => (
                    <div key={`${day}-${time}`} className={`${styles.checkboxCell}`}>
                      <input
                        type="checkbox"
                        aria-label={`${day} ${time.trim()} Pacific Time`}
                        checked={
                          (newVolunteer.availability && newVolunteer.availability[day]?.[time]) ||
                          false
                        }
                        name={`${day.toLowerCase()}-${timeIndex}`}
                        className={`${styles.availabilityCheckbox}`}
                        onChange={e => handleAvailabilityChange(day, time, e.target.checked)}
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
          {availabilityWarning && (
            <p style={{ color: 'red', fontSize: '0.9em' }}>{availabilityWarning}</p>
          )}
        </div>

        <div className={`${styles.buttonContainer}`}>
          <button type="button" className={`${styles.hgnReturnButton}`} onClick={handleBack}>
            Back
          </button>
          <button type="submit" className={`${styles.nextButton}`}>
            Next
          </button>
        </div>
      </form>
    </div>
  );
}

export default GeneralQuestions;
