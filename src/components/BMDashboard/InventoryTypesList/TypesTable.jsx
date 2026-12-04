import { Table, Button, Modal, Form } from 'react-bootstrap';
import { connect, useSelector } from 'react-redux';
import React, { useState } from 'react';
import { addInvType } from '../../../actions/bmdashboard/invTypeActions';
import TypeRow from './TypeRow';
import styles from './TypesList.module.css';
import { deleteInvTypeById, updateInvTypeById } from '~/actions/bmdashboard/invTypeActions';
import { toast } from 'react-toastify';
import logService from '../../../services/logService';

export function TypesTable(props) {
  const { itemTypes, category, dispatch } = props;
  const [modalState, setModalState] = useState({
    type: '',
    visible: false,
    item: null,
    name: '',
    description: '',
  });

  const units = useSelector(state => state.bmInvUnits.list) || [];
  const [isAdding, setIsAdding] = useState(false);
  const [newType, setNewType] = useState({ name: '', description: '', unit: '', fuel: '' });

  const requiresUnit = category === 'Materials' || category === 'Consumables';

  const handleOpenDelete = item => {
    setModalState({
      type: 'delete',
      visible: true,
      item,
      name: '',
      description: '',
    });
  };

  const handleOpenEdit = item => {
    setModalState({
      type: 'edit',
      visible: true,
      item,
      name: item.name,
      description: item.description,
    });
  };

  const handleCloseModal = () => {
    setModalState({ type: '', visible: false, item: null, name: '', description: '' });
  };

  const handleConfirmDelete = async () => {
    try {
      const result = await dispatch(deleteInvTypeById(modalState.item._id, category));
      if (result.success) toast.success('Item deleted successfully');
      else toast.error(result.error);
    } catch (err) {
      logService.logError(err);
      toast.error('Failed to delete item');
    } finally {
      handleCloseModal();
    }
  };

  const handleSaveEdit = async () => {
    if (!modalState.name.trim()) {
      toast.error('Name cannot be empty');
      return;
    }

    try {
      await dispatch(
        updateInvTypeById(
          modalState.item._id,
          {
            name: modalState.name,
            description: modalState.description,
          },
          category,
        ),
      );
      toast.success('Item updated successfully');
    } catch (err) {
      logService.logError(err);
      toast.error('Failed to update item');
    } finally {
      handleCloseModal();
    }
  };

  const handleAdd = () => {
    setIsAdding(true);
  };

  const handleSave = () => {
    if (newType.name.trim() && (!requiresUnit || newType.unit.trim())) {
      let payload;
      if (category === 'Equipments') {
        payload = {
          name: newType.name,
          description: newType.description,
          fuel: newType.fuel,
        };
      } else if (requiresUnit) {
        payload = newType;
      } else {
        payload = { name: newType.name, description: newType.description };
      }
      dispatch(addInvType(category, payload));
      setNewType({ name: '', description: '', unit: '', fuel: '' });
      setIsAdding(false);
    }
  };

  const handleCancel = () => {
    setNewType({ name: '', description: '', unit: '', fuel: '' });
    setIsAdding(false);
  };

  const handleInputChange = e => {
    const { name, value } = e.target;
    setNewType(prev => ({ ...prev, [name]: value }));
  };

  return (
    <div>
      <Table hover borderless size="sm" responsive="lg">
        <thead className={styles.tableHeader}>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Description</th>
            {requiresUnit && <th>Unit</th>}
            {category === 'Equipments' && <th>Fuel Type</th>}
            <th>Edit</th>
            <th>Delete</th>
          </tr>
        </thead>
        <tbody>
          {itemTypes?.map((type, index) => (
            <TypeRow
              key={type._id}
              itemType={type}
              id={index + 1}
              category={category}
              requiresUnit={requiresUnit}
              onEdit={() => handleOpenEdit(type)}
              onDelete={() => handleOpenDelete(type)}
            />
          ))}

          {isAdding && (
            <tr>
              <td>{(itemTypes?.length ?? 0) + 1}</td>
              <td>
                <Form.Control
                  type="text"
                  name="name"
                  value={newType.name}
                  onChange={handleInputChange}
                  placeholder={`Enter ${category.slice(0, -1).toLowerCase()} name`}
                  size="sm"
                />
              </td>
              <td>
                <Form.Control
                  as="textarea"
                  name="description"
                  value={newType.description}
                  onChange={handleInputChange}
                  placeholder={`Enter ${category.slice(0, -1).toLowerCase()} description`}
                  size="sm"
                  rows={2}
                />
              </td>
              {requiresUnit && (
                <td>
                  <Form.Control
                    as="select"
                    name="unit"
                    value={newType.unit}
                    onChange={handleInputChange}
                    size="sm"
                  >
                    <option value="">Select unit</option>
                    {units.map(u => (
                      <option key={u._id || u.unit} value={u.unit}>
                        {u.unit}
                      </option>
                    ))}
                  </Form.Control>
                </td>
              )}
              {category === 'Equipments' && (
                <td>
                  <Form.Control
                    type="text"
                    name="fuel"
                    value={newType.fuel}
                    onChange={handleInputChange}
                    placeholder="Enter fuel type"
                    size="sm"
                  />
                </td>
              )}
              <td>
                <Button size="sm" variant="success" onClick={handleSave}>
                  Save
                </Button>
              </td>
              <td>
                <Button size="sm" variant="secondary" onClick={handleCancel}>
                  Cancel
                </Button>
              </td>
            </tr>
          )}
        </tbody>
      </Table>

      <Button size="sm" className={styles.btnTypes} onClick={handleAdd}>
        Add
      </Button>

      {/* Delete Modal */}
      {modalState.type === 'delete' && modalState.item && (
        <Modal show={modalState.visible} onHide={handleCloseModal} centered backdrop="static">
          <Modal.Header closeButton>
            <Modal.Title>Confirm Delete</Modal.Title>
          </Modal.Header>
          <Modal.Body>Are you sure you want to delete this item?</Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={handleCloseModal}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleConfirmDelete}>
              Delete
            </Button>
          </Modal.Footer>
        </Modal>
      )}

      {/* Edit Modal */}
      {modalState.type === 'edit' && modalState.item && (
        <Modal show={modalState.visible} onHide={handleCloseModal} centered backdrop="static">
          <Modal.Header closeButton>
            <Modal.Title>Edit Item</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form>
              <Form.Group>
                <Form.Label>Name</Form.Label>
                <Form.Control
                  type="text"
                  value={modalState.name}
                  onChange={e => setModalState(prev => ({ ...prev, name: e.target.value }))}
                />
              </Form.Group>
              <Form.Group>
                <Form.Label>Description</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={modalState.description}
                  onChange={e => setModalState(prev => ({ ...prev, description: e.target.value }))}
                />
              </Form.Group>
            </Form>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={handleCloseModal}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveEdit}>
              Save Changes
            </Button>
          </Modal.Footer>
        </Modal>
      )}
    </div>
  );
}

const mapStateToProps = (state, ownProps) => ({
  itemTypes: state.bmInvTypes.invTypeList[ownProps.category],
});

export default connect(mapStateToProps)(TypesTable);
