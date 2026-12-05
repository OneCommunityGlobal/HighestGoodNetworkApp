import axios from 'axios';
import PropTypes from 'prop-types';
import React, { useCallback, useState } from 'react';
import {
  FaExclamationTriangle,
  FaEye,
  FaImage,
  FaPaperPlane,
  FaTimes,
  FaTrash,
  FaUpload,
} from 'react-icons/fa';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import {
  Alert,
  Button,
  Form,
  FormGroup,
  Input,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from 'reactstrap';
import { ENDPOINTS } from '~/utils/URL';

// Email template CSS - kept as string constant for inline email use
const EMAIL_TEMPLATE_STYLES = `
  body {
    font-family: Arial, Helvetica, sans-serif;
    line-height: 1.6;
    color: #333333;
    margin: 0;
    padding: 0;
    background-color: #f4f4f4;
  }
  .email-wrapper {
    max-width: 600px;
    margin: 0 auto;
    background-color: #ffffff;
    box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  }
  .email-header {
    background-color: #2c5aa0;
    padding: 30px 20px;
    text-align: center;
  }
  .email-header h1 {
    color: #ffffff;
    margin: 0;
    font-size: 28px;
    font-weight: bold;
  }
  .email-header .date {
    color: #e0e7ff;
    margin: 8px 0 0 0;
    font-size: 16px;
  }
  .header-image-section {
    padding: 30px 20px;
    background-color: #f8f9fa;
  }
  .header-image {
    width: 100%;
    max-width: 560px;
    height: auto;
    display: block;
    margin: 0 auto;
    border-radius: 8px;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  }
  .content {
    padding: 30px;
  }
  .content p {
    margin: 0 0 15px 0;
    line-height: 1.6;
  }
  .video-section {
    margin: 25px 0;
    text-align: center;
  }
  .video-title {
    font-size: 18px;
    font-weight: bold;
    color: #2c5aa0;
    margin-bottom: 15px;
  }
  .video-thumbnail {
    width: 100%;
    max-width: 560px;
    height: auto;
    border: 2px solid #e0e0e0;
    border-radius: 4px;
  }
  .video-link {
    display: inline-block;
    margin-top: 15px;
    padding: 12px 30px;
    background-color: #2c5aa0;
    color: #ffffff !important;
    text-decoration: none;
    border-radius: 4px;
    font-weight: bold;
  }
  .love-section {
    margin: 30px 0;
    padding: 20px;
    background-color: #f8f9fa;
    border-left: 4px solid #2c5aa0;
  }
  .love-section p {
    margin: 0 0 10px 0;
  }
  .love-section a {
    color: #2c5aa0;
    text-decoration: none;
  }
  .social-links {
    text-align: center;
    padding: 20px;
    background-color: #f8f9fa;
    border-top: 1px solid #e0e0e0;
  }
  .social-links a {
    display: inline-block;
    margin: 0 10px;
    color: #2c5aa0;
    text-decoration: none;
  }
  .footer {
    text-align: center;
    padding: 20px;
    background-color: #2c5aa0;
    color: #ffffff;
    font-size: 12px;
  }
  .footer a {
    color: #ffffff;
    text-decoration: underline;
  }
  .footer p {
    margin: 5px 0;
  }
`;

// Gmail clips messages larger than ~102 KB, which hides the footer and unsubscribe link.
// Keep a safety margin below that limit.
const MAX_EMAIL_HTML_BYTES = 100 * 1024;

// Email clients such as Gmail and Outlook block images embedded as data: URIs, so the
// header image must be a link to an image hosted online.
const HOSTED_IMAGE_REQUIRED_MESSAGE =
  'Please use a link to an image hosted online (starting with https://). Gmail and other email clients do not show uploaded image files.';

const isHostedImageUrl = value => /^https?:\/\//i.test(String(value || '').trim());

const getImageUploadPrompt = imageDragging => {
  if (imageDragging) {
    return 'Drop image here';
  }

  return 'Drag an image from a web page here';
};

const getVideoUploadPrompt = videoDragging => {
  if (videoDragging) {
    return 'Drop YouTube link here!';
  }

  return 'Drag & drop YouTube link here';
};
const WeeklyUpdateComposer = ({ onClose }) => {
  const darkMode = useSelector(state => state.theme.darkMode);
  const currentUser = useSelector(state => state.auth?.user);
  // Form state - only what changes each week
  const [headerImage, setHeaderImage] = useState('');
  const [introParagraph, setIntroParagraph] = useState('');
  const [youtubeLink, setYoutubeLink] = useState('');
  const [closingParagraph, setClosingParagraph] = useState('');

  // Distribution state
  const [emailDistribution, setEmailDistribution] = useState('broadcast'); // Default to broadcast
  const [recipients, setRecipients] = useState('');

  // UI state
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [recipientList, setRecipientList] = useState([]);
  const [imagePreview, setImagePreview] = useState('');
  const [imageDragging, setImageDragging] = useState(false);
  const [videoDragging, setVideoDragging] = useState(false);

  // Email validation
  const validateEmail = useCallback(email => {
    if (!email || typeof email !== 'string') return false;
    const atIndex = email.indexOf('@');
    if (atIndex <= 0) return false;
    const dotIndex = email.lastIndexOf('.');
    return dotIndex > atIndex + 1 && dotIndex < email.length - 1;
  }, []);

  // Parse recipients
  const parseRecipients = useCallback(recipientText => {
    if (!recipientText || typeof recipientText !== 'string') return [];
    return recipientText
      .split(/[,;\n]/)
      .map(email => email.trim())
      .filter(email => email.length > 0);
  }, []);

  // Handle image URL change
  const handleImageUrlChange = useCallback(url => {
    setHeaderImage(url);
    setImagePreview(url);
  }, []);

  // Handle image drag-and-drop: accept an image dragged from a web page (its link),
  // but not image files, since email clients don't show embedded image data.
  const handleImageDrop = useCallback(
    e => {
      e.preventDefault();
      e.stopPropagation();
      setImageDragging(false);

      const droppedUrl = (
        e.dataTransfer?.getData('text/uri-list') ||
        e.dataTransfer?.getData('text/plain') ||
        ''
      )
        .split('\n')[0]
        .trim();

      if (isHostedImageUrl(droppedUrl)) {
        handleImageUrlChange(droppedUrl);
        toast.success('Image link added!');
        return;
      }

      if (e.dataTransfer?.files?.length) {
        toast.error(HOSTED_IMAGE_REQUIRED_MESSAGE);
        return;
      }

      toast.info('Please drop an image from a web page or paste its link below');
    },
    [handleImageUrlChange],
  );

  const handleImageDragOver = useCallback(e => {
    e.preventDefault();
    e.stopPropagation();
    setImageDragging(true);
  }, []);

  const handleImageDragLeave = useCallback(e => {
    e.preventDefault();
    e.stopPropagation();
    setImageDragging(false);
  }, []);

  // Handle video file drop (for YouTube thumbnail extraction)
  const handleVideoDrop = useCallback(e => {
    e.preventDefault();
    e.stopPropagation();
    setVideoDragging(false);

    // Check if it's a URL from clipboard
    const url = e.dataTransfer.getData('text/plain');
    if (url && url.includes('youtube.com')) {
      setYoutubeLink(url);
      toast.success('YouTube link added!');
    } else {
      toast.info('Please paste a YouTube URL instead');
    }
  }, []);

  const handleVideoDragOver = useCallback(e => {
    e.preventDefault();
    e.stopPropagation();
    setVideoDragging(true);
  }, []);

  const handleVideoDragLeave = useCallback(e => {
    e.preventDefault();
    e.stopPropagation();
    setVideoDragging(false);
  }, []);

  // Extract YouTube video ID
  const extractYouTubeId = useCallback(url => {
    const match = url.match(
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    );
    return match ? match[1] : null;
  }, []);

  // Get YouTube thumbnail (hqdefault exists for every video; maxresdefault does not)
  const getYouTubeThumbnail = useCallback(
    url => {
      const videoId = extractYouTubeId(url);
      return videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : null;
    },
    [extractYouTubeId],
  );

  const getYouTubeValidationError = useCallback(
    url => {
      if (!url.trim()) {
        return 'YouTube link is required';
      }

      return extractYouTubeId(url) ? '' : 'Please enter a valid YouTube URL';
    },
    [extractYouTubeId],
  );

  const getRecipientValidationResult = useCallback(
    recipientText => {
      if (!recipientText.trim()) {
        return { error: 'Please enter at least one recipient', recipientEmails: [] };
      }

      const recipientEmails = parseRecipients(recipientText);

      if (recipientEmails.length === 0) {
        return { error: 'Please enter at least one valid email address', recipientEmails };
      }

      const invalidEmails = recipientEmails.filter(email => !validateEmail(email));

      if (invalidEmails.length > 0) {
        return {
          error: `Invalid email addresses: ${invalidEmails.join(', ')}`,
          recipientEmails,
        };
      }

      return { error: '', recipientEmails };
    },
    [parseRecipients, validateEmail],
  );

  // Validate form
  const validateForm = useCallback(() => {
    const errors = {};

    if (!headerImage.trim()) {
      errors.headerImage = 'Header image is required';
    } else if (!isHostedImageUrl(headerImage)) {
      errors.headerImage = HOSTED_IMAGE_REQUIRED_MESSAGE;
    }

    if (!introParagraph.trim()) {
      errors.introParagraph = 'Intro paragraph is required';
    }

    const youtubeError = getYouTubeValidationError(youtubeLink);
    if (youtubeError) {
      errors.youtubeLink = youtubeError;
    }

    if (!closingParagraph.trim()) {
      errors.closingParagraph = 'Closing paragraph is required';
    }

    // Validate recipients for specific distribution
    if (emailDistribution === 'specific') {
      const { error, recipientEmails } = getRecipientValidationResult(recipients);

      if (error) {
        errors.recipients = error;
      } else {
        setRecipientList(recipientEmails);
      }
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  }, [
    headerImage,
    introParagraph,
    youtubeLink,
    closingParagraph,
    emailDistribution,
    recipients,
    getRecipientValidationResult,
    getYouTubeValidationError,
  ]);

  // Generate HTML email content - using CSS classes
  const generateEmailHTML = useCallback(() => {
    const videoThumbnail = getYouTubeThumbnail(youtubeLink);
    const currentDate = new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>One Community Weekly Progress Update - ${currentDate}</title>
  <style>
    ${EMAIL_TEMPLATE_STYLES}
  </style>
</head>
<body>
  <div class="email-wrapper">
    <!-- Header with Title -->
    <div class="email-header">
      <h1>This Week's Update</h1>
      <p class="date">${currentDate}</p>
    </div>
    
    <!-- Header Image -->
    <div class="header-image-section">
      <img src="${headerImage}" alt="One Community Header" class="header-image" />
    </div>
    
    <!-- Main Content -->
    <div class="content">
      <!-- Intro Paragraph -->
      <p>${introParagraph.replaceAll(/\n/g, '<br>')}</p>
      
    <!-- Video Section: the thumbnail and the button both link to the video. No overlaid play
         button, since email clients ignore the positioning it needs. -->
    <div class="video-section">
      <div class="video-title">This Week's Video Topic:</div>
      <a href="${youtubeLink}" target="_blank" style="display: inline-block; text-decoration: none;">
        <img src="${videoThumbnail}" alt="Video Thumbnail" class="video-thumbnail" />
      </a>
      <br>
      <a href="${youtubeLink}" class="video-link" target="_blank">
        ▶️ Click Here for the Video on This Topic
      </a>
    </div>
      
      <!-- Closing Paragraph -->
      <p>${closingParagraph.replaceAll(/\n/g, '<br>')}</p>
      
      <!-- Love What We're Doing Section -->
      <div class="love-section">
        <p><strong>Love what we're doing?</strong></p>
        <p><a href="https://www.onecommunityglobal.org/donate" target="_blank">Click here to support us</a></p>
        <p><a href="https://www.onecommunityglobal.org/open-source-project-hub" target="_blank">Click here to see open source resources</a></p>
        <p><a href="https://www.onecommunityglobal.org/volunteer" target="_blank">Click here to join the team</a></p>
      </div>
    </div>
    
    <!-- Social Media Links -->
    <div class="social-links">
      <a href="https://www.facebook.com/OneCommunityCommunity" target="_blank">Facebook</a> | 
      <a href="https://twitter.com/1CommunityGlobal" target="_blank">Twitter</a> | 
      <a href="https://www.instagram.com/onecommunityglobal/" target="_blank">Instagram</a> | 
      <a href="https://www.linkedin.com/company/one-community-global" target="_blank">LinkedIn</a> | 
      <a href="https://www.youtube.com/onecommunityorg" target="_blank">YouTube</a>
    </div>
    
    <!-- Footer -->
    <div class="footer">
      <p>One Community Global | Creating a New Perspective for Humanity</p>
      <p><a href="${window.location.origin}/unsubscribe">Unsubscribe from these emails</a></p>
      <p>© ${new Date().getFullYear()} One Community. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
    `.trim();
  }, [headerImage, introParagraph, youtubeLink, closingParagraph, getYouTubeThumbnail]);

  // Handle preview
  const handlePreview = useCallback(() => {
    if (!validateForm()) {
      toast.warning('Please fill in all required fields', { autoClose: 3000 });
      return;
    }

    // Block emails Gmail would clip, since that would hide the footer and unsubscribe link
    const emailSizeBytes = new Blob([generateEmailHTML()]).size;
    if (emailSizeBytes > MAX_EMAIL_HTML_BYTES) {
      const message = `This email is ${Math.ceil(
        emailSizeBytes / 1024,
      )} KB. Gmail cuts off emails over about 100 KB, which would hide the footer and unsubscribe link. Please shorten the text.`;
      setValidationErrors({ general: message });
      toast.error(message);
      return;
    }

    setShowPreviewModal(true);
  }, [validateForm, generateEmailHTML]);

  // Handle send
  const handleSend = useCallback(async () => {
    setIsSending(true);

    try {
      const htmlContent = generateEmailHTML();
      const currentDate = new Date().toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
      const subject = `One Community Weekly Progress Update - ${currentDate}`;

      // Get current user for requestor
      if (!currentUser || !currentUser.userid) {
        throw new Error('User authentication required');
      }

      const requestor = {
        requestorId: currentUser.userid,
        email: currentUser.email,
        role: currentUser.role,
      };

      // Send email
      const payload =
        emailDistribution === 'broadcast'
          ? {
              subject: subject,
              html: htmlContent,
              requestor,
            }
          : {
              to: recipientList,
              subject: subject,
              html: htmlContent,
              requestor,
            };

      const endpoint =
        emailDistribution === 'broadcast' ? ENDPOINTS.BROADCAST_EMAILS : ENDPOINTS.POST_EMAILS;

      await axios.post(endpoint, payload);

      const recipientCount =
        emailDistribution === 'broadcast'
          ? 'all subscribers'
          : `${recipientList.length} recipient(s)`;

      toast.success(`Weekly update sent successfully to ${recipientCount}!`);

      // Reset form
      setShowPreviewModal(false);
      setHeaderImage('');
      setImagePreview('');
      setIntroParagraph('');
      setYoutubeLink('');
      setClosingParagraph('');
      setRecipients('');
      setRecipientList([]);
      setValidationErrors({});
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Unknown error';
      toast.error(`Failed to send: ${errorMessage}`);
      setValidationErrors({ general: errorMessage });
    } finally {
      setIsSending(false);
    }
  }, [emailDistribution, recipientList, generateEmailHTML, currentUser]);
  let composerThemeClass = 'weekly-update-composer light-mode';

  if (darkMode) {
    composerThemeClass = 'weekly-update-composer dark-mode';
  }

  let imageDropZoneBackgroundColor = '#f9fafb';
  let imageDropZoneBorder = '2px dashed #d1d5db';
  let imageUploadIconColor = '#9ca3af';
  let imageUploadTextColor = '#6b7280';
  const imageUploadPrompt = getImageUploadPrompt(imageDragging);

  if (darkMode) {
    imageDropZoneBackgroundColor = '#2d2d2d';
    imageDropZoneBorder = '2px dashed #666';
    imageUploadIconColor = '#d1d5db';
    imageUploadTextColor = '#e5e7eb';
  }

  if (imageDragging) {
    imageDropZoneBackgroundColor = darkMode ? '#26374a' : '#eff6ff';
    imageDropZoneBorder = '3px dashed #3b82f6';
    imageUploadIconColor = '#60a5fa';
    imageUploadTextColor = '#60a5fa';
  }
  const videoUploadPrompt = getVideoUploadPrompt(videoDragging);

  let videoDropZoneBackgroundColor = '#f9fafb';
  let videoDropZoneBorder = '2px dashed #d1d5db';
  let videoUploadIconColor = '#9ca3af';
  let videoUploadTextColor = '#6b7280';

  if (darkMode) {
    videoDropZoneBackgroundColor = '#2d2d2d';
    videoDropZoneBorder = '2px dashed #666';
    videoUploadIconColor = '#d1d5db';
    videoUploadTextColor = '#e5e7eb';
  }

  if (videoDragging) {
    videoDropZoneBackgroundColor = darkMode ? '#452626' : '#fef2f2';
    videoDropZoneBorder = '3px dashed #ef4444';
    videoUploadIconColor = '#f87171';
    videoUploadTextColor = '#f87171';
  }

  return (
    <div className={composerThemeClass}>
      <div className="page-title-container mb-3">
        <h2 className="page-title">📰 Weekly Progress Update</h2>
        <p className="text-muted">Fill in the 4 fields below - everything else is automatic!</p>
      </div>

      {/* General Error */}
      {validationErrors.general && (
        <Alert color="danger" className="mb-3">
          <FaExclamationTriangle className="me-2" />
          {validationErrors.general}
        </Alert>
      )}

      <Form>
        {/* 1. Header Image */}
        <FormGroup>
          <Label>1. Header Image *</Label>

          {/* Drop zone for an image dragged from a web page (its link is used) */}
          <div
            aria-label="Drop a header image from a web page"
            onDrop={handleImageDrop}
            onDragOver={handleImageDragOver}
            onDragLeave={handleImageDragLeave}
            style={{
              display: 'block',
              width: '100%',
              border: imageDropZoneBorder,
              borderRadius: '8px',
              padding: '30px',
              textAlign: 'center',
              backgroundColor: imageDropZoneBackgroundColor,
              transition: 'all 0.2s',
            }}
          >
            <FaUpload size={32} color={imageUploadIconColor} />

            <p
              style={{
                margin: '10px 0',
                color: imageUploadTextColor,
              }}
            >
              {imageUploadPrompt}
            </p>

            <small style={{ color: darkMode ? '#d1d5db' : '#6b7280' }}>
              or paste its link below
            </small>
          </div>
          <Input
            type="url"
            value={headerImage}
            onChange={e => handleImageUrlChange(e.target.value)}
            invalid={!!validationErrors.headerImage}
            placeholder="Paste image URL here (e.g., https://example.com/image.jpg)"
          />

          {validationErrors.headerImage && (
            <div className="invalid-feedback d-block">{validationErrors.headerImage}</div>
          )}

          <small className="text-muted d-block mt-1">
            <FaImage className="me-1" />
            Use an image hosted online (https://...). Gmail and other email clients don&apos;t show
            uploaded image files.
          </small>

          {/* Image Preview */}
          {imagePreview && (
            <div className="mt-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <Label className="mb-0">Preview:</Label>
                <Button
                  type="button"
                  color="danger"
                  size="sm"
                  onClick={() => {
                    setHeaderImage('');
                    setImagePreview('');
                    setValidationErrors(prev => ({
                      ...prev,
                      headerImage: null,
                    }));
                  }}
                >
                  <FaTrash className="me-1" />
                  Delete Image
                </Button>
              </div>

              <img
                src={imagePreview}
                alt="Header preview"
                style={{
                  width: '100%',
                  maxWidth: '600px',
                  height: 'auto',
                  border: '1px solid #dee2e6',
                  borderRadius: '4px',
                }}
                onError={() => {
                  toast.error('Invalid image URL');
                  setImagePreview('');
                  setHeaderImage('');
                }}
              />
            </div>
          )}
        </FormGroup>

        {/* 2. Intro Paragraph */}
        <FormGroup>
          <Label>2. Opening Paragraph *</Label>
          <Input
            type="textarea"
            rows={4}
            value={introParagraph}
            onChange={e => setIntroParagraph(e.target.value)}
            invalid={!!validationErrors.introParagraph}
            placeholder="Enter the opening paragraph here..."
          />
          {validationErrors.introParagraph && (
            <div className="invalid-feedback d-block">{validationErrors.introParagraph}</div>
          )}
        </FormGroup>

        {/* 3. YouTube Link */}
        <FormGroup>
          <Label>3. YouTube Video Link *</Label>

          {/* Drag & Drop Zone for YouTube */}
          <div
            onDrop={handleVideoDrop}
            onDragOver={handleVideoDragOver}
            onDragLeave={handleVideoDragLeave}
            style={{
              border: videoDropZoneBorder,
              borderRadius: '8px',
              padding: '30px',
              textAlign: 'center',
              backgroundColor: videoDropZoneBackgroundColor,
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
          >
            <FaImage size={32} color={videoUploadIconColor} />

            <p
              style={{
                margin: '10px 0',
                color: videoUploadTextColor,
              }}
            >
              {videoUploadPrompt}
            </p>

            <small style={{ color: darkMode ? '#d1d5db' : '#6b7280' }}>or paste URL below</small>
          </div>

          <Input
            type="url"
            value={youtubeLink}
            onChange={e => setYoutubeLink(e.target.value)}
            invalid={!!validationErrors.youtubeLink}
            placeholder="Or paste YouTube URL: https://youtube.com/watch?v=..."
          />

          {validationErrors.youtubeLink && (
            <div className="invalid-feedback d-block">{validationErrors.youtubeLink}</div>
          )}

          {youtubeLink && extractYouTubeId(youtubeLink) && (
            <small className="text-success d-block mt-1">✓ Valid YouTube link detected</small>
          )}

          {/* YouTube Thumbnail Preview */}
          {youtubeLink && extractYouTubeId(youtubeLink) && (
            <div className="mt-3">
              <Label>Video Thumbnail Preview:</Label>
              <img
                src={getYouTubeThumbnail(youtubeLink)}
                alt="Video thumbnail"
                style={{
                  width: '100%',
                  maxWidth: '560px',
                  height: 'auto',
                  border: '1px solid #dee2e6',
                  borderRadius: '4px',
                }}
              />
            </div>
          )}
        </FormGroup>

        {/* 4. Closing Paragraph */}
        <FormGroup>
          <Label>4. Closing Paragraph *</Label>
          <Input
            type="textarea"
            rows={4}
            value={closingParagraph}
            onChange={e => setClosingParagraph(e.target.value)}
            invalid={!!validationErrors.closingParagraph}
            placeholder="Enter the closing paragraph here..."
          />
          {validationErrors.closingParagraph && (
            <div className="invalid-feedback d-block">{validationErrors.closingParagraph}</div>
          )}
        </FormGroup>

        {/* Email Distribution */}
        <FormGroup className="mt-4">
          <Label className="form-label">Send To: *</Label>
          <div className="distribution-options">
            <label
              className={`distribution-option ${
                emailDistribution === 'broadcast' ? 'selected' : ''
              }`}
            >
              <input
                type="radio"
                name="emailDistribution"
                value="broadcast"
                checked={emailDistribution === 'broadcast'}
                onChange={() => {
                  setEmailDistribution('broadcast');
                  setValidationErrors(prev => ({ ...prev, recipients: null }));
                  setRecipientList([]);
                }}
              />
              <span className="option-icon mx-2">🚀</span>
              All Subscribers (Recommended)
            </label>
            <label
              className={`distribution-option ${
                emailDistribution === 'specific' ? 'selected' : ''
              }`}
            >
              <input
                type="radio"
                name="emailDistribution"
                value="specific"
                checked={emailDistribution === 'specific'}
                onChange={() => setEmailDistribution('specific')}
              />
              <span className="option-icon mx-2">✏️</span>
              Specific Recipients (for testing)
            </label>
          </div>

          {/* Recipients field for specific distribution */}
          {emailDistribution === 'specific' && (
            <FormGroup className="mt-3">
              <Label>Test Recipients</Label>
              <Input
                type="textarea"
                rows={3}
                value={recipients}
                onChange={e => setRecipients(e.target.value)}
                invalid={!!validationErrors.recipients}
                placeholder="Enter test email addresses separated by commas"
              />
              {validationErrors.recipients && (
                <div className="invalid-feedback d-block">{validationErrors.recipients}</div>
              )}
            </FormGroup>
          )}
        </FormGroup>

        {/* Action Buttons */}
        <div className="d-flex gap-2 mt-4">
          <Button color="primary" onClick={handlePreview} size="lg">
            <FaEye className="me-2" />
            Preview & Send
          </Button>
          {onClose && (
            <Button color="secondary" onClick={onClose}>
              <FaTimes className="me-2" />
              Cancel
            </Button>
          )}
        </div>
      </Form>

      {/* Preview Modal */}
      <Modal
        isOpen={showPreviewModal}
        toggle={() => !isSending && setShowPreviewModal(false)}
        size="lg"
        centered
      >
        <ModalHeader toggle={() => !isSending && setShowPreviewModal(false)}>
          Preview Weekly Progress Update
        </ModalHeader>
        <ModalBody>
          <Alert
            color="info"
            className="mb-3"
            style={
              darkMode
                ? { backgroundColor: '#1e3a5f', borderColor: '#2c5282', color: '#e2e8f0' }
                : undefined
            }
          >
            <strong>Sending to:</strong>{' '}
            {emailDistribution === 'broadcast'
              ? 'All subscribers on your email list'
              : `${recipientList.length} test recipient(s)`}
          </Alert>

          {/* Rendered in an iframe so the app's dark-mode styles can't override the email's own
              styles, and the preview matches what recipients receive */}
          <iframe
            title="Weekly update email preview"
            className="mt-2 border rounded"
            srcDoc={generateEmailHTML()}
            sandbox=""
            style={{
              width: '100%',
              height: '500px',
              backgroundColor: '#f4f4f4',
            }}
          />
        </ModalBody>
        <ModalFooter>
          <Button color="secondary" onClick={() => setShowPreviewModal(false)} disabled={isSending}>
            Back to Edit
          </Button>
          <Button color="primary" onClick={handleSend} disabled={isSending}>
            {isSending ? (
              <>
                <FaPaperPlane className="me-2" />
                Sending...
              </>
            ) : (
              <>
                <FaPaperPlane className="me-2" />
                Send Email
              </>
            )}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
};

WeeklyUpdateComposer.propTypes = {
  onClose: PropTypes.func,
};

export default WeeklyUpdateComposer;
