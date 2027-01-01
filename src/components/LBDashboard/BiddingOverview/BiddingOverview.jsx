/* Version 1.0.0 */
import { useState, useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import styles from './BiddingOverview.module.css';
import { useDispatch, useSelector } from 'react-redux';
import { Modal, ModalHeader, ModalBody } from 'reactstrap';
import { toast } from 'react-toastify';
import moment from 'moment';

import logo from '../../../assets/images/logo2.png';
import Header from '../Header';
import { fetchUnitDetails, submitBid } from '../../../actions/lbdashboard/bidOverviewActions';

const BID_INSTRUCTIONS =
  "If you wish to book it in advance bid your price and leave your details below and we'll get back to you if you are our highest bidder. Make sure your starting date is at least 2 weeks from now.";

// Dates are YYYY-MM-DD strings from the date inputs, so they compare correctly as strings.
const getValidationError = ({ rentingFrom, rentingTo, name, biddingPrice }) => {
  if (!rentingFrom || !rentingTo || !name.trim() || !biddingPrice) {
    return 'Please fill in all fields.';
  }
  if (rentingFrom < moment().format('YYYY-MM-DD')) {
    return 'The start date cannot be in the past.';
  }
  if (rentingTo <= rentingFrom) {
    return 'The end date must be after the start date.';
  }
  if (Number(biddingPrice) <= 0) {
    return 'The bidding price must be greater than 0.';
  }
  return '';
};

function BiddingOverview() {
  const params = useParams();
  const { search } = useLocation();
  const listingId = params.listingId || new URLSearchParams(search).get('propertyId');
  const dispatch = useDispatch();
  const userId = useSelector(state => state.auth.user.userid);
  const { unitDetails, loading, fetchError, submitting, submitError, notifications } = useSelector(
    state => state.bidOverview,
  );

  const [rentingFrom, setRentingFrom] = useState('');
  const [rentingTo, setRentingTo] = useState('');
  const [name, setName] = useState('');
  const [biddingPrice, setBiddingPrice] = useState('');
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const darkMode = useSelector(state => state.theme.darkMode);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    setCurrentImageIndex(0);
    setValidationError('');
    if (listingId) {
      dispatch(fetchUnitDetails(listingId));
    }
  }, [dispatch, listingId]);

  const navigateImages = direction => {
    if (direction === 'next') {
      setCurrentImageIndex(prevIndex =>
        prevIndex === unitDetails.images.length - 1 ? 0 : prevIndex + 1,
      );
    } else {
      setCurrentImageIndex(prevIndex =>
        prevIndex === 0 ? unitDetails.images.length - 1 : prevIndex - 1,
      );
    }
  };

  const closeZoom = () => setIsZoomOpen(false);

  const handleBiddingPriceChange = ({ target: { value } }) => {
    // Allow only empty string or digits
    if (value === '' || /^\d+$/.test(value)) {
      setBiddingPrice(value);
    }
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (submitting) return;

    const error = getValidationError({ rentingFrom, rentingTo, name, biddingPrice });
    setValidationError(error);
    if (error) return;

    const result = await dispatch(
      submitBid(listingId, {
        user_id: userId,
        property_id: listingId,
        bid_amount: Number(biddingPrice),
        start_date: rentingFrom,
        end_date: rentingTo,
      }),
    );

    if (result) {
      toast.success('Bid submitted successfully!');
      setRentingFrom('');
      setRentingTo('');
      setName('');
      setBiddingPrice('');
    }
  };

  const loadError = listingId ? fetchError : 'No property selected.';
  if (loadError || loading || !unitDetails) {
    return (
      <div className={`${styles.biddingPage} ${darkMode ? styles.biddingPageDark : ''}`}>
        <div className={styles.pageMessage} role={loadError ? 'alert' : 'status'}>
          <p>{loadError || 'Loading...'}</p>
          {loadError && <Link to="/lbdashboard/bidding">Back to the Bidding page</Link>}
        </div>
      </div>
    );
  }

  const images = unitDetails.images || [];
  const formError = validationError || submitError;

  return (
    <div className={`${styles.biddingPage} ${darkMode ? styles.biddingPageDark : ''}`}>
      <div className={`${styles.topLogoContainer}`}>
        <img src={logo} alt="One Community Logo" className={`${styles.topLogo}`} />
      </div>
      <div className={`${styles.boxContainer}`}>
        <Header />
        <main className={`${styles.biddingContainer}`}>
          <div className={`${styles.biddingCard}`}>
            <div className={`${styles.biddingLeft}`}>
              <div className={`${styles.currentBid}`}>Current bid: ${unitDetails.price} /night</div>
              <div className={`${styles.biddingImage}`}>
                {images.length === 0 ? (
                  <div className={`${styles.noImage}`}>No images available</div>
                ) : (
                  <button
                    type="button"
                    className={`${styles.zoomTrigger}`}
                    onClick={() => setIsZoomOpen(true)}
                    aria-label="Enlarge image"
                  >
                    <img src={images[currentImageIndex]} alt={unitDetails.title} />
                    <span className={`${styles.zoomHint}`} aria-hidden="true">
                      <i className="fa fa-search-plus" />
                    </span>
                  </button>
                )}

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      className={`${styles.imageNavButton} ${styles.leftNav}`}
                      onClick={() => navigateImages('prev')}
                      aria-label="Previous image"
                    >
                      <i className="fa fa-chevron-left" />
                    </button>
                    <button
                      type="button"
                      className={`${styles.imageNavButton} ${styles.rightNav}`}
                      onClick={() => navigateImages('next')}
                      aria-label="Next image"
                    >
                      <i className="fa fa-chevron-right" />
                    </button>
                    <div className={`${styles.imageDots}`}>
                      {images.map((image, index) => (
                        <span
                          key={image} // Using unique image URL as key is correct here
                          className={`${styles.imageDot} ${
                            index === currentImageIndex ? styles.active : ''
                          }`}
                          onClick={() => setCurrentImageIndex(index)}
                          onKeyDown={e => {
                            // Added for accessibility
                            if (e.key === 'Enter' || e.key === ' ') {
                              setCurrentImageIndex(index);
                            }
                          }}
                          role="button" // Added for accessibility
                          tabIndex={0} // Added for accessibility
                          aria-label={`Go to image ${index + 1}`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className={`${styles.amenitiesContainer}`}>
                <div className={`${styles.amenitiesSection}`}>
                  <h4>Available amenities in this Unit:</h4>
                  <ol>
                    {(unitDetails.unitAmenities || []).map(amenity => (
                      <li key={amenity}>{amenity}</li>
                    ))}
                    {(unitDetails.unitAmenities || []).length === 0 && <li>None listed</li>}
                  </ol>
                </div>

                <div className={`${styles.amenitiesSection}`}>
                  <h4>Village level amenities:</h4>
                  <ol>
                    {(unitDetails.villageAmenities || []).map(amenity => (
                      // Using unique amenity string as key is correct here
                      <li key={amenity}>{amenity}</li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className={`${styles.mapLinkContainer}`}>
                <Link to="/property-map" className={`${styles.mapLink}`}>
                  <i className={`fa fa-map-marker ${styles.locationIcon}`} />
                  View on Property Map
                </Link>
              </div>
            </div>

            <div className={`${styles.biddingRight}`}>
              <div className={`${styles.unitHeader}`}>
                <h2 className={`${styles.unitTitle}`}>{unitDetails.title}</h2>
              </div>

              <p className={`${styles.unitDescription}`}>{BID_INSTRUCTIONS}</p>

              <form
                className={`${styles.biddingForm}`}
                onSubmit={handleSubmit}
                aria-label="Place a bid"
              >
                <div className={`${styles.formRowContainer}`}>
                  <div className={`${styles.formGroup} ${styles.biddingFormGroup}`}>
                    <label htmlFor="rentingFrom">Renting from:</label>
                    <div className={`${styles.inputWithIcon}`}>
                      <input
                        type="date"
                        id="rentingFrom"
                        value={rentingFrom}
                        onChange={e => setRentingFrom(e.target.value)}
                        required // Added basic validation
                      />
                    </div>
                  </div>

                  <div className={`${styles.formGroup} ${styles.biddingFormGroup}`}>
                    <label htmlFor="rentingTo">Renting to:</label>
                    <div className={`${styles.inputWithIcon}`}>
                      <input
                        type="date"
                        id="rentingTo"
                        value={rentingTo}
                        onChange={e => setRentingTo(e.target.value)}
                        required // Added basic validation
                      />
                    </div>
                  </div>
                </div>

                <div
                  className={`${styles.formGroup} ${styles.fullWidth} ${styles.biddingFormGroup}`}
                >
                  <label htmlFor="name">Name</label>
                  <input
                    type="text"
                    id="name"
                    placeholder="Your Name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    required // Added basic validation
                  />
                </div>

                <div
                  className={`${styles.formGroup} ${styles.fullWidth} ${styles.biddingFormGroup}`}
                >
                  <label htmlFor="biddingPrice">Bidding Price ($/night)</label>
                  <input
                    type="text" // Keep as text to allow custom validation logic
                    id="biddingPrice"
                    placeholder="Enter your bid amount"
                    value={biddingPrice}
                    onChange={handleBiddingPriceChange}
                    pattern="\d+"
                    title="Please enter numbers only."
                    required // Added basic validation
                  />
                </div>

                {formError && (
                  <div className={styles.submitError} role="alert">
                    {formError}
                  </div>
                )}

                <div className={`${styles.submitButtonContainer}`}>
                  <button
                    type="submit"
                    className={`${styles.submitButton1}`}
                    disabled={submitting}
                    aria-busy={submitting}
                  >
                    {submitting ? 'Submitting...' : 'Proceed to submit with details'}
                  </button>
                </div>

                {notifications.length > 0 && (
                  <ul className={styles.bidNotifications} aria-live="polite">
                    {notifications.map(({ _id, message }) => (
                      <li key={_id}>{message}</li>
                    ))}
                  </ul>
                )}
              </form>

              <div className={`${styles.biddingActions}`}>
                <button type="button" className={`${styles.actionButton} reviews-button`}>
                  <i className="fa fa-star" /> Reviews
                </button>
                <button type="button" className={`${styles.actionButton} ${styles.saveButton}`}>
                  <i className="fa fa-heart" /> Save
                </button>
                <button type="button" className={`${styles.actionButton} ${styles.chatButton}`}>
                  <i className="fa fa-comment" /> CHAT WITH HOST
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
      <Modal
        isOpen={isZoomOpen}
        toggle={closeZoom}
        size="xl"
        centered
        contentClassName={darkMode ? styles.zoomModalDark : ''}
      >
        <ModalHeader toggle={closeZoom}>
          {unitDetails.title} ({currentImageIndex + 1} of {images.length})
        </ModalHeader>
        <ModalBody className={`${styles.zoomBody}`}>
          <img
            src={images[currentImageIndex]}
            alt={`${unitDetails.title}, enlarged`}
            className={`${styles.zoomImage}`}
          />
          {images.length > 1 && (
            <>
              <button
                type="button"
                className={`${styles.imageNavButton} ${styles.leftNav}`}
                onClick={() => navigateImages('prev')}
                aria-label="Previous image"
              >
                <i className="fa fa-chevron-left" />
              </button>
              <button
                type="button"
                className={`${styles.imageNavButton} ${styles.rightNav}`}
                onClick={() => navigateImages('next')}
                aria-label="Next image"
              >
                <i className="fa fa-chevron-right" />
              </button>
            </>
          )}
        </ModalBody>
      </Modal>
    </div>
  );
}

export default BiddingOverview;
