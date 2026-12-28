import { useState, useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import {
  Button,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Input,
  Table,
  Pagination,
  PaginationItem,
  PaginationLink,
} from 'reactstrap';
import { connect, useDispatch } from 'react-redux';
import hasPermission from '~/utils/permissions';
import { boxStyle, boxStyleDark } from '../../styles';

import styles from './OwnerMessage.module.css';

import editIcon from './assets/edit.png';
import deleteIcon from './assets/delete.png';

import {
  getOwnerMessage,
  updateOwnerMessage,
  deleteOwnerMessage,
  getOwnerMessageHistory,
} from '../../actions/ownerMessageAction';

import { permissions } from '../../utils/constants';
function OwnerMessage({
  auth,
  ownerMessage,
  ownerStandardMessage,
  ownerMessageHistory,
  darkMode,
  getMessage,
  updateMessage,
  deleteMessage,
  getMessageHistory,
  skipMessageFetch = false,
}) {
  const dispatch = useDispatch();
  const { user } = auth;

  const [disableButtons, setDisableButtons] = useState(true);
  const [message, setMessage] = useState('');
  const [selectedFilename, setSelectedFilename] = useState('');
  const [removedSavedImage, setRemovedSavedImage] = useState(false);
  const imageInput = useRef(null);
  const imageReadVersion = useRef(0);
  const savedMessage = ownerMessage || ownerStandardMessage || '';
  const [modal, setModal] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [modalDeleteWarning, setModalDeleteWarning] = useState(false);
  const [modalWrongPictureFormatWarning, setModalWrongPictureFormatWarning] = useState(false);

  const canEditHeaderMessage = dispatch(hasPermission(permissions.editHeaderMessage));
  const canManageOwnerMessage =
    process.env.NODE_ENV === 'development'
      ? user.role === 'Owner'
      : user.role === 'Owner' || canEditHeaderMessage;
  const isImageMessage = value => typeof value === 'string' && value.includes(';base64');

  function toggle() {
    imageReadVersion.current += 1;
    if (!modal) {
      setMessage(savedMessage);
      setSelectedFilename('');
      setRemovedSavedImage(false);
    }
    setModal(!modal);
  }

  function removeImage() {
    imageReadVersion.current += 1;
    setMessage('');
    setSelectedFilename('');
    setRemovedSavedImage(isImageMessage(savedMessage));
    if (imageInput.current) imageInput.current.value = '';
  }

  function toggleDeleteWarning() {
    setModalDeleteWarning(!modalDeleteWarning);
  }

  function toggleWrongPictureFormatWarning() {
    setModalWrongPictureFormatWarning(!modalWrongPictureFormatWarning);
  }

  async function handleImageUpload(event) {
    if (event) event.preventDefault();
    const file = event.target.files[0];
    if (typeof file !== 'undefined') {
      const imageType = /jpg|jpeg|png/g;
      const validFormats = imageType.test(file.name);

      if (!validFormats) {
        toggle();
        toggleWrongPictureFormatWarning();
        return;
      }

      const version = ++imageReadVersion.current;
      const fileReader = new FileReader();
      fileReader.onload = () => {
        if (version !== imageReadVersion.current) return;
        setMessage(fileReader.result);
        setSelectedFilename(file.name);
      };
      fileReader.readAsDataURL(file);
    }
  }

  async function handleMessage(isStandard) {
    const newOwnerMessages = { newMessage: message, isStandard };
    const response = await updateMessage(newOwnerMessages);
    if ([200, 201].includes(response?.status)) {
      toast.success(
        isStandard ? 'Standard message update successfully!' : 'Message update successfully!',
      );
    } else {
      toast.error(`Standard message save failed! Error: ${response}`);
    }
    setDisableButtons(true);
    toggle();
  }

  async function handleDeleteMessage() {
    const response = await deleteMessage();
    if (response.status === 200) {
      toast.success('Message deleted successfully!');
    } else {
      toast.error(`Message deletion failed! Error: ${response}`);
    }
    toggleDeleteWarning();
  }

  function getContent(messages) {
    if (isImageMessage(messages)) {
      return <img src={messages} alt="" className={styles.ownerMessageImg} />;
    }
    return <span className={styles.message}>{messages}</span>;
  }

  function getHistoryContent(messages) {
    if (isImageMessage(messages)) {
      return <img src={messages} alt="" className={styles.historyMessageImg} />;
    }
    return <span>{messages}</span>;
  }

  const formatDateTimePST = date =>
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(date));

  const page = ownerMessageHistory?.pagination?.page ? ownerMessageHistory.pagination.page : 1;
  const totalPages = ownerMessageHistory?.pagination?.totalPages
    ? ownerMessageHistory.pagination.totalPages
    : 1;

  useEffect(() => {
    async function fetchMessages() {
      if (!skipMessageFetch) {
        await getMessage();
      }
      await getMessageHistory(page, 10);
    }
    fetchMessages();
  }, []);

  useEffect(() => {
    setDisableButtons(message === ownerMessage);
  }, [message]);

  useEffect(() => {
    setMessage(savedMessage);
    setSelectedFilename('');
    setRemovedSavedImage(false);
  }, [savedMessage]);

  const fontColor = darkMode ? 'text-light' : '';
  const headerBg = darkMode ? 'bg-space-cadet' : '';
  const bodyBg = darkMode ? 'bg-yinmn-blue' : '';
  const boxStyling = darkMode ? boxStyleDark : boxStyle;
  const hasSelectedImage = isImageMessage(message);
  // After removing the saved image, another upload is new rather than a replacement.
  const uploadedImageLabel =
    isImageMessage(savedMessage) && !removedSavedImage ? 'Replacement image' : 'New image';
  const imagePreviewLabel = selectedFilename ? uploadedImageLabel : 'Current image';

  return (
    <div className={styles.messageContainer}>
      {ownerMessage ? getContent(ownerMessage) : getContent(ownerStandardMessage)}

      {canManageOwnerMessage && (
        <span className={styles.iconWrapper}>
          <button
            type="submit"
            className={styles.ownerMessageButton}
            onClick={toggle}
            aria-label="Edit header message"
          >
            <div
              style={{
                width: '24px',
                height: '24px',
                backgroundImage: `url(${editIcon})`,
                backgroundSize: 'contain',
                backgroundPosition: 'center',
                backgroundRepeat: 'no-repeat',
              }}
              title="Edit this header"
              role="img"
              aria-label="Edit icon"
            />
          </button>

          {ownerMessage && (
            <button
              type="submit"
              className={styles.ownerMessageButton}
              onClick={toggleDeleteWarning}
              style={{ marginLeft: '0.25rem' }}
              aria-label="Delete header message"
            >
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  backgroundImage: `url(${deleteIcon})`,
                  backgroundSize: 'contain',
                  backgroundPosition: 'center',
                  backgroundRepeat: 'no-repeat',
                }}
                title="Click to restore header to standard message"
                role="img"
                aria-label="Delete icon"
              />
            </button>
          )}
          <button
            type="submit"
            className={styles.ownerMessageButton}
            onClick={() => setHistoryModalOpen(true)}
            aria-label="View owner message edit history"
          >
            <i
              style={{
                fontSize: '24px',
                marginLeft: '0.25rem',
                color: 'white',
              }}
              className="fa fa-history"
              aria-label="View owner message edit history"
            ></i>
          </button>
        </span>
      )}

      <Modal
        isOpen={modal}
        toggle={() => toggle()}
        className={`${styles.announcementModal} ${fontColor}`}
      >
        <ModalHeader toggle={() => toggle()} className={headerBg}>
          {savedMessage ? 'Edit announcement' : 'Create announcement'}
        </ModalHeader>
        <ModalBody className={`${styles.modalBody} ${styles.announcementForm} ${bodyBg}`}>
          <label htmlFor="owner-announcement-text">Write a message:</label>
          <Input
            id="owner-announcement-text"
            type="textarea"
            placeholder="Write your message here... (Max 100 characters)"
            value={hasSelectedImage ? '' : message}
            onChange={event => setMessage(event.target.value)}
            maxLength="100"
            disabled={hasSelectedImage}
            className={styles.inputs}
          />
          {hasSelectedImage && (
            <div className={styles.imagePreviewList}>
              {selectedFilename && isImageMessage(savedMessage) && !removedSavedImage && (
                <figure className={styles.imagePreview}>
                  <figcaption>Current image</figcaption>
                  <img src={savedMessage} alt="Saved announcement" />
                </figure>
              )}
              <figure className={styles.imagePreview}>
                <figcaption>{imagePreviewLabel}</figcaption>
                <img
                  src={message}
                  alt={selectedFilename ? 'Selected announcement preview' : 'Saved announcement'}
                />
                <Button color="secondary" onClick={removeImage}>
                  Remove image
                </Button>
              </figure>
            </div>
          )}
          <div className={styles.imagePicker}>
            <Button color="secondary" onClick={() => imageInput.current?.click()}>
              {hasSelectedImage ? 'Replace image' : 'Choose image'}
            </Button>
            {/* Native output provides status semantics for filename changes. */}
            <output id="owner-image-filename" className={styles.imageFilename}>
              {selectedFilename ||
                (hasSelectedImage ? 'Saved image — no new file chosen' : 'No new file chosen')}
            </output>
            <Input
              id="image"
              name="file"
              type="file"
              innerRef={imageInput}
              aria-label="Choose owner message image"
              aria-describedby="owner-image-filename owner-image-limits"
              onChange={event => handleImageUpload(event)}
              className="sr-only"
              tabIndex={-1}
            />
          </div>
          <small id="owner-image-limits">
            JPG, JPEG or PNG (max size 1000 × 400 pixels and 100 KB)
          </small>
        </ModalBody>

        <ModalFooter className={`${styles.announcementFooter} ${bodyBg}`}>
          <Button
            color="info"
            onClick={() => handleMessage(true)}
            disabled={disableButtons}
            style={boxStyling}
          >
            {ownerStandardMessage ? (
              <span style={{ color: 'white' }}>Update as Standard Message</span>
            ) : (
              <span style={{ color: 'white' }}>Create as Standard Message</span>
            )}
          </Button>
          <Button
            color="primary"
            onClick={() => handleMessage(false)}
            disabled={disableButtons}
            style={boxStyling}
          >
            {ownerMessage ? 'Update' : 'Create'}
          </Button>
        </ModalFooter>
      </Modal>

      <Modal isOpen={modalDeleteWarning} toggle={() => toggleDeleteWarning()} className={fontColor}>
        <ModalBody className={headerBg}>
          <h4>Do you really want to delete the message?</h4>
        </ModalBody>
        <ModalFooter className={bodyBg}>
          <Button color="secondary" onClick={() => toggleDeleteWarning()} style={boxStyling}>
            Cancel
          </Button>
          <Button color="danger" onClick={() => handleDeleteMessage()} style={boxStyling}>
            Delete
          </Button>
        </ModalFooter>
      </Modal>

      <Modal
        isOpen={modalWrongPictureFormatWarning}
        toggle={() => toggleWrongPictureFormatWarning()}
        className={fontColor}
      >
        <ModalBody className={headerBg}>
          <strong>Please insert a valid image!</strong>
          <span>Only .jpg, .jpeg and .png formats are accepted.</span>
        </ModalBody>
        <ModalFooter className={bodyBg}>
          <Button
            color="danger"
            onClick={() => toggleWrongPictureFormatWarning()}
            style={boxStyling}
          >
            Close
          </Button>
        </ModalFooter>
      </Modal>

      {/* Owner Edit History Modal */}
      <Modal
        size="xl"
        isOpen={historyModalOpen}
        toggle={() => setHistoryModalOpen(false)}
        className={`${fontColor}`}
      >
        <ModalHeader toggle={() => setHistoryModalOpen(false)}>
          Owner Message Edit History
        </ModalHeader>
        <ModalBody className={headerBg}>
          {!ownerMessageHistory?.data?.length ? (
            <p>No edit history available.</p>
          ) : (
            <>
              <Table className={styles.ownerHistoryTable}>
                <thead className={`${darkMode ? 'bg-space-cadet' : ''}`}>
                  <tr>
                    <th
                      className={`${styles.ownerHistorySmallColumn} ${
                        darkMode ? 'bg-space-cadet' : ''
                      }`}
                    >
                      Date
                    </th>
                    <th
                      className={`${styles.ownerHistorySmallColumn} ${
                        darkMode ? 'bg-space-cadet' : ''
                      }`}
                    >
                      Edited By
                    </th>
                    <th className={`${darkMode ? 'bg-space-cadet' : ''}`}>Action</th>
                    <th className={`${darkMode ? 'bg-space-cadet' : ''}`}>Old Message</th>
                    <th className={`${darkMode ? 'bg-space-cadet' : ''}`}>New Message</th>
                  </tr>
                </thead>
                <tbody className={darkMode ? 'bg-yinmn-blue dark-mode' : ''}>
                  {ownerMessageHistory.data.map((historyItem, index) => (
                    <tr key={index}>
                      <td className={styles.ownerHistorySmallColumn}>
                        <span className={styles.showInTablet}>
                          <b>Date:</b>
                        </span>
                        {formatDateTimePST(historyItem.createdAt)} PST
                      </td>

                      <td className={styles.ownerHistorySmallColumn}>
                        <span className={styles.showInTablet}>
                          <b>Edited By:</b>
                        </span>
                        {historyItem.requestorName} ({historyItem.requestorEmail})
                      </td>
                      <td>
                        <span className={styles.showInTablet}>
                          <b>Action:</b>
                        </span>
                        {historyItem.action}
                      </td>
                      <td>
                        <span className={styles.showInTablet}>
                          <b>Old Message:</b>
                        </span>
                        {getHistoryContent(historyItem.oldMessage)}
                      </td>
                      <td>
                        <span className={styles.showInTablet}>
                          <b>New Message:</b>
                        </span>
                        {getHistoryContent(historyItem.newMessage)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <Pagination aria-label="Table pagination">
                <PaginationItem disabled={page === 1}>
                  <PaginationLink previous onClick={() => getMessageHistory(page - 1, 10)} />
                </PaginationItem>

                <PaginationItem active>
                  <PaginationLink>{page}</PaginationLink>
                </PaginationItem>

                <PaginationItem disabled={page === totalPages}>
                  <PaginationLink next onClick={() => getMessageHistory(page + 1, 10)} />
                </PaginationItem>
              </Pagination>
            </>
          )}
        </ModalBody>
        <ModalFooter className={bodyBg}>
          <Button color="secondary" onClick={() => setHistoryModalOpen(false)} style={boxStyling}>
            Close
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}

const mapStateToProps = state => ({
  auth: state.auth,
  ownerMessage: state.ownerMessage.message,
  ownerStandardMessage: state.ownerMessage.standardMessage,
  darkMode: state.theme.darkMode,
  ownerMessageHistory: state.ownerMessage.history,
});

const mapDispatchToProps = dispatch => ({
  getMessage: () => dispatch(getOwnerMessage()),
  updateMessage: ownerMessage => dispatch(updateOwnerMessage(ownerMessage)),
  deleteMessage: () => dispatch(deleteOwnerMessage()),
  getMessageHistory: (page, limit) => dispatch(getOwnerMessageHistory(page, limit)),
});

export default connect(mapStateToProps, mapDispatchToProps)(OwnerMessage);
