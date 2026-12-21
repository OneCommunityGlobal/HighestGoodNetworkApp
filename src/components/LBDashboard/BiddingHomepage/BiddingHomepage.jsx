import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  Container,
  Row,
  Col,
  Button,
  Input,
  Dropdown,
  DropdownToggle,
  DropdownMenu,
  PaginationItem,
  PaginationLink,
  Label,
  Pagination,
} from 'reactstrap';
import { Link } from 'react-router-dom';
import { FaFilter, FaMapMarkerAlt, FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import styles from './BiddingHomepage.module.css';
import logo from '../../Collaboration/One-Community-Horizontal-Homepage-Header-980x140px-2.png';
import Header from '../Header';
import axios from 'axios';
import { toast } from 'react-toastify';
import { ENDPOINTS } from '~/utils/URL';
import { LBNavHeader, LBBackButton } from '../LBNavHeader';

const ITEMS_PER_PAGE = 6;
const END_OF_DAY_HOURS = 23;
const END_OF_DAY_MINUTES = 59;
const END_OF_DAY_SECONDS = 59;
const END_OF_DAY_MS = 999;

function BiddingHomepage() {
  const darkMode = useSelector(state => state.theme.darkMode);
  const [selectedFilter] = useState('Filter by Village');
  const [searchQuery] = useState('');

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [dateFilterDropdownOpen, setDateFilterDropdownOpen] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);

  const [propertyListings, setPropertyListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchListings = async () => {
      try {
        const { data } = await axios.get(`${ENDPOINTS.LB_BIDDING_LISTINGS}?page=1&size=100`);
        const items = data?.data?.items ?? [];
        setPropertyListings(
          items.map(item => ({
            id: item._id,
            title: item.title,
            village: item.village?.name ?? '',
            image: item.images?.[0] ?? '',
            currentBid: item.currentPrice,
            createdDate: item.createdOn,
          })),
        );
      } catch (error) {
        toast.error(error.response?.data?.error || 'Could not load bidding properties.');
      } finally {
        setLoading(false);
      }
    };

    void fetchListings();
  }, []);

  const toggleDateFilterDropdown = () => setDateFilterDropdownOpen(prevState => !prevState);

  const handleDateReset = () => {
    setStartDate('');
    setEndDate('');
    setCurrentPage(1);
  };

  const isWithinDateRange = propertyDate => {
    if (startDate) {
      const startFilterDate = new Date(startDate);
      if (propertyDate < startFilterDate) return false;
    }
    if (endDate) {
      const endFilterDate = new Date(endDate);
      endFilterDate.setHours(
        END_OF_DAY_HOURS,
        END_OF_DAY_MINUTES,
        END_OF_DAY_SECONDS,
        END_OF_DAY_MS,
      );
      if (propertyDate > endFilterDate) return false;
    }
    return true;
  };

  const filteredProperties = propertyListings.filter(property => {
    if (
      selectedFilter !== 'Filter by Village' &&
      !property.title.includes(selectedFilter.replace(' Village', ''))
    ) {
      return false;
    }

    if (
      searchQuery.trim() !== '' &&
      !property.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !property.id.toString().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }

    if (startDate || endDate) {
      const propertyDate = new Date(property.createdDate);
      if (!isWithinDateRange(propertyDate)) return false;
    }

    return true;
  });

  const totalPages = Math.ceil(filteredProperties.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const currentProperties = filteredProperties.slice(startIndex, endIndex);

  const handlePageChange = page => {
    setCurrentPage(page);
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  return (
    <div className={`${styles.biddingBg} ${darkMode ? styles['dark-mode'] : ''}`}>
      <div className={styles.logoContainer}>
        <img
          src={logo}
          alt="One Community - For The Highest Good Of All"
          className={styles.mainLogo}
        />
      </div>
      <Container fluid className={styles.biddingHomepageContainer}>
        <LBNavHeader />
        <LBBackButton />
        <Header />
        <div className={styles.navigationTabs}>
          <div className="filter-by-date d-flex align-items-center gap-3">
            <Dropdown
              isOpen={dateFilterDropdownOpen}
              toggle={toggleDateFilterDropdown}
              className={styles.dateFilter}
            >
              <DropdownToggle caret className={styles.dateDropdownToggle}>
                <FaFilter className={styles.filterIconInline} />
                Filter by Date
                {(startDate || endDate) && <span className={styles.filterActiveIndicator}>●</span>}
              </DropdownToggle>
              <DropdownMenu className={styles.dateDropdownMenu}>
                <div className={styles.dateInputsContainer}>
                  <div className={styles.dateInputGroup}>
                    <Label for="startDate" className={styles.dateLabel}>
                      Start Date:
                    </Label>
                    <Input
                      type="date"
                      id="startDate"
                      value={startDate}
                      max={endDate || undefined}
                      onChange={e => {
                        setStartDate(e.target.value);
                        setCurrentPage(1);
                      }}
                      className={styles.dateInput}
                    />
                  </div>
                  <div className={styles.dateInputGroup}>
                    <Label for="endDate" className={styles.dateLabel}>
                      End Date:
                    </Label>
                    <Input
                      type="date"
                      id="endDate"
                      value={endDate}
                      min={startDate || undefined}
                      onChange={e => {
                        setEndDate(e.target.value);
                        setCurrentPage(1);
                      }}
                      className={styles.dateInput}
                    />
                  </div>
                  {(startDate || endDate) && (
                    <div className={styles.resetBtnContainer}>
                      <Button
                        color="secondary"
                        size="sm"
                        onClick={handleDateReset}
                        className={styles.resetDateBtn}
                      >
                        Reset Dates
                      </Button>
                    </div>
                  )}
                </div>
              </DropdownMenu>
            </Dropdown>
          </div>
          <div className={styles.tabsContainer}>
            <Link to="/lbdashboard/listOverview" className={`${styles.tab} ${styles.tabInactive}`}>
              Listings Page
            </Link>
            <Link to="/lbdashboard/bidding" className={`${styles.tab} ${styles.tabActive}`}>
              Bidding Page
            </Link>
          </div>

          <div className={styles.mapLink}>
            <Link to="/lbdashboard/masterplan" className={styles.propertyMapLink}>
              <span className={styles.mapIcon} style={{ color: '#e53935' }}>
                <FaMapMarkerAlt />
              </span>{' '}
              Property Map
            </Link>
          </div>
        </div>

        <Row className={`${styles.propertyListings} mb-3`}>
          {currentProperties.length > 0 ? (
            currentProperties.map(property => (
              <Col md={4} key={property.id} className={styles.propertyCardCol}>
                <div
                  className={`${styles.propertyCardGray} ${darkMode ? styles['dark-mode'] : ''}`}
                >
                  <div className={styles.propertyImage}>
                    {property.image && <img src={property.image} alt={property.title} />}
                  </div>
                  <div className={styles.propertyInfo}>
                    <div className={styles.propertyTitleBold}>
                      {property.title}
                      {property.village && `, ${property.village}`}
                    </div>
                    <div className={styles.propertyBidInfo}>
                      Current bid:{' '}
                      <span className={styles.propertyBidAmount}>${property.currentBid}/night</span>
                    </div>
                    <Link to={`/lbdashboard/bidoverview?propertyId=${property.id}`}>
                      <Button className={styles.bidMoreBtn}>Bid more</Button>
                    </Link>
                  </div>
                </div>
              </Col>
            ))
          ) : (
            <Col xs={12} className="text-center py-5">
              <h3 className={darkMode ? 'text-light' : ''}>
                {loading ? 'Loading properties…' : 'No properties match your filter criteria'}
              </h3>
            </Col>
          )}
        </Row>

        {filteredProperties.length > ITEMS_PER_PAGE && (
          <Row className="justify-content-center mb-4">
            <Col xs="auto">
              <Pagination
                className={`${styles.customPagination} ${darkMode ? styles['dark-mode'] : ''}`}
              >
                <PaginationItem disabled={currentPage === 1}>
                  <PaginationLink onClick={handlePrevPage} aria-label="Previous page">
                    <FaChevronLeft />
                  </PaginationLink>
                </PaginationItem>

                {Array.from({ length: totalPages }, (_, index) => index + 1).map(page => (
                  <PaginationItem key={page} active={page === currentPage}>
                    <PaginationLink onClick={() => handlePageChange(page)}>{page}</PaginationLink>
                  </PaginationItem>
                ))}

                <PaginationItem disabled={currentPage === totalPages}>
                  <PaginationLink onClick={handleNextPage} aria-label="Next page">
                    <FaChevronRight />
                  </PaginationLink>
                </PaginationItem>
              </Pagination>
            </Col>
          </Row>
        )}

        <Row className="mb-3">
          <Col xs={12} className="text-center">
            <small className={`text-muted ${darkMode ? 'text-light' : ''}`}>
              Showing {startIndex + 1}-{Math.min(endIndex, filteredProperties.length)} of{' '}
              {filteredProperties.length} properties
              {currentPage > 1 && ` (Page ${currentPage} of ${totalPages})`}
            </small>
          </Col>
        </Row>
      </Container>
    </div>
  );
}

export default BiddingHomepage;
