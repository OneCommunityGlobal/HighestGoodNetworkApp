import { useEffect, useState } from 'react';
import { connect } from 'react-redux';
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardImg,
  CardText,
  CardTitle,
  DropdownItem,
  DropdownMenu,
  DropdownToggle,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Button as ReactStrapButton,
  Table,
  UncontrolledDropdown,
  UncontrolledPopover,
  UncontrolledTooltip,
} from 'reactstrap';
import { clearSelected } from '~/actions/badgeManagement';
import { boxStyle, boxStyleDark } from '~/styles';
import hasPermission from '../../utils/permissions';
import BadgeReport from '../Badge/BadgeReport';
import EditableInfoModal from '../UserProfile/EditableModal/EditableInfoModal';
import AssignBadgePopup from './AssignBadgePopup';
import styles from './Badge.module.css';
import FeaturedBadges from './FeaturedBadges';

import { permissions } from '../../utils/constants';

const sortBadgeCollection = badgeCollection => {
  if (!badgeCollection || !badgeCollection.length) {
    return [];
  }

  try {
    return [...badgeCollection].filter(badge => badge?.badge).sort(compareBadges);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error sorting badges:', error);
    return [];
  }
};

const compareBadges = (a, b) => {
  const rankingA = a.badge?.ranking ?? Infinity;
  const rankingB = b.badge?.ranking ?? Infinity;
  const nameA = a.badge?.badgeName ?? '';
  const nameB = b.badge?.badgeName ?? '';

  if (rankingA === 0) return 1;
  if (rankingB === 0) return -1;
  if (rankingA > rankingB) return 1;
  if (rankingA < rankingB) return -1;
  return nameA.localeCompare(nameB);
};

const countBadgeEarned = (acc, badge) => {
  if (!badge?.badge) return acc;
  if (badge.badge.badgeName === 'Personal Max' || badge.badge.type === 'Personal Max') {
    return acc + 1;
  }
  return acc + (Math.round(Number(badge.count)) || 0);
};

const BadgeDeletionMismatchNote = () => (
  <>
    <span id="mismatchExplainationTooltip" style={{ paddingLeft: '3px' }}>
      {'  '} *
    </span>
    <UncontrolledTooltip
      placement="bottom"
      target="mismatchExplainationTooltip"
      style={{ maxWidth: '300px' }}
    >
      This record contains a mismatch in the badge count and associated dates. It indicates that a
      badge has been deleted. Despite the deletion, we retain the earned date to ensure a record of
      the badge earned for historical purposes.
    </UncontrolledTooltip>
  </>
);

const BadgePopoverContent = ({ value }) => (
  <UncontrolledPopover trigger="hover" target={`popover_${value.badge._id}`}>
    <Card className="text-center">
      <div className={styles.badge_image_lg}>
        <CardImg src={value?.badge?.imageUrl} />
      </div>
      <CardBody>
        <CardTitle
          style={{ fontWeight: 'bold', fontSize: 18, color: '#285739', marginBottom: 15 }}
        >
          {value.badge?.badgeName}
        </CardTitle>
        <CardText>{value.badge?.description}</CardText>
      </CardBody>
    </Card>
  </UncontrolledPopover>
);

const formatLastModified = lastModified =>
  typeof lastModified === 'string'
    ? lastModified.substring(0, 10)
    : lastModified.toLocaleString().substring(0, 10);

const DesktopBadgeRow = ({ value, darkMode }) => (
  <tr>
    <td className={styles.badge_image_sm}>
      {' '}
      <img src={value.badge.imageUrl} id={`popover_${value.badge._id}`} alt="badge" />
    </td>
    <BadgePopoverContent value={value} />
    <td>{value.badge.badgeName}</td>
    <td>{formatLastModified(value.lastModified)}</td>
    <td style={{ display: 'flex', alignItems: 'center' }}>
      <>
        {' '}
        <UncontrolledDropdown className="me-2" direction="down">
          <DropdownToggle caret color="primary" style={darkMode ? boxStyleDark : boxStyle}>
            Dates
          </DropdownToggle>
          <DropdownMenu>
            {value.earnedDate.map((date, index) => (
              // eslint-disable-next-line react/no-array-index-key
              <DropdownItem key={`date-${value._id}-${index}`}>{date}</DropdownItem>
            ))}
          </DropdownMenu>
        </UncontrolledDropdown>
        {value?.hasBadgeDeletionImpact === true && <BadgeDeletionMismatchNote />}
      </>
    </td>
    <td>{value.count}</td>
  </tr>
);

const TabletBadgeRow = ({ value }) => (
  <tr>
    <td className={styles.badge_image_sm}>
      {' '}
      <img src={value?.badge.imageUrl} id={`popover_${value._id}`} alt="badge" />
    </td>
    <UncontrolledPopover trigger="hover" target={`popover_${value._id}`}>
      <Card className="text-center">
        <div className={styles.badge_image_lg}>
          <CardImg src={value?.badge?.imageUrl} />
        </div>
        <CardBody>
          <CardTitle
            style={{ fontWeight: 'bold', fontSize: 18, color: '#285739', marginBottom: 15 }}
          >
            {value?.badge?.badgeName}
          </CardTitle>
          <CardText>{value?.badge?.description}</CardText>
        </CardBody>
      </Card>
    </UncontrolledPopover>
    <td>{value?.badge?.badgeName}</td>
    <td>{formatLastModified(value.lastModified)}</td>
    <td>{value?.count}</td>
  </tr>
);

const SelectFeaturedModal = ({
  isOpen,
  toggle,
  darkMode,
  userProfile,
  role,
  setUserProfile,
  setOriginalUserProfile,
  handleSubmit,
  isUserSelf,
  isRecordBelongsToJaeAndUneditable,
}) => (
  <>
    <Button
      className={styles['btn--dark-sea-green']}
      onClick={toggle}
      style={darkMode ? boxStyleDark : boxStyle}
    >
      Select Featured
    </Button>
    <Modal size="lg" isOpen={isOpen} toggle={toggle} className={darkMode ? 'text-light dark-mode' : ''}>
      <ModalHeader toggle={toggle} className={darkMode ? 'bg-space-cadet' : ''}>
        Full View of Badge History
      </ModalHeader>
      <ModalBody className={darkMode ? 'bg-yinmn-blue' : ''}>
        <BadgeReport
          badges={userProfile.badgeCollection}
          userId={userProfile._id}
          role={role}
          firstName={userProfile.firstName}
          lastName={userProfile.lastName}
          close={toggle}
          setUserProfile={setUserProfile}
          setOriginalUserProfile={setOriginalUserProfile}
          handleSubmit={handleSubmit}
          isUserSelf={isUserSelf}
          isRecordBelongsToJaeAndUneditable={isRecordBelongsToJaeAndUneditable}
          darkMode={darkMode}
          personalBestMaxHrs={userProfile.personalBestMaxHrs}
        />
      </ModalBody>
    </Modal>
  </>
);

const AssignBadgesModal = ({
  isOpen,
  toggle,
  darkMode,
  allBadgeData,
  userProfile,
  setUserProfile,
  handleSubmit,
  isRecordBelongsToJaeAndUneditable,
}) => (
  <>
    <Button
      className={`${styles['btn--dark-sea-green']} mr-2`}
      onClick={toggle}
      style={darkMode ? boxStyleDark : boxStyle}
    >
      Assign Badges
    </Button>
    <Modal size="lg" isOpen={isOpen} toggle={toggle} className={darkMode ? 'text-light dark-mode' : ''}>
      <ModalHeader className={darkMode ? 'bg-space-cadet' : ''} toggle={toggle}>
        Assign Badges
      </ModalHeader>
      <ModalBody className={darkMode ? 'bg-yinmn-blue' : ''}>
        <AssignBadgePopup
          allBadgeData={allBadgeData}
          userProfile={userProfile}
          setUserProfile={setUserProfile}
          close={toggle}
          handleSubmit={handleSubmit}
          isRecordBelongsToJaeAndUneditable={isRecordBelongsToJaeAndUneditable}
        />
      </ModalBody>
    </Modal>
  </>
);

const BadgeEarnedMessage = ({ badgesEarned, subject, verb, object, onClickCount }) =>
  badgesEarned ? (
    <div>
      {/* eslint-disable-next-line jsx-a11y/anchor-is-valid */}
      Bravo! {subject} earned {/* eslint-disable-next-line jsx-a11y/anchor-is-valid */}
      <a href="#" onClick={onClickCount}>
        {badgesEarned}
      </a>{' '}
      {object}!
    </div>
  ) : (
    <div>
      {subject} {verb} {object}.
    </div>
  );

const noBadgesMessage = (authUser, displayUserId) =>
  authUser.userid === displayUserId ? 'You have' : 'This person has';

const BadgeSummaryModal = ({
  isOpen,
  toggle,
  darkMode,
  badgeCollection,
  sortedBadges,
  authUser,
  displayUserId,
}) => (
  <Modal size="lg" isOpen={isOpen} toggle={toggle} className={darkMode ? 'text-light' : ''}>
    <ModalHeader className={darkMode ? 'bg-space-cadet' : ''}>Badge Summary</ModalHeader>
    <ModalBody className={darkMode ? 'bg-yinmn-blue' : ''}>
      <div>
        {/* --- DESKTOP VERSION OF MODAL --- */}
        <div className="desktop">
          <div style={{ overflowY: 'scroll', height: '75vh' }}>
            <Table className={darkMode ? 'text-light dark-mode' : ''}>
              <thead style={{ zIndex: '10' }}>
                <tr style={{ zIndex: '10' }} className={darkMode ? 'bg-space-cadet' : ''}>
                  <th style={{ width: '93px' }}>Badge</th>
                  <th>Name</th>
                  <th style={{ width: '110px' }}>Modified</th>
                  <th style={{ width: '110px' }}>Earned Dates</th>
                  <th style={{ width: '90px' }}>Count</th>
                </tr>
              </thead>
              <tbody>
                {badgeCollection && badgeCollection.length > 0 ? (
                  sortedBadges
                    .filter(value => value?.badge)
                    .map(value => (
                      <DesktopBadgeRow key={value.badge._id} value={value} darkMode={darkMode} />
                    ))
                ) : (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center' }}>{`${noBadgesMessage(
                      authUser,
                      displayUserId,
                    )} no badges .`}</td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        </div>
        {/* --- TABLET VERSION OF MODAL --- */}
        <div className="tablet">
          <div style={{ overflow: 'auto', height: '68vh' }}>
            <Table className={darkMode ? 'text-light dark-mode' : ''}>
              <thead style={{ zIndex: '10' }}>
                <tr style={{ zIndex: '10' }} className={darkMode ? 'bg-space-cadet' : ''}>
                  <th style={{ width: '25%' }}>Badge</th>
                  <th style={{ width: '25%' }}>Name</th>
                  <th style={{ width: '25%' }}>Modified</th>
                  <th style={{ width: '25%', zIndex: '10' }}>Count</th>
                </tr>
              </thead>
              <tbody>
                {badgeCollection?.length ? (
                  sortedBadges
                    .filter(Boolean)
                    .map(value => <TabletBadgeRow key={value._id} value={value} />)
                ) : (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center' }}>{`${noBadgesMessage(
                      authUser,
                      displayUserId,
                    )} no badges.`}</td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        </div>
      </div>
    </ModalBody>
    <ModalFooter className={darkMode ? 'bg-yinmn-blue' : ''}>
      <div className="badge_summary_viz_footer">
        <ReactStrapButton
          className={`${styles['btn--dark-sea-green']} ${styles['badge_summary_viz_button']}`}
          onClick={toggle}
        >
          Close
        </ReactStrapButton>
      </div>
    </ModalFooter>
  </Modal>
);

export const Badges = props => {
  const { auth, darkMode, displayUserId, authUser } = props;

  const [isOpen, setOpen] = useState(false);
  const [isModalOpen, setModalOpen] = useState(false);
  const [isAssignOpen, setAssignOpen] = useState(false);

  const canAssignBadges =
    props.hasPermission(permissions.assignBadges) ||
    props.hasPermission(permissions.assignBadgeOthers);
  const canUpdateBadges = props.hasPermission(permissions.updateBadges);

  const [sortedBadges, setSortedBadges] = useState([]);
  const [isBadgeOpen, setIsBadgeOpen] = useState(false);

  // Added restriction: Jae's badges only editable by Jae or Owner
  const isRecordBelongsToJaeAndUneditable =
    props.isRecordBelongsToJaeAndUneditable && props.role !== 'Owner';
  // const canAssignBadges = props.hasPermission(permissions.assignBadges);
  const canModifyBadgeAmount = props.hasPermission(permissions.modifyBadgeAmount);

  const toggle = () => setOpen(!isOpen);

  const toggleBadge = () => {
    setIsBadgeOpen(!isBadgeOpen);
  };

  // xiaohan: connect to see all badges
  const assignToggle = () => {
    setAssignOpen(isAssignOpen => !isAssignOpen);
  };

  useEffect(() => {
    if (!isOpen && !isAssignOpen) {
      props.clearSelected();
    }
  }, [isOpen, isAssignOpen]);

  useEffect(() => {
    setSortedBadges(sortBadgeCollection(props.userProfile.badgeCollection));
  }, [props.userProfile.badgeCollection]);

  // Determines what congratulatory text should displayed.
  const badgesEarned = props.userProfile.badgeCollection.reduce(countBadgeEarned, 0);

  const subject = props.isUserSelf ? 'You have' : 'This person has';
  const verb = badgesEarned ? `earned ${badgesEarned}` : 'no';
  const object = badgesEarned == 1 ? 'badge' : 'badges';

  return (
    <>
      <Card id="badgeCard" className={`badgeCard ${darkMode ? 'bg-space-cadet' : ''}`}>
        <CardHeader>
          <div
            className={styles['badge-header']}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '5px',
            }}
          >
            <span>Featured Badges</span>
            <span className={styles['badge-header-title']}>
              <EditableInfoModal
                areaName="FeaturedBadgesInfoPoint"
                areaTitle="Featured Badges"
                fontSize={20}
                isPermissionPage={true}
                role={props.role}
                darkMode={darkMode}
              />
            </span>

            <div className="d-flex">
              {(props.canEdit || canUpdateBadges || canModifyBadgeAmount) && (
                <SelectFeaturedModal
                  isOpen={isOpen}
                  toggle={toggle}
                  darkMode={darkMode}
                  userProfile={props.userProfile}
                  role={props.role}
                  setUserProfile={props.setUserProfile}
                  setOriginalUserProfile={props.setOriginalUserProfile}
                  handleSubmit={props.handleSubmit}
                  isUserSelf={props.isUserSelf}
                  isRecordBelongsToJaeAndUneditable={isRecordBelongsToJaeAndUneditable}
                />
              )}
              {canAssignBadges && (
                <AssignBadgesModal
                  isOpen={isAssignOpen}
                  toggle={assignToggle}
                  darkMode={darkMode}
                  allBadgeData={props.allBadgeData}
                  userProfile={props.userProfile}
                  setUserProfile={props.setUserProfile}
                  handleSubmit={props.handleSubmit}
                  isRecordBelongsToJaeAndUneditable={isRecordBelongsToJaeAndUneditable}
                />
              )}
            </div>
          </div>
        </CardHeader>
        <CardBody style={{ overflow: 'auto' }}>
          {props.userProfile.badgeCollection.length > 0 ? (
            <FeaturedBadges
              personalBestMaxHrs={props.userProfile.personalBestMaxHrs}
              badges={props.userProfile.badgeCollection}
            />
          ) : (
            ''
          )}
        </CardBody>
        <CardFooter style={{ display: 'flex', alignItems: 'center' }}>
          <span
            style={{
              fontWeight: 'bold',
              fontSize: 18,
              color: darkMode ? '#fff' : '#285739',
            }}
          >
            <div>
              <BadgeEarnedMessage
                badgesEarned={badgesEarned}
                subject={subject}
                verb={verb}
                object={object}
                onClickCount={toggleBadge}
              />
            </div>
          </span>
          <span className="ml-2">
            <EditableInfoModal
              areaName="NumberOfBadgesInfoPoint"
              areaTitle="Number of Badges"
              role={props.role}
              fontSize={20}
              isPermissionPage={true}
              darkMode={darkMode}
            />
          </span>
        </CardFooter>
      </Card>
      <BadgeSummaryModal
        isOpen={isBadgeOpen}
        toggle={toggleBadge}
        darkMode={darkMode}
        badgeCollection={props.userProfile.badgeCollection}
        sortedBadges={sortedBadges}
        authUser={authUser}
        displayUserId={displayUserId}
      />
      {/* <UncontrolledTooltip
        placement="right"
        target="FeaturedBadgeInfo"
        style={{ backgroundColor: '#666', color: '#fff' }}
      >
        <p className="badge_info_icon_text">
          Holy Awesome, these are your profiles featured badges !!! Click &quot;Select
          Featured&quot; to bask in the glory of your COMPLETE LIST!
        </p>
        <p className="badge_info_icon_text">
          Have a number bigger than &quot;1&quot; in the bottom righthand corner of a badge?
          That&apos;s how many times you&apos;ve earned the same badge! Do your Happy Dance you
          Champion!!
        </p>
        <p className="badge_info_icon_text">
          No badges in this area? Uh, in that cases, everything said above is a bit premature. Sorry
          about that... Everyone must start somewhere, and in your case, that somewhere is with the
          big empty, desolate, bare and barren badge box below (BEDBABBBB). If we had a BEDBABBBB
          badge, you&apos;d earn it, but we don&apos;t, so this area is blank.
        </p>
        <p className="badge_info_icon_text">
          No worries though, we&apos;re sure there are other areas of your life where you are a
          Champion already. Stick with us long enough and this will be another one.
        </p>
      </UncontrolledTooltip> */}
      {/* <UncontrolledTooltip
        placement="auto"
        target="CountInfo"
        style={{ backgroundColor: '#666', color: '#fff' }}
      >
        <p className="badge_info_icon_text">
          This is the total number of badges you have earned. (Way to go Champion!) It increases if
          you earn the same badge multiple times too!
        </p>
        <p className="badge_info_icon_text">
          There are many things in life to be proud of. Some are even worth bragging about. If your
          number here is large, it definitely falls into the later category.
        </p>
      </UncontrolledTooltip> */}
    </>
  );
};

const mapDispatchToProps = dispatch => ({
  clearSelected: () => dispatch(clearSelected()),
  hasPermission: permission => dispatch(hasPermission(permission)),
});

const mapStateToProps = state => ({
  allBadgeData: state?.badge?.allBadgeData,
  auth: state.auth,
  //darkMode: state.theme.darkMode,
  authUser: state.auth.user,
});

export default connect(mapStateToProps, mapDispatchToProps)(Badges);
