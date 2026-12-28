import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { getEventFaqs, getEventFaqErrorMessage } from '~/actions/eventFaqActions';
import styles from './FaqSection.module.css';

// Read-only FAQ list for the selected event. Organizers edit FAQs on the activity FAQ tab.
function FaqSection() {
  const { activityid } = useParams();
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setLoadError(null);
    getEventFaqs(activityid)
      .then(result => {
        if (!isMounted) return;
        setFaqs(
          result.faqs.map(faq => ({
            id: faq._id,
            question: faq.question || '',
            answer: faq.answer || '',
            category: faq.category || 'General',
          })),
        );
      })
      .catch(err => {
        if (!isMounted) return;
        setFaqs([]);
        setLoadError(getEventFaqErrorMessage(err, 'Failed to load FAQs.'));
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [activityid]);

  const [openIndex, setOpenIndex] = useState(null);
  const [copied, setCopied] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const darkMode = useSelector(state => state.theme.darkMode);

  const toggleFaq = id => {
    setOpenIndex(openIndex === id ? null : id);
  };

  const handleContactClick = () => {
    const email = 'onecommunityglobal@gmail.com';
    navigator.clipboard
      .writeText(email)
      .then(() => setCopied(true))
      // eslint-disable-next-line no-console
      .catch(err => console.error('Failed to copy:', err));

    setTimeout(() => setCopied(false), 2000);
  };

  const handleCategoryClick = category => {
    setSelectedCategory(category);
    setOpenIndex(null);
  };

  const handleSearchChange = e => {
    setSearchTerm(e.target.value);
    setOpenIndex(null);
  };

  const filteredFaqs = faqs.filter(faq => {
    const matchesCategory = selectedCategory === 'All' || faq.category === selectedCategory;
    const matchesSearch =
      searchTerm === '' ||
      faq.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchTerm.toLowerCase());

    return matchesCategory && matchesSearch;
  });

  return (
    <div
      className={`${styles.faqContainer} ${darkMode ? styles.faqContainerDark : ''}`}
      data-testid="faq-section"
    >
      <h2 className={styles.faqTitle}>Frequently Asked Questions</h2>
      <p className={styles.faqSubtitle}>
        These are the most frequently asked questions about this event.
      </p>

      <input
        type="text"
        className={styles.faqSearch}
        placeholder="Search FAQs..."
        value={searchTerm}
        onChange={handleSearchChange}
      />

      <div className={styles.faqButtons}>
        {['All', ...new Set(faqs.map(faq => faq.category))].map(category => (
          <button
            key={category}
            type="button"
            className={`${styles.faqCategory} ${
              selectedCategory === category ? styles.active : ''
            }`}
            onClick={() => handleCategoryClick(category)}
          >
            {category}
          </button>
        ))}
      </div>

      <div className={styles.faqList}>
        {loading && (
          <div className={styles.noResults}>
            <p>Loading FAQs...</p>
          </div>
        )}
        {!loading && loadError && (
          <div className={styles.noResults} role="alert">
            <p>{loadError}</p>
          </div>
        )}
        {!loading && !loadError && filteredFaqs.length === 0 && (
          <div className={styles.noResults}>
            <p>
              {faqs.length === 0
                ? 'No FAQs have been added for this event yet.'
                : 'No FAQs found matching your criteria.'}
            </p>
          </div>
        )}
        {!loading &&
          !loadError &&
          filteredFaqs.length > 0 &&
          filteredFaqs.map(faq => (
            <div key={faq.id} className={styles.faqItem}>
              <button
                type="button"
                className={styles.faqQuestion}
                onClick={() => toggleFaq(faq.id)}
                aria-expanded={openIndex === faq.id}
              >
                {faq.question}
                <span className={`${styles.faqArrow} ${openIndex === faq.id ? styles.open : ''}`}>
                  &#9662;
                </span>
              </button>
              <div className={`${styles.faqAnswer} ${openIndex === faq.id ? styles.open : ''}`}>
                <div>{faq.answer}</div>
              </div>
            </div>
          ))}
      </div>

      <p className={styles.faqContact}>
        Still have questions? Feel free to{' '}
        <button type="button" className={styles.contactLink} onClick={handleContactClick}>
          contact us
        </button>
        .{copied && <span className={styles.copiedMessage}> Copied!</span>}
      </p>
    </div>
  );
}

export default FaqSection;
