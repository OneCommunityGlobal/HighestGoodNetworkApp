import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { Container, Row, Col, Button } from 'reactstrap';
import { LoggingButtons, AddItemButtons, TeamButtons } from './LogBar';
import RentedToolsDisplay from './RentedTools/RentedToolsDisplay';
import MaterialsDisplay from './Materials/MaterialsDisplay';
import ProjectLog from './ProjectLog';
import styles from './ProjectDetails.module.css';
import { fetchBMProjects } from '../../../../actions/bmdashboard/projectActions';
import axios from 'axios';
import { ENDPOINTS } from '../../../../utils/URL';

/* -------------------------------------------
   REUSABLE DASHBOARD SECTION COMPONENT (FIXED)
------------------------------------------- */
const DashboardSection = ({ title, icon, children, darkMode }) => (
  <div
    style={{
      textAlign: 'center',
      marginTop: '18px',
      marginBottom: '10px',
    }}
  >
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
        padding: '10px 22px',
        borderRadius: '8px',
        fontWeight: '600',
        fontSize: '1.1rem',
        boxShadow: '0 2px 5px rgba(0,0,0,0.18)',
        backgroundColor: darkMode ? '#243447' : '#eaf2ff', // FIXED for dark mode
        color: darkMode ? 'white' : '#1a1a1a',
        minWidth: '260px', // FIXED: uniform header width
        justifyContent: 'center',
      }}
    >
      <span style={{ fontSize: '1.3rem' }}>{icon}</span>
      {title}
    </div>

    {/* BUTTON GROUP */}
    <div
      style={{
        marginTop: '10px',
        display: 'flex',
        justifyContent: 'center',
        flexWrap: 'wrap',
        gap: '8px',
        paddingBottom: '5px',
      }}
    >
      {children}
    </div>
  </div>
);

function ProjectDetails() {
  const dispatch = useDispatch();
  const [showPayRates, setShowPayRates] = useState(false);
  const [showTaskBudgets, setShowTaskBudgets] = useState(false);
  const [taskName, setTaskName] = useState('');
  const [taskBudget, setTaskBudget] = useState('');
  const [taskBudgetMessage, setTaskBudgetMessage] = useState('');
  const [payRateMembers, setPayRateMembers] = useState([]);
  const [payRatesLoading, setPayRatesLoading] = useState(false);
  const [payRatesError, setPayRatesError] = useState('');
  const fetchPayRates = async () => {
    setPayRatesLoading(true);
    setPayRatesError('');

    try {
      const token = localStorage.getItem('token');

      const response = await axios.get(
        `${ENDPOINTS.BM_PROJECTS.replace(/\/projects$/, '')}/project/${projectId}/hourly-rates`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      setPayRateMembers(response.data.members || []);
    } catch (error) {
      setPayRatesError(error.response?.data?.message || 'Unable to load hourly rates.');
      setPayRateMembers([]);
    } finally {
      setPayRatesLoading(false);
    }
  };
  const savePayRates = async () => {
    setPayRatesError('');

    try {
      const token = localStorage.getItem('token');
      const baseUrl = ENDPOINTS.BM_PROJECTS.replace(/\/projects$/, '');

      await Promise.all(
        payRateMembers
          .filter(member => member.hourlyRate !== '' && member.hourlyRate !== null)
          .map(member =>
            axios.put(
              `${baseUrl}/project/${projectId}/users/${member.userId}/hourly-rate`,
              { hourlyRate: Number(member.hourlyRate) },
              {
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              },
            ),
          ),
      );

      await fetchPayRates();
    } catch (error) {
      setPayRatesError(error.response?.data?.message || 'Unable to save hourly rates.');
    }
  };
  const saveTaskBudget = async () => {
    const budget = Number(taskBudget);

    if (!taskName.trim() || taskBudget.trim() === '' || !Number.isFinite(budget) || budget < 0) {
      setTaskBudgetMessage('Please enter a valid task name and budget.');
      return;
    }

    setTaskBudgetMessage('');

    try {
      const token = localStorage.getItem('token');
      const baseUrl = ENDPOINTS.BM_PROJECTS.replace(/\/projects$/, '');

      await axios.put(
        `${baseUrl}/project/${projectId}/tasks/labor-budget`,
        {
          task: taskName.trim(),
          budget,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      setTaskBudgetMessage('Task labor budget saved successfully.');
      setTaskName('');
      setTaskBudget('');
    } catch (error) {
      setTaskBudgetMessage(error.response?.data?.message || 'Unable to save task labor budget.');
    }
  };
  useEffect(() => {
    dispatch(fetchBMProjects());
  }, []);
  const { projectId } = useParams();
  const darkMode = useSelector(state => state.theme.darkMode);
  const projects = useSelector(state => state.bmProjects) || [];
  const currProject = projects.find(project => String(project._id) === String(projectId));

  useEffect(() => {
    if (projects.length === 0) {
      dispatch(fetchBMProjects());
    }
  }, [dispatch, projects.length]);

  if (!currProject) {
    return (
      <Container className={`${styles.projectDetails}`}>
        <h2>Project Not Found</h2>
        <p>Please check if the project exists or try selecting another project.</p>
      </Container>
    );
  }

  return (
    <Container
      fluid
      className={`${darkMode ? styles['project-details-dark'] : styles['project-details']}`}
    >
      <Row className="justify-content-center">
        <Col xs="12" lg="10">
          {/* PAGE TITLE */}
          <h1
            className={`${
              darkMode ? styles['project-details-title-dark'] : styles['project-details-title']
            } mb-2`}
          >
            {currProject.name} Dashboard
          </h1>

          {/* --------------------------- */}
          {/*   DAILY LOGGING SECTION     */}
          {/* --------------------------- */}
          <DashboardSection icon="🕒" title="Daily Logging" darkMode={darkMode}>
            <LoggingButtons darkMode={darkMode} />
          </DashboardSection>

          {/* --------------------------- */}
          {/*   ADD A NEW ITEM            */}
          {/* --------------------------- */}
          <DashboardSection icon="➕" title="Add a New Item" darkMode={darkMode}>
            <AddItemButtons darkMode={darkMode} />
          </DashboardSection>

          {/* --------------------------- */}
          {/*           TEAM              */}
          {/* --------------------------- */}
          <DashboardSection icon="👥" title="Team" darkMode={darkMode}>
            <TeamButtons projectId={projectId} darkMode={darkMode} />
          </DashboardSection>

          {/* LABOR MANAGEMENT SECTION */}
          <DashboardSection title="Labor Management" icon="💰" darkMode={darkMode}>
            <Button
              color="primary"
              type="button"
              onClick={() => {
                if (!showPayRates) {
                  void fetchPayRates();
                }
                setShowPayRates(!showPayRates);
              }}
            >
              Manage Pay Rates
            </Button>
            <Button
              color="primary"
              type="button"
              onClick={() => setShowTaskBudgets(!showTaskBudgets)}
            >
              Manage Task Budgets
            </Button>
          </DashboardSection>

          {showTaskBudgets && (
            <div
              className="mt-3 p-3 rounded"
              style={{
                backgroundColor: darkMode ? '#243447' : '#f5f5f5',
                color: darkMode ? '#fff' : '#222',
              }}
            >
              <h4>Manage Task Labor Budgets</h4>

              <div className="mb-3">
                <label htmlFor="labor-task-name">Task Name</label>
                <input
                  id="labor-task-name"
                  type="text"
                  className="form-control"
                  value={taskName}
                  onChange={e => setTaskName(e.target.value)}
                  placeholder="Enter task name"
                />
              </div>

              <div className="mb-3">
                <label htmlFor="labor-task-budget">Labor Budget ($)</label>
                <input
                  id="labor-task-budget"
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-control"
                  value={taskBudget}
                  onChange={e => setTaskBudget(e.target.value)}
                  placeholder="Enter budget amount"
                />
              </div>
              <Button color="success" type="button" onClick={saveTaskBudget}>
                Save Task Budget
              </Button>
              {taskBudgetMessage && <p>{taskBudgetMessage}</p>}
            </div>
          )}

          {showPayRates && (
            <div
              className="mt-3 p-3 rounded"
              style={{
                backgroundColor: darkMode ? '#243447' : '#f5f5f5',
                color: darkMode ? '#fff' : '#222',
              }}
            >
              <h4>Manage Hourly Pay Rates</h4>

              {payRatesLoading && <p>Loading members...</p>}

              {payRatesError && <p className="text-danger">{payRatesError}</p>}

              {!payRatesLoading && !payRatesError && payRateMembers.length === 0 && (
                <p>No project members found.</p>
              )}

              {!payRatesLoading &&
                payRateMembers.map(member => (
                  <div key={member.userId} className="d-flex align-items-center gap-3 mb-3">
                    <label htmlFor={`rate-${member.userId}`}>
                      {member.firstName} {member.lastName}
                    </label>

                    <input
                      id={`rate-${member.userId}`}
                      type="number"
                      min="0"
                      step="0.01"
                      value={member.hourlyRate ?? ''}
                      onChange={e => {
                        const value = e.target.value;

                        setPayRateMembers(previous =>
                          previous.map(item =>
                            item.userId === member.userId ? { ...item, hourlyRate: value } : item,
                          ),
                        );
                      }}
                      className="form-control"
                      style={{ maxWidth: '150px' }}
                      placeholder="Hourly rate ($)"
                    />
                  </div>
                ))}
              {!payRatesLoading && !payRatesError && payRateMembers.length > 0 && (
                <Button color="success" type="button" onClick={savePayRates}>
                  Save Pay Rates
                </Button>
              )}
            </div>
          )}

          {/* TOOLS + MATERIALS ROW */}
          <Row className={`mt-4 mb-4 g-4 ${styles.toolsMaterialRow}`}>
            {/* Rented Tools */}
            <Col md="6" className="mb-4">
              <div className={styles.sectionCardWrapper}>
                <DashboardSection icon="🚚" title="Rented Tools or Equipment" darkMode={darkMode} />
                <RentedToolsDisplay projectId={projectId} />
              </div>
            </Col>

            {/* Materials */}
            <Col md="6" className="mb-4">
              <div className={styles.sectionCardWrapper}>
                <DashboardSection
                  icon="🧱"
                  title="Materials with Quantity < 20%"
                  darkMode={darkMode}
                />
                <MaterialsDisplay projectId={projectId} />
              </div>
            </Col>
          </Row>

          {/* Project Log Section */}
          <div
            style={{
              maxWidth: '1100px',
              margin: '30px auto',
              padding: '0 15px',
            }}
          >
            <DashboardSection icon="📋" title="Members Working Today" darkMode={darkMode} />

            <div
              style={{
                background: 'white',
                borderRadius: '12px',
                boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
                overflowX: 'auto',
                padding: '10px',
              }}
            >
              <ProjectLog projectId={projectId} darkMode={darkMode} />
            </div>
          </div>
        </Col>
      </Row>
    </Container>
  );
}

export default ProjectDetails;
