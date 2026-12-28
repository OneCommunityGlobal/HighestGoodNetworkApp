import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useDispatch, useSelector } from 'react-redux';
import {
  Alert,
  Col,
  Container,
  ListGroup,
  ListGroupItem,
  Nav,
  NavItem,
  NavLink,
  Row,
  Spinner,
  TabContent,
  TabPane,
} from 'reactstrap';
import EditableInfoModal from '~/components/UserProfile/EditableModal/EditableInfoModal';
import { getWeeklySummariesBio } from '~/actions/weeklySummariesReport';
import hasPermission from '~/utils/permissions';
import WeeklySummariesToggleFilter from './components/WeeklySummariesToggleFilter';
import { BioSwitch } from './FormattedReport';
import { getWeekDates, navItems } from './weekTabs';
import styles from './WeeklySummariesReport.module.css';

// The filter row is shown read-only, with Bio Status on
const bioFilterState = { selectedBioStatus: true };

function BioList({ list, darkMode, onBioStatusChange }) {
  if (!list || list.loading) {
    return (
      <div className="text-center py-4">
        <Spinner color="primary" />
        <p>Loading data...</p>
      </div>
    );
  }
  if (list.failed) {
    return <Alert color="danger">The bio list could not be loaded. Please refresh the page.</Alert>;
  }
  if (list.people.length === 0) {
    return <Alert color="info">No data available for this tab.</Alert>;
  }
  return (
    <ListGroup flush>
      {list.people.map(person => (
        <ListGroupItem
          key={person._id}
          className={`px-0 ${darkMode ? 'bg-yinmn-blue text-light' : ''}`}
        >
          <div>
            <b>Name: </b>
            <span>{`${person.firstName} ${person.lastName}`}</span>
          </div>
          {/* A missing status counts as 'default' */}
          <BioSwitch
            userId={person._id}
            bioPosted={person.bioPosted || 'default'}
            onBioStatusChange={onBioStatusChange}
          />
        </ListGroupItem>
      ))}
    </ListGroup>
  );
}

function WeeklySummariesBioView() {
  const dispatch = useDispatch();
  const darkMode = useSelector(state => state.theme?.darkMode);
  const role = useSelector(state => state.auth?.user?.role);
  const [activeTab, setActiveTab] = useState(navItems[1]);
  const [listsByTab, setListsByTab] = useState({});
  const weekDates = getWeekDates();
  const weekIndex = navItems.indexOf(activeTab);
  const checkPermission = key => dispatch(hasPermission(key));

  // Skip a loading or loaded tab; a failed tab is fetched again when reopened
  useEffect(() => {
    const current = listsByTab[activeTab];
    if (current && !current.failed) return;
    const tab = activeTab;
    setListsByTab(prev => ({ ...prev, [tab]: { loading: true } }));
    dispatch(getWeeklySummariesBio(weekIndex))
      .then(people => setListsByTab(prev => ({ ...prev, [tab]: { people } })))
      .catch(() => setListsByTab(prev => ({ ...prev, [tab]: { failed: true } })));
  }, [activeTab]);

  // The same person can be on several week tabs, so update every loaded tab
  const handleBioStatusChange = (userId, bioPosted) => {
    const updateList = list =>
      list.people
        ? { people: list.people.map(p => (p._id === userId ? { ...p, bioPosted } : p)) }
        : list;
    setListsByTab(prev =>
      Object.fromEntries(Object.entries(prev).map(([tab, list]) => [tab, updateList(list)])),
    );
  };

  return (
    <Container
      fluid
      data-testid="bio-view"
      className={`container-wsr-wrapper py-3 mb-5 ${
        darkMode ? 'bg-oxford-blue text-light' : 'bg--white-smoke'
      }`}
    >
      <Row className={styles['mx-max-sm-0']}>
        <Col lg={{ size: 10, offset: 1 }}>
          <h3 className="mt-3 mb-5 d-flex align-items-center">
            <span className="mr-2">Weekly Summaries Reports page</span>
            <EditableInfoModal
              areaName="WeeklySummariesReport"
              areaTitle="Weekly Summaries Report"
              role={role}
              fontSize={24}
              isPermissionPage
              className="p-2"
              darkMode={darkMode}
            />
          </h3>
          <WeeklySummariesToggleFilter
            state={bioFilterState}
            hasPermissionToFilter={false}
            editable={false}
            formId="bioView"
            hasPermission={checkPermission}
            darkMode={darkMode}
          />
        </Col>
      </Row>
      <Row className={`mt-4 ${styles['mx-max-sm-0']}`}>
        <Col lg={{ size: 10, offset: 1 }} xs={{ size: 12 }}>
          <Nav tabs>
            {navItems.map(item => (
              <NavItem key={item}>
                <NavLink href="#" active={item === activeTab} onClick={() => setActiveTab(item)}>
                  {item}
                </NavLink>
              </NavItem>
            ))}
          </Nav>
          <TabContent
            activeTab={activeTab}
            className={`p-4 ${darkMode ? 'bg-yinmn-blue border-0' : ''}`}
          >
            <TabPane tabId={activeTab}>
              <p className="mb-2">
                From <b>{weekDates[weekIndex].fromDate}</b> to <b>{weekDates[weekIndex].toDate}</b>
              </p>
              <BioList
                list={listsByTab[activeTab]}
                darkMode={darkMode}
                onBioStatusChange={handleBioStatusChange}
              />
            </TabPane>
          </TabContent>
        </Col>
      </Row>
    </Container>
  );
}

BioList.propTypes = {
  list: PropTypes.shape({
    loading: PropTypes.bool,
    failed: PropTypes.bool,
    people: PropTypes.arrayOf(
      PropTypes.shape({
        _id: PropTypes.string.isRequired,
        firstName: PropTypes.string,
        lastName: PropTypes.string,
        bioPosted: PropTypes.string,
      }),
    ),
  }),
  darkMode: PropTypes.bool,
  onBioStatusChange: PropTypes.func,
};

export default WeeklySummariesBioView;
