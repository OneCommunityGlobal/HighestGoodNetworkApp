import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useDispatch } from 'react-redux';
import Select from 'react-select';
import styles from './YoutubeAutoPoster.module.css';
import { ENDPOINTS } from '~/utils/URL';
import { clsx } from 'clsx';
import hasPermission from '~/utils/permissions';

const MAX_TAG_CHARACTERS = 500;
const BYTES_PER_GIB = 1024 * 1024 * 1024;
const MAX_VIDEO_FILE_BYTES = 2 * BYTES_PER_GIB;
const DEFAULT_PRIVACY_STATUS = 'private';
const TAG_LIMIT_MESSAGE = 'Tags must not exceed 500 characters in total, including separators.';
const VIDEO_SIZE_LIMIT_MESSAGE = 'Video file must not exceed 2 GiB.';

const getTagCharacterCount = tags => tags.join(',').length;
const mergeTags = (tags, draft) => {
  const draftTags = draft
    .split(',')
    .map(tag =>
      tag
        .trim()
        .replace(/^#+/, '')
        .trim(),
    )
    .filter(Boolean);
  return [...new Set([...tags, ...draftTags])];
};
const MAX_VIDEO_TITLE_LENGTH = 100;
const MAX_VIDEO_DESCRIPTION_LENGTH = 5000;
const YOUTUBE_CONNECTION_ATTEMPT_KEY = 'youtubeConnectionAttempt';
const PRIVACY_OPTIONS = [
  { value: 'public', label: 'Public' },
  { value: 'unlisted', label: 'Unlisted' },
  { value: 'private', label: 'Private' },
];
const MADE_FOR_KIDS_OPTIONS = [
  { value: 'true', label: "Yes, it's made for kids" },
  { value: 'false', label: "No, it's not made for kids" },
];
const AUDIENCE_SETTINGS = [
  {
    key: 'notifySubscribers',
    label: 'Notify subscribers',
    description: 'Send a push to your subscribers when published.',
    defaultValue: false,
  },
  {
    key: 'embeddable',
    label: 'Embeddable',
    description: 'Allow other sites to embed your video.',
    defaultValue: true,
  },
  {
    key: 'publicStatsViewable',
    label: 'Public stats viewable',
    description: 'Show like / view counts publicly.',
    defaultValue: true,
  },
  {
    key: 'containsSyntheticMedia',
    label: 'Contains synthetic media',
    description: 'AI-generated or synthetic content.',
    defaultValue: false,
  },
];

const initialAudienceSettings = Object.fromEntries(
  AUDIENCE_SETTINGS.map(setting => [setting.key, setting.defaultValue]),
);

async function connectYouTube() {
  const token = localStorage.getItem('token');

  const response = await fetch(ENDPOINTS.YOUTUBE_AUTOPOSTER_AUTH_URL, {
    method: 'GET',
    headers: {
      Authorization: token,
    },
    credentials: 'include',
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || 'Unable to connect YouTube');
  }

  sessionStorage.setItem(YOUTUBE_CONNECTION_ATTEMPT_KEY, 'true');
  window.location.assign(result.authUrl);
}

async function getYouTubeConnectionStatus() {
  const token = localStorage.getItem('token');

  const response = await fetch(ENDPOINTS.YOUTUBE_AUTOPOSTER_STATUS_URL, {
    method: 'GET',
    headers: {
      Authorization: token,
    },
    credentials: 'include',
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || 'Unable to check YouTube connection');
  }

  return result;
}

async function disconnectYouTube() {
  const token = localStorage.getItem('token');
  const response = await fetch(ENDPOINTS.YOUTUBE_AUTOPOSTER_DISCONNECT_URL, {
    method: 'POST',
    headers: {
      Authorization: token,
      'Content-Type': 'application/json',
    },
    credentials: 'include',
  });

  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.message || 'Failed to disconnect YouTube');
  }

  return result;
}

async function uploadYouTubeVideo(videoFile, values) {
  const token = localStorage.getItem('token');
  const formData = new FormData();

  formData.append('video', videoFile);
  formData.append(
    'metadata',
    JSON.stringify({
      title: values.title,
      description: values.description || '',
      categoryId: values.categoryId,
      tags: values.tags || [],
      privacyStatus: values.privacyStatus || 'private',
      madeForKids: values.madeForKids,
      notifySubscribers: values.notifySubscribers ?? false,
      embeddable: values.embeddable ?? true,
      publicStatsViewable: values.publicStatsViewable ?? true,
      containsSyntheticMedia: values.containsSyntheticMedia ?? false,
    }),
  );

  const response = await fetch(ENDPOINTS.YOUTUBE_AUTOPOSTER_UPLOAD_URL, {
    method: 'POST',
    headers: {
      Authorization: token,
    },
    credentials: 'include',
    body: formData,
  });

  const uploadResult = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(uploadResult?.message || 'YouTube upload failed');
  }

  return uploadResult;
}

function YoutubeAutoPoster({ platform }) {
  const dispatch = useDispatch();
  const canUpload = dispatch(hasPermission('postYoutubeContent'));
  const [account, setAccount] = useState(null);
  const [error, setError] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('youtube') === 'error'
      ? 'YouTube authorization failed. Please try connecting again.'
      : '';
  });
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const [videoDuration, setVideoDuration] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [tags, setTags] = useState([]);
  const [tagDraft, setTagDraft] = useState('');
  const [privacyStatus, setPrivacyStatus] = useState(DEFAULT_PRIVACY_STATUS);
  const [audienceSettings, setAudienceSettings] = useState(initialAudienceSettings);
  const [videoTitleLength, setVideoTitleLength] = useState(0);
  const [videoDescriptionLength, setVideoDescriptionLength] = useState(0);
  const [madeForKids, setMadeForKids] = useState('false');
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');

  const [connected, setConnected] = useState(false);
  const [checking, setChecking] = useState(true);
  const [disconnecting, setDisconnecting] = useState(false);

  useEffect(() => {
    if (!videoFile) {
      setVideoPreviewUrl('');
      setVideoDuration(null);
      return undefined;
    }

    const previewUrl = URL.createObjectURL(videoFile);
    setVideoPreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [videoFile]);

  const tagCharacterCount = getTagCharacterCount(mergeTags(tags, tagDraft));

  const removeTag = value => {
    setTags(current => current.filter(tag => tag !== value));
  };

  const commitDraft = event => {
    event.preventDefault();
    splitAndAddDraft();
  };

  const splitAndAddDraft = (rawValue = tagDraft) => {
    const nextTags = mergeTags(tags, rawValue);
    if (getTagCharacterCount(nextTags) > MAX_TAG_CHARACTERS) {
      setTagDraft(rawValue);
      return;
    }
    setTags(nextTags);
    setTagDraft('');
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      await disconnectYouTube();
      setConnected(false);
      setAccount(null);
      setCategories([]);
      setSelectedCategoryId('');
      setResult(null);
      setError('');
      toast.success('YouTube account disconnected successfully');
    } catch (disconnectError) {
      toast.error(
        disconnectError instanceof Error ? disconnectError.message : 'Failed to disconnect YouTube',
      );
    } finally {
      setDisconnecting(false);
    }
  };

  const handleConnect = async () => {
    try {
      await connectYouTube();
    } catch (requestError) {
      toast.error(
        requestError instanceof Error ? requestError.message : 'Unable to connect YouTube',
      );
    }
  };

  useEffect(() => {
    const connectionWasJustRequested =
      sessionStorage.getItem(YOUTUBE_CONNECTION_ATTEMPT_KEY) === 'true';
    sessionStorage.removeItem(YOUTUBE_CONNECTION_ATTEMPT_KEY);

    async function checkConnection() {
      try {
        const connectionResult = await getYouTubeConnectionStatus();

        setConnected(Boolean(connectionResult.connected));
        setAccount(connectionResult.account ?? null);

        if (connectionResult.connected) {
          setCategoriesLoading(true);
          const categoriesResponse = await fetch(
            ENDPOINTS.YOUTUBE_AUTOPOSTER_CATEGORIES_URL('US'),
            {
              headers: { Authorization: localStorage.getItem('token') },
              credentials: 'include',
            },
          );
          const categoriesResult = await categoriesResponse.json();
          if (categoriesResponse.ok) {
            const categoryItems = Array.isArray(categoriesResult)
              ? categoriesResult
              : categoriesResult.items ?? categoriesResult.categories ?? [];

            setCategories(
              categoryItems.filter(
                category => (category.assignable ?? category.snippet?.assignable) !== false,
              ),
            );
          }
          setCategoriesLoading(false);
        }

        if (connectionWasJustRequested && connectionResult.connected && !connectionResult.account) {
          toast.error(
            'Your connected Google account does not have a YouTube channel. Create a channel, then try again.',
            { toastId: 'youtube-channel-not-found' },
          );
        }
      } catch {
        // Connection checks are best effort during initialization; failures leave the UI disconnected.
        setConnected(false);
        setAccount(null);
        setCategoriesLoading(false);
      } finally {
        setChecking(false);
      }
    }

    void checkConnection();
  }, []);

  const submitVideo = async event => {
    event.preventDefault();
    setError('');
    setResult(null);
    setUploading(true);

    try {
      const form = event.currentTarget;
      const formData = new FormData(form);

      if (!videoFile || videoFile.size === 0 || !videoFile.type.startsWith('video/')) {
        throw new Error('Select a video file to upload');
      }

      if (videoFile.size > MAX_VIDEO_FILE_BYTES) {
        throw new Error(VIDEO_SIZE_LIMIT_MESSAGE);
      }

      const uploadTags = mergeTags(tags, tagDraft);
      if (getTagCharacterCount(uploadTags) > MAX_TAG_CHARACTERS) {
        throw new Error(TAG_LIMIT_MESSAGE);
      }

      const values = {
        title: formData.get('title'),
        description: formData.get('description'),
        categoryId: selectedCategoryId,
        tags: uploadTags,
        privacyStatus,
        madeForKids: madeForKids === 'true',
        ...audienceSettings,
      };

      setResult(await uploadYouTubeVideo(videoFile, values));
      form.reset();
      setVideoFile(null);
      setVideoDuration(null);
      setVideoTitleLength(0);
      setVideoDescriptionLength(0);
      setTags([]);
      setTagDraft('');
      setPrivacyStatus(DEFAULT_PRIVACY_STATUS);
      setAudienceSettings(initialAudienceSettings);
      setMadeForKids('false');
      setSelectedCategoryId('');
    } catch (requestError) {
      toast.error(requestError instanceof Error ? requestError.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const hasConnectedChannel = connected && account;
  const isVideoTooLarge = Boolean(videoFile && videoFile.size > MAX_VIDEO_FILE_BYTES);
  const visibilityStatusClassName = styles[`${privacyStatus}Status`];

  return (
    <main
      className={`${styles.youtubeAutoPoster} ${!hasConnectedChannel ? styles.emptyStatePage : ''}`}
    >
      {hasConnectedChannel && <h1>YouTube Autoposter</h1>}
      {hasConnectedChannel ? (
        <section className={styles.accountCard} aria-label="Connected YouTube channel">
          {account.thumbnail && (
            <img
              className={styles.channelThumbnail}
              src={account.thumbnail}
              alt={`${account.channelName} channel thumbnail`}
            />
          )}
          <div className={styles.channelDetails}>
            <div className={styles.connectedBadge}>
              <span className={styles.connectedDot} aria-hidden="true" />
              {' ' /* explicit separator */}
              Connected
            </div>
            <h2 className={styles.channelName}>{account.channelName}</h2>
            {account.customUrl && (
              <a
                className={styles.channelUrl}
                href={
                  /^https?:\/\//i.test(account.customUrl)
                    ? account.customUrl
                    : `https://www.youtube.com/${account.customUrl.replace(/^\/+/, '')}`
                }
                target="_blank"
                rel="noreferrer"
              >
                {account.customUrl}
              </a>
            )}
            <button
              className={styles.disconnectButton}
              type="button"
              onClick={() => void handleDisconnect()}
              disabled={disconnecting}
            >
              {disconnecting ? 'Disconnecting…' : 'Disconnect YouTube'}
            </button>
          </div>
        </section>
      ) : (
        <section
          className={styles.connectionPrompt}
          aria-labelledby="youtube-connection-title"
          aria-live="polite"
        >
          <div className={styles.emptyStateContent}>
            <div className={styles.youtubeMark} aria-hidden="true">
              <span className={styles.playIcon} />
            </div>
            <h1 id="youtube-connection-title" className={styles.connectionTitle}>
              {checking ? 'Checking YouTube connection…' : 'Connect your YouTube channel'}
            </h1>
            {!checking && (
              <p className={styles.connectionDescription}>
                Link your channel once, then upload and publish videos without leaving the app.
              </p>
            )}
            {!checking && canUpload && (
              <>
                <button
                  className={styles.connectButton}
                  type="button"
                  onClick={() => void handleConnect()}
                >
                  Connect YouTube
                </button>
                <p className={styles.connectionHint}>You’ll continue securely with Google.</p>
              </>
            )}
            {!checking && !canUpload && (
              <p className={styles.connectionHint}>
                You do not have permission to connect or upload videos to YouTube. Contact your
                administrator.
              </p>
            )}
          </div>
        </section>
      )}
      {hasConnectedChannel && !canUpload && (
        <p>You do not have permission to upload videos to YouTube. Contact your administrator.</p>
      )}
      {hasConnectedChannel && canUpload && (
        <form
          className={styles.form}
          aria-label="YouTube video upload"
          onSubmit={event => void submitVideo(event)}
        >
          <div className={styles.formColumns}>
            <div className={styles.formColumn}>
              {/* Video details */}
              <section className={styles.card}>
                <h4 className={styles.cardTitle}>Video details</h4>
                <div className={styles.cardContent}>
                  <div className={styles.inputGroup}>
                    <label
                      htmlFor="videoTitle"
                      className={clsx(styles.inputLabel, styles.inputLabelSpace)}
                    >
                      <span>
                        Video Title <span className={styles.inputRequired}>*</span>
                      </span>
                      <span className={styles.characterCount} aria-live="polite">
                        {videoTitleLength}/{MAX_VIDEO_TITLE_LENGTH} characters
                      </span>
                    </label>
                    <input
                      id="videoTitle"
                      name="title"
                      type="text"
                      className={styles.inputField}
                      maxLength={MAX_VIDEO_TITLE_LENGTH}
                      onChange={event => setVideoTitleLength(event.target.value.length)}
                      required
                    />
                  </div>
                  <div className={styles.horizontal}>
                    <div className={styles.inputGroup}>
                      <label htmlFor="categoryId" className={styles.inputLabel}>
                        Category <span className={styles.inputRequired}>*</span>
                      </label>
                      <Select
                        inputId="categoryId"
                        name="categoryId"
                        className={styles.categorySelect}
                        classNamePrefix="youtubeCategory"
                        options={categories.map(category => ({
                          value: String(category.id),
                          label: category.snippet?.title ?? category.title,
                        }))}
                        value={
                          categories
                            .map(category => ({
                              value: String(category.id),
                              label: category.snippet?.title ?? category.title,
                            }))
                            .find(option => option.value === selectedCategoryId) ?? null
                        }
                        onChange={option => setSelectedCategoryId(option?.value ?? '')}
                        placeholder={
                          categoriesLoading ? 'Loading categories…' : 'Select a category'
                        }
                        isDisabled={categoriesLoading || categories.length === 0}
                        isLoading={categoriesLoading}
                        isClearable={false}
                        isSearchable
                        required
                      />
                    </div>
                    <fieldset className={styles.inputGroup}>
                      <legend className={styles.inputLabel}>
                        Made for kids <span className={styles.inputRequired}>*</span>
                      </legend>
                      <div className={styles.radioGroup}>
                        {MADE_FOR_KIDS_OPTIONS.map(option => (
                          <label key={option.value} className={styles.radioOption}>
                            <input
                              type="radio"
                              name="madeForKids"
                              value={option.value}
                              checked={madeForKids === option.value}
                              onChange={event => setMadeForKids(event.target.value)}
                              required
                            />
                            <span>{option.label}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                  <div className={styles.inputGroup}>
                    <label
                      htmlFor="videoDescription"
                      className={clsx(styles.inputLabel, styles.inputLabelSpace)}
                    >
                      <span>
                        Description <span className={styles.inputOptional}>Optional</span>
                      </span>
                      <span className={styles.characterCount} aria-live="polite">
                        {videoDescriptionLength}/{MAX_VIDEO_DESCRIPTION_LENGTH} characters
                      </span>
                    </label>
                    <textarea
                      id="videoDescription"
                      name="description"
                      className={clsx(styles.inputField, styles.descriptionField)}
                      rows={5}
                      maxLength={MAX_VIDEO_DESCRIPTION_LENGTH}
                      onChange={event => setVideoDescriptionLength(event.target.value.length)}
                    />
                  </div>
                </div>
              </section>

              {/* Video upload */}
              <section className={styles.card}>
                <h4 className={styles.cardTitle}>Video source</h4>
                <div className={styles.videoSourceTile}>
                  {videoPreviewUrl && (
                    <div className={styles.videoThumb}>
                      <video
                        src={videoPreviewUrl}
                        muted
                        preload="metadata"
                        onLoadedMetadata={event => setVideoDuration(event.currentTarget.duration)}
                        aria-label="Selected video preview"
                      />
                    </div>
                  )}
                  <div className={styles.videoMeta}>
                    <p
                      className={`${styles.videoFilename} ${
                        !videoFile ? styles.emptyVideoPrompt : ''
                      }`}
                    >
                      {videoFile ? videoFile.name : 'Choose a video to upload'}
                    </p>
                    {videoFile ? (
                      <div className={styles.videoSpecs}>
                        <span>
                          Size <strong>{(videoFile.size / (1024 * 1024)).toFixed(1)} MB</strong>
                        </span>
                        {videoDuration && (
                          <span>
                            Length{' '}
                            <strong>
                              {Math.floor(videoDuration / 60)}:
                              {String(Math.floor(videoDuration % 60)).padStart(2, '0')}
                            </strong>
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className={styles.videoSpecs}>
                        <span>Maximum file size: 2 GiB</span>
                      </div>
                    )}
                  </div>
                  <label className={styles.replaceButton}>
                    {videoFile ? 'Replace' : 'Choose video'}
                    <input
                      type="file"
                      name="video"
                      accept="video/*"
                      aria-label="Video source"
                      className={styles.fileInput}
                      onChange={event => setVideoFile(event.target.files?.[0] ?? null)}
                      required={!videoFile}
                    />
                  </label>
                </div>
                {isVideoTooLarge && <p role="alert">{VIDEO_SIZE_LIMIT_MESSAGE}</p>}
              </section>
            </div>

            <div className={styles.formColumn}>
              {/* Tags */}
              <section className={styles.card}>
                <div className={styles.tagsHead}>
                  <h4 className={styles.cardTitle}>
                    Tags <span className={styles.inputOptional}>Optional</span>
                  </h4>
                  <span className={styles.tagCount}>
                    {tagCharacterCount} / {MAX_TAG_CHARACTERS} characters
                  </span>
                </div>
                <div className={styles.tagsWrap}>
                  {tags.map(tag => (
                    <span key={tag} className={styles.tagChip}>
                      <span className={styles.tagText}>#{tag}</span>
                      <button
                        type="button"
                        className={styles.tagRemove}
                        aria-label={`Remove tag ${tag}`}
                        onClick={() => removeTag(tag)}
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                  <div className={styles.addTagChip}>
                    +{' '}
                    <input
                      type="text"
                      className={styles.addTagInput}
                      placeholder="add tag"
                      value={tagDraft}
                      onChange={event => {
                        const { value } = event.target;
                        if (value.includes(',')) {
                          splitAndAddDraft(value);
                          return;
                        }
                        setTagDraft(value);
                      }}
                      onKeyDown={event => {
                        if (event.key === 'Enter' || event.key === ',') {
                          commitDraft(event);
                        } else if (
                          event.key === 'Backspace' &&
                          tagDraft === '' &&
                          tags.length > 0
                        ) {
                          removeTag(tags[tags.length - 1]);
                        }
                      }}
                      onBlur={() => splitAndAddDraft()}
                      aria-invalid={tagCharacterCount > MAX_TAG_CHARACTERS}
                    />
                  </div>
                </div>
                {tagCharacterCount > MAX_TAG_CHARACTERS && <p role="alert">{TAG_LIMIT_MESSAGE}</p>}
                <p className={styles.tagHint}>
                  Use commas or Enter to separate. Tags help YouTube recommend your video.
                </p>
              </section>

              {/* Visibility */}
              <section className={styles.card}>
                <div className={styles.visibilityHead}>
                  <h4 id="visibility-title" className={styles.visibilityTitle}>
                    Visibility
                  </h4>
                  <span
                    className={clsx(styles.visibilityStatus, visibilityStatusClassName)}
                    aria-live="polite"
                  >
                    {privacyStatus.toUpperCase()}
                  </span>
                </div>
                <div className={styles.visibilityOptions}>
                  {PRIVACY_OPTIONS.map(option => (
                    <label key={option.value} className={styles.visibilityChoice}>
                      <input
                        type="radio"
                        className={styles.visibilityInput}
                        name="visibilityPicker"
                        value={option.value}
                        checked={privacyStatus === option.value}
                        onChange={event => setPrivacyStatus(event.target.value)}
                      />
                      <span className={styles.visibilityOption}>{option.label}</span>
                    </label>
                  ))}
                </div>
              </section>

              {/* Audience & Embed */}
              <section className={styles.card} aria-labelledby="audience-settings-title">
                <h4 id="audience-settings-title" className={styles.togglesTitle}>
                  Audience &amp; embed
                </h4>
                <div className={styles.togglesList}>
                  {AUDIENCE_SETTINGS.map(setting => {
                    const labelId = `${setting.key}-label`;
                    const descriptionId = `${setting.key}-description`;

                    return (
                      <div key={setting.key} className={styles.toggleRow}>
                        <div className={styles.toggleText}>
                          <span id={labelId} className={styles.toggleLabel}>
                            {setting.label}
                          </span>
                          <p id={descriptionId} className={styles.toggleDescription}>
                            {setting.description}
                          </p>
                        </div>
                        <label className={styles.switchControl}>
                          <input
                            id={setting.key}
                            type="checkbox"
                            role="switch"
                            className={styles.toggleInput}
                            name={setting.key}
                            checked={audienceSettings[setting.key]}
                            aria-labelledby={labelId}
                            aria-describedby={descriptionId}
                            onChange={event =>
                              setAudienceSettings(current => ({
                                ...current,
                                [setting.key]: event.target.checked,
                              }))
                            }
                          />
                          <span className={styles.toggleTrack} aria-hidden="true">
                            <span className={styles.toggleKnob} />
                          </span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>

          <button
            className={styles.uploadButton}
            type="submit"
            disabled={!connected || checking || uploading}
            aria-busy={uploading}
          >
            {uploading ? 'Uploading…' : 'Upload'}
          </button>
        </form>
      )}
      {error && <p role="alert">Error: {error}</p>}
      {result?.video && (
        <section className={styles.uploadResult} role="status" aria-live="polite">
          <div className={styles.uploadResultIcon} aria-hidden="true">
            ✓
          </div>
          <div className={styles.uploadResultContent}>
            <h2 className={styles.uploadResultTitle}>Your video is ready</h2>
            <p className={styles.uploadResultMessage}>
              Upload complete. View it on YouTube to review or share it.
            </p>
            <a
              className={styles.uploadResultLink}
              href={result.video.url}
              target="_blank"
              rel="noreferrer"
            >
              Open video on YouTube <span aria-hidden="true">↗</span>
            </a>
          </div>
        </section>
      )}
    </main>
  );
}

export default YoutubeAutoPoster;
