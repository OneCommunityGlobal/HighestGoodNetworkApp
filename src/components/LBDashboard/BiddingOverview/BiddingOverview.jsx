import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import styles from './BiddingOverview.module.css';
import { useSelector } from 'react-redux';
import { Modal, ModalHeader, ModalBody } from 'reactstrap';
import axios from 'axios';
import { toast } from 'react-toastify';
import { ENDPOINTS } from '~/utils/URL';

import logo from '../../../assets/images/logo2.png';
import Header from '../Header';

const BID_INSTRUCTIONS =
  "If you wish to book it in advance bid your price and leave your details below and we'll get back to you if you are our highest bidder. Make sure your starting date is at least 2 weeks from now.";

function BiddingOverview() {
  const [rentingFrom, setRentingFrom] = useState('');
  const [rentingTo, setRentingTo] = useState('');
  const [name, setName] = useState('');
  const [biddingPrice, setBiddingPrice] = useState('');
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const darkMode = useSelector(state => state.theme.darkMode);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const location = useLocation();
  const propertyId = new URLSearchParams(location.search).get('propertyId');
  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const unitDetails = {
    title: listing?.title ?? '',
    villageName: listing?.village?.name ?? '',
    description: listing?.description ?? '',
    currentBid: listing?.currentPrice ?? 0,
    unitAmenities: listing?.amenities ?? [],
    villageAmenities: listing?.village?.amenities ?? [],
    images: listing?.images ?? [],
  };

  const navigateImages = direction => {
    if (unitDetails.images.length < 2) return;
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

  useEffect(() => {
    if (!propertyId) {
      setLoadError('No property selected.');
      setLoading(false);
      return;
    }

    const fetchUnitDetails = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const { data } = await axios.get(ENDPOINTS.LB_BIDDING_BY_ID(propertyId));
        setListing(data.data);
        setCurrentImageIndex(0);
      } catch (error) {
        const status = error.response?.status;
        setLoadError(
          status === 400 || status === 404
            ? 'Property not found.'
            : 'Could not load property details. Please try again.',
        );
      } finally {
        setLoading(false);
      }
    };

    void fetchUnitDetails();
  }, [propertyId]);

  const handleSubmit = async e => {
    e.preventDefault();
    if (rentingTo <= rentingFrom) {
      toast.error('"Renting to" must be after "Renting from".');
      return;
    }

    setSubmitting(true);
    try {
      await axios.post(ENDPOINTS.LB_PLACE_BID(propertyId), {
        name,
        startDate: rentingFrom,
        endDate: rentingTo,
        bidAmount: Number(biddingPrice),
      });
      toast.success('Your bid was placed.');
      setListing(prev => ({ ...prev, currentPrice: Number(biddingPrice) }));
      setBiddingPrice('');
    } catch (error) {
      const { status, data } = error.response || {};
      if (status === 401) {
        toast.error('Please log in to place a bid.');
      } else {
        toast.error(data?.message || data?.errors?.[0]?.msg || 'Could not place your bid.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`${styles.biddingPage} ${darkMode ? styles.biddingPageDark : ''}`}>
      <div className={`${styles.topLogoContainer}`}>
        <img src={logo} alt="One Community Logo" className={`${styles.topLogo}`} />
      </div>
      <div className={`${styles.boxContainer}`}>
        <Header />
        <main className={`${styles.biddingContainer}`}>
          {loading && <p className={`${styles.statusMessage}`}>Loading property…</p>}
          {!loading && loadError && <p className={`${styles.statusMessage}`}>{loadError}</p>}
          {!loading && !loadError && listing && (
            <div className={`${styles.biddingCard}`}>
              <div className={`${styles.biddingLeft}`}>
                <div className={`${styles.currentBid}`}>
                  Current bid: ${unitDetails.currentBid} /night
                </div>
                <div className={`${styles.biddingImage}`}>
                  {unitDetails.images.length === 0 ? (
                    <div className={`${styles.noImage}`}>No images available</div>
                  ) : (
                    <button
                      type="button"
                      className={`${styles.zoomTrigger}`}
                      onClick={() => setIsZoomOpen(true)}
                      aria-label="Enlarge image"
                    >
                      <img
                        src={unitDetails.images[currentImageIndex]}
                        alt={`${unitDetails.title}, ${unitDetails.villageName}`}
                      />
                      <span className={`${styles.zoomHint}`} aria-hidden="true">
                        <i className="fa fa-search-plus" />
                      </span>
                    </button>
                  )}

                  {unitDetails.images.length > 1 && (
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
                        {unitDetails.images.map((image, index) => (
                          <span
                            key={image}
                            className={`image-dot ${index === currentImageIndex ? 'active' : ''}`}
                            onClick={() => setCurrentImageIndex(index)}
                            onKeyDown={e => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                setCurrentImageIndex(index);
                              }
                            }}
                            role="button"
                            tabIndex={0}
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
                      {unitDetails.unitAmenities.map(amenity => (
                        <li key={amenity}>{amenity}</li>
                      ))}
                      {unitDetails.unitAmenities.length === 0 && <li>None listed</li>}
                    </ol>
                  </div>

                  <div className={`${styles.amenitiesSection}`}>
                    <h4>Village level amenities:</h4>
                    <ol>
                      {unitDetails.villageAmenities.map(amenity => (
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
                  <h3 className={`${styles.unitSubtitle}`}>{unitDetails.villageName}</h3>
                </div>

                {unitDetails.description && (
                  <p className={`${styles.unitDescription}`}>{unitDetails.description}</p>
                )}

                <p className={`${styles.unitDescription}`}>{BID_INSTRUCTIONS}</p>

                <form className={`${styles.biddingForm}`} onSubmit={handleSubmit}>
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
                      placeholder={`Higher than $${unitDetails.currentBid}`}
                      value={biddingPrice}
                      onChange={handleBiddingPriceChange}
                      pattern="\d+"
                      title="Please enter numbers only."
                      required // Added basic validation
                    />
                  </div>

                  <div className={`${styles.submitButtonContainer}`}>
                    <button
                      type="submit"
                      className={`${styles.submitButton1}`}
                      disabled={submitting}
                    >
                      {submitting ? 'Submitting…' : 'Proceed to submit with details'}
                    </button>
                  </div>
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
          )}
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
          {unitDetails.title}, {unitDetails.villageName} ({currentImageIndex + 1} of{' '}
          {unitDetails.images.length})
        </ModalHeader>
        <ModalBody className={`${styles.zoomBody}`}>
          <img
            src={unitDetails.images[currentImageIndex]}
            alt={`${unitDetails.title}, ${unitDetails.villageName}, enlarged`}
            className={`${styles.zoomImage}`}
          />
          {unitDetails.images.length > 1 && (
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
