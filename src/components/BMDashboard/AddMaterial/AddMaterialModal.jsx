import { useId, useState } from 'react';
import { useSelector } from 'react-redux';
import PropTypes from 'prop-types';
import { Modal, ModalHeader, ModalBody } from 'reactstrap';
import AddMaterialForm from './AddMaterial';
import styles from './AddMaterial.module.css';

export default function AddMaterialModal({
  isAMOpen,
  toggle,
  initialName,
  onCreated,
  onClosed,
  mode,
}) {
  const titleId = useId();
  const [saving, setSaving] = useState(false);
  const darkMode = useSelector(state => state.theme?.darkMode);
  const dismiss = saving ? undefined : toggle;

  return (
    <Modal
      isOpen={isAMOpen}
      toggle={dismiss}
      size="md"
      onClosed={onClosed}
      returnFocusAfterClose={!onClosed}
      trapFocus={isAMOpen}
      labelledBy={titleId}
      contentClassName={darkMode ? styles.darkDialog : undefined}
    >
      <ModalHeader id={titleId} toggle={dismiss}>
        Add Material
      </ModalHeader>
      <ModalBody>
        {isAMOpen && (
          <AddMaterialForm
            mode={mode}
            inModal
            initialName={initialName}
            onCancel={toggle}
            onCreated={onCreated}
            onSavingChange={setSaving}
          />
        )}
      </ModalBody>
    </Modal>
  );
}

AddMaterialModal.propTypes = {
  isAMOpen: PropTypes.bool.isRequired,
  toggle: PropTypes.func.isRequired,
  mode: PropTypes.oneOf(['inventory', 'catalog']),
  initialName: PropTypes.string,
  onCreated: PropTypes.func,
  onClosed: PropTypes.func,
};

AddMaterialModal.defaultProps = {
  mode: 'inventory',
  initialName: '',
  onCreated: undefined,
  onClosed: undefined,
};
