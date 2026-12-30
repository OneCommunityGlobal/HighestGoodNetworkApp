import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { debounce } from 'lodash';
import { FaSearch, FaChevronDown, FaChevronUp } from 'react-icons/fa';
import { toast } from 'react-toastify';
import {
  getEventFaqs,
  createEventFaq,
  updateEventFaq,
  deleteEventFaq,
  getEventFaqErrorMessage,
} from '~/actions/eventFaqActions';
import styles from './ActivityFAQs.module.css';

const CONTACT_EMAIL = 'onecommunityglobal@gmail.com';
const EMPTY_FORM = { question: '', answer: '', category: '' };

function normalizeFaqFromApi(faq) {
  return {
    id: faq._id,
    question: faq.question || '',
    answer: faq.answer || '',
    category: faq.category || 'General',
  };
}

function ActivityFAQs() {
  const { activityid } = useParams();
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [expandedFAQ, setExpandedFAQ] = useState(null);
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredFAQs, setFilteredFAQs] = useState([]);
  // Set by the server: true only for this event's organizer or an Owner/Administrator.
  const [canManage, setCanManage] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  // The event currently open. A save or delete started on another event checks this before
  // touching state, so a slow response cannot land in the wrong event's list.
  const activeEventIdRef = useRef(activityid);

  useEffect(() => {
    activeEventIdRef.current = activityid;
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(false);
    setSaving(false);
    return () => {
      activeEventIdRef.current = null;
    };
  }, [activityid]);

  const isStillActive = eventId => activeEventIdRef.current === eventId;

  useEffect(() => {
    let isMounted = true;

    const fetchFAQs = async () => {
      setLoading(true);
      setFetchError(null);
      try {
        const result = await getEventFaqs(activityid);
        if (isMounted) {
          setFaqs(result.faqs.map(normalizeFaqFromApi));
          setCanManage(result.canManage);
        }
      } catch (err) {
        if (isMounted) {
          setFetchError(getEventFaqErrorMessage(err, 'Failed to load FAQs.'));
          setFaqs([]);
          setCanManage(false);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchFAQs();
    return () => {
      isMounted = false;
    };
  }, [activityid]);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(false);
  };

  const startEdit = faq => {
    setForm({ question: faq.question, answer: faq.answer, category: faq.category });
    setEditingId(faq.id);
    setShowForm(true);
  };

  const handleFormChange = e => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!canManage || saving) return;
    if (!form.question.trim() || !form.answer.trim()) {
      toast.error('Please enter both a question and an answer.');
      return;
    }
    const eventId = activityid;
    const faqId = editingId;
    setSaving(true);
    try {
      const payload = {
        question: form.question.trim(),
        answer: form.answer.trim(),
        category: form.category.trim() || 'General',
      };
      if (faqId) {
        const updated = normalizeFaqFromApi(await updateEventFaq(eventId, faqId, payload));
        if (!isStillActive(eventId)) return;
        setFaqs(prev => prev.map(faq => (faq.id === faqId ? updated : faq)));
        toast.success('FAQ updated.');
      } else {
        const created = normalizeFaqFromApi(await createEventFaq(eventId, payload));
        if (!isStillActive(eventId)) return;
        setFaqs(prev => [...prev, created]);
        toast.success('FAQ added.');
      }
      resetForm();
    } catch (err) {
      if (!isStillActive(eventId)) return;
      toast.error(getEventFaqErrorMessage(err, 'Failed to save FAQ.'));
    } finally {
      if (isStillActive(eventId)) setSaving(false);
    }
  };

  const handleDelete = async faq => {
    if (!canManage || saving) return;
    const eventId = activityid;
    setSaving(true);
    try {
      await deleteEventFaq(eventId, faq.id);
      if (!isStillActive(eventId)) return;
      setFaqs(prev => prev.filter(item => item.id !== faq.id));
      if (editingId === faq.id) resetForm();
      toast.success('FAQ deleted.');
    } catch (err) {
      if (!isStillActive(eventId)) return;
      toast.error(getEventFaqErrorMessage(err, 'Failed to delete FAQ.'));
    } finally {
      if (isStillActive(eventId)) setSaving(false);
    }
  };

  const toggleFAQ = faqId => {
    setExpandedFAQ(expandedFAQ === faqId ? null : faqId);
  };

  // Get unique categories for filters
  const categories = ['All', ...new Set(faqs.map(faq => faq.category))];

  // Debounced search function
  const debouncedSearch = useCallback(
    debounce((query, category, allFaqs) => {
      let filtered = allFaqs;

      // Apply category filter
      if (category !== 'All') {
        filtered = filtered.filter(faq => faq.category === category);
      }

      // Apply search filter
      if (query.trim()) {
        const lowerQuery = query.toLowerCase().trim();
        filtered = filtered.filter(
          faq =>
            faq.question.toLowerCase().includes(lowerQuery) ||
            faq.answer.toLowerCase().includes(lowerQuery),
        );
      }

      setFilteredFAQs(filtered);
    }, 300),
    [],
  );

  // Update filtered FAQs when search query, filter, or FAQs change
  useEffect(() => {
    if (faqs.length > 0) {
      debouncedSearch(searchQuery, selectedFilter, faqs);
    } else {
      setFilteredFAQs([]);
    }
  }, [searchQuery, selectedFilter, faqs, debouncedSearch]);

  // Handle search input change
  const handleSearchChange = e => {
    const query = e.target.value;
    setSearchQuery(query);
  };

  const handleContactClick = () => {
    navigator.clipboard
      .writeText(CONTACT_EMAIL)
      .then(() => toast.success('Email copied!'))
      .catch(() => toast.error('Failed to copy email.'));
  };

  // Determine empty state message
  const hasActiveFilters = searchQuery.trim() || selectedFilter !== 'All';
  const emptyStateMessage = hasActiveFilters
    ? 'No FAQs found matching your search criteria. Try adjusting your search or filters.'
    : 'No FAQs available for this event.';

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Loading FAQs...</div>
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <h1 className={styles.title}>Frequently asked questions</h1>
        </div>
        <div className={styles.noFaqs} role="alert">
          {fetchError}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Frequently asked questions</h1>
        <p className={styles.subtitle}>Answers to common questions about this event</p>
      </div>

      {canManage && (
        <div className={styles.manageSection}>
          {showForm ? (
            <form className={styles.faqForm} onSubmit={handleSubmit} aria-label="Event FAQ form">
              <label htmlFor="event-faq-question">
                <span>Question</span>
                <input
                  id="event-faq-question"
                  name="question"
                  type="text"
                  maxLength={500}
                  value={form.question}
                  onChange={handleFormChange}
                />
              </label>
              <label htmlFor="event-faq-answer">
                <span>Answer</span>
                <textarea
                  id="event-faq-answer"
                  name="answer"
                  rows={3}
                  maxLength={5000}
                  value={form.answer}
                  onChange={handleFormChange}
                />
              </label>
              <label htmlFor="event-faq-category">
                <span>Category</span>
                <input
                  id="event-faq-category"
                  name="category"
                  type="text"
                  maxLength={50}
                  placeholder="General"
                  value={form.category}
                  onChange={handleFormChange}
                />
              </label>
              <div className={styles.formActions}>
                <button type="submit" className={styles.primaryButton} disabled={saving}>
                  {editingId ? 'Save changes' : 'Add FAQ'}
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={resetForm}
                  disabled={saving}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => setShowForm(true)}
            >
              Add FAQ
            </button>
          )}
        </div>
      )}

      <div className={styles.searchSection}>
        <div className={styles.searchContainer}>
          <FaSearch className={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search"
            className={styles.searchInput}
            value={searchQuery}
            onChange={handleSearchChange}
          />
        </div>
      </div>

      <div className={styles.filterSection}>
        {categories.map(category => (
          <button
            key={category}
            type="button"
            className={`${styles.filterButton} ${
              selectedFilter === category ? styles.filterButtonActive : ''
            }`}
            onClick={() => setSelectedFilter(category)}
          >
            {category}
          </button>
        ))}
      </div>

      <div className={styles.content}>
        {filteredFAQs.length > 0 ? (
          <div className={styles.faqList}>
            {filteredFAQs.map(faq => (
              <div key={faq.id} className={styles.faqItem}>
                <button
                  type="button"
                  className={styles.faqQuestionButton}
                  onClick={() => toggleFAQ(faq.id)}
                  aria-expanded={expandedFAQ === faq.id}
                >
                  <span className={styles.faqQuestion}>{faq.question}</span>
                  {expandedFAQ === faq.id ? (
                    <FaChevronUp className={styles.faqIcon} />
                  ) : (
                    <FaChevronDown className={styles.faqIcon} />
                  )}
                </button>
                {expandedFAQ === faq.id && <div className={styles.faqAnswer}>{faq.answer}</div>}
                {canManage && (
                  <div className={styles.faqItemActions}>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={() => startEdit(faq)}
                      disabled={saving}
                      aria-label={`Edit FAQ: ${faq.question}`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={styles.dangerButton}
                      onClick={() => handleDelete(faq)}
                      disabled={saving}
                      aria-label={`Delete FAQ: ${faq.question}`}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className={styles.noFaqs}>{emptyStateMessage}</div>
        )}
      </div>

      <div className={styles.footer}>
        <p className={styles.footerText}>
          Still have questions? Feel free to{' '}
          <button type="button" className={styles.footerLink} onClick={handleContactClick}>
            contact
          </button>{' '}
          with us!
        </p>
      </div>
    </div>
  );
}

export default ActivityFAQs;
