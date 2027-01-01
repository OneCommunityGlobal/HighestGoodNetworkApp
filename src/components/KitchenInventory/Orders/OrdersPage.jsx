import { useState, useEffect, useCallback, useRef } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import { FiChevronLeft, FiChevronRight, FiSearch, FiPlus } from 'react-icons/fi';
import { fetchOrders, createOrder, updateOrderStatus } from './mockOrdersData';
import {
  fetchSuppliers,
  fetchSupplierDetails,
  updateSupplier,
  fetchSupplierOrders,
  createSupplierOrder,
} from './suppliersApi';
import styles from './OrdersPage.module.css';

const EMAIL_PATTERN = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;

const ORDERS_PER_PAGE = 5;

function Modal({ isOpen, toggle, size, className, children }) {
  const overlayRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = e => {
      if (e.key === 'Escape') toggle();
    };
    document.addEventListener('keydown', handleEscape);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, toggle]);

  if (!isOpen) return null;

  const handleOverlayClick = e => {
    if (e.target === overlayRef.current) toggle();
  };

  const handleOverlayKeyDown = e => {
    if (e.target === overlayRef.current && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      toggle();
    }
  };

  const sizeClass = size === 'lg' ? styles.modalLg : '';

  return createPortal(
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- Modal overlay backdrop
    <div
      className={styles.modalOverlay}
      ref={overlayRef}
      onClick={handleOverlayClick}
      onKeyDown={handleOverlayKeyDown}
    >
      <div className={`${styles.modalContent} ${sizeClass} ${className || ''}`}>{children}</div>
    </div>,
    document.body,
  );
}

function ModalHeader({ toggle, children }) {
  return (
    <div className={styles.modalHeader}>
      <h3 className={styles.modalTitle}>{children}</h3>
      <button type="button" className={styles.modalClose} onClick={toggle}>
        &times;
      </button>
    </div>
  );
}

function ModalBody({ children }) {
  return <div className={styles.modalBody}>{children}</div>;
}

function ModalFooter({ children }) {
  return <div className={styles.modalFooter}>{children}</div>;
}

const badgeClassForStatus = status => {
  if (status === 'ordered') return styles.badgeOrdered;
  if (status === 'received') return styles.badgeReceived;
  return styles.badgeStocked;
};

const StatusBadge = ({ status }) => {
  const cls = badgeClassForStatus(status);
  return (
    <span className={`${styles.badge} ${cls}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
};

StatusBadge.propTypes = {
  status: PropTypes.string.isRequired,
};

const StatCard = ({ label, value, bgColor, icon }) => (
  <div className={styles.statCard}>
    <div>
      <p className={styles.statLabel}>{label}</p>
      <p className={styles.statValue}>{value}</p>
    </div>
    <div className={styles.statIcon} style={{ '--stat-bg': bgColor }}>
      {icon}
    </div>
  </div>
);

StatCard.propTypes = {
  label: PropTypes.string,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  bgColor: PropTypes.string,
  icon: PropTypes.node,
};

const OrderCard = ({ order, onStatusChange, darkMode }) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const handleConfirm = () => {
    if (confirmTarget) {
      onStatusChange(order._id, confirmTarget);
    }
    setConfirmOpen(false);
    setConfirmTarget(null);
  };

  const openConfirm = status => {
    setConfirmTarget(status);
    setConfirmOpen(true);
  };

  const getActionButton = () => {
    if (order.status === 'ordered') {
      return (
        <button
          className={`${styles.actionBtn} ${styles.actionReceive}`}
          onClick={() => openConfirm('received')}
        >
          Mark as Received
        </button>
      );
    }
    if (order.status === 'received') {
      return (
        <button
          className={`${styles.actionBtn} ${styles.actionStock}`}
          onClick={() => openConfirm('stocked')}
        >
          Mark as Stocked
        </button>
      );
    }
    return null;
  };

  const confirmLabel = confirmTarget === 'received' ? 'Mark as Received' : 'Mark as Stocked';
  const confirmMessage =
    confirmTarget === 'received'
      ? `Mark order ${order.orderNumber} as received? This confirms delivery has arrived.`
      : `Mark order ${order.orderNumber} as stocked? This confirms items are shelved in inventory.`;

  return (
    <>
      <div className={`${styles.orderCard} ${darkMode ? styles.cardDark : ''}`}>
        <div className={styles.orderHeader}>
          <div className={styles.orderIdRow}>
            <span className={styles.orderId}>{order.orderNumber}</span>
            <StatusBadge status={order.status} />
          </div>
          <span className={styles.orderTotal}>${order.total.toFixed(2)}</span>
        </div>

        <div className={styles.supplier}>
          <span role="img" aria-label="supplier">
            🏢
          </span>{' '}
          {order.supplier}
        </div>

        <div className={styles.orderMeta}>
          <div>
            <p className={styles.metaLabel}>Order Date</p>
            <p className={styles.metaValue}>📅 {new Date(order.orderDate).toLocaleDateString()}</p>
          </div>
          <div>
            <p className={styles.metaLabel}>Expected Delivery</p>
            <p className={styles.metaValue}>
              🚚 {new Date(order.expectedDelivery).toLocaleDateString()}
            </p>
          </div>
          <div>
            <p className={styles.metaLabel}>Items</p>
            <p className={styles.metaValue}>📦 {order.items.length} items</p>
          </div>
        </div>

        <div className={styles.itemsSection}>
          <p className={styles.itemsSectionTitle}>Order Items:</p>
          {order.items.map(item => (
            <div key={item.name} className={styles.itemRow}>
              <div className={styles.itemInfo}>
                <div className={styles.itemIcon}>✓</div>
                <div>
                  <div className={styles.itemName}>{item.name}</div>
                  <div className={styles.itemQty}>
                    {item.quantity} {item.unit} × ${item.unitPrice.toFixed(2)}
                  </div>
                </div>
              </div>
              <span className={styles.itemPrice}>${item.total.toFixed(2)}</span>
            </div>
          ))}
        </div>

        {order.notes && (
          <div className={styles.notesBanner}>
            <span>📝</span> {order.notes}
          </div>
        )}

        <div className={styles.actions}>
          {getActionButton()}
          <button
            className={`${styles.actionBtn} ${styles.actionView}`}
            onClick={() => setDetailsOpen(true)}
          >
            View Details
          </button>
        </div>
      </div>

      <Modal
        isOpen={confirmOpen}
        toggle={() => setConfirmOpen(false)}
        className={darkMode ? styles.modalDark : ''}
      >
        <ModalHeader toggle={() => setConfirmOpen(false)}>Confirm Status Change</ModalHeader>
        <ModalBody>{confirmMessage}</ModalBody>
        <ModalFooter>
          <button className={styles.btnModalSecondary} onClick={() => setConfirmOpen(false)}>
            Cancel
          </button>
          <button className={styles.btnModalPrimary} onClick={handleConfirm}>
            {confirmLabel}
          </button>
        </ModalFooter>
      </Modal>

      <Modal
        isOpen={detailsOpen}
        toggle={() => setDetailsOpen(false)}
        size="lg"
        className={darkMode ? styles.modalDark : ''}
      >
        <ModalHeader toggle={() => setDetailsOpen(false)}>
          Order Details — {order.orderNumber}
        </ModalHeader>
        <ModalBody>
          <div className={styles.detailSection}>
            <p className={styles.detailLabel}>Status</p>
            <StatusBadge status={order.status} />
          </div>
          <div className={styles.detailSection}>
            <p className={styles.detailLabel}>Supplier</p>
            <p className={styles.detailValue}>{order.supplier}</p>
          </div>
          <div className={styles.detailRow}>
            <div className={styles.detailSection}>
              <p className={styles.detailLabel}>Order Date</p>
              <p className={styles.detailValue}>{new Date(order.orderDate).toLocaleDateString()}</p>
            </div>
            <div className={styles.detailSection}>
              <p className={styles.detailLabel}>Expected Delivery</p>
              <p className={styles.detailValue}>
                {new Date(order.expectedDelivery).toLocaleDateString()}
              </p>
            </div>
            {order.deliveredDate && (
              <div className={styles.detailSection}>
                <p className={styles.detailLabel}>Delivered On</p>
                <p className={styles.detailValue}>
                  {new Date(order.deliveredDate).toLocaleDateString()}
                </p>
              </div>
            )}
          </div>

          <div className={styles.detailItemsHeader}>Order Items</div>
          <div className={styles.detailTableWrap}>
            <table className={styles.detailTable}>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qty</th>
                  <th>Unit</th>
                  <th>Unit Price</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map(item => (
                  <tr key={item.name}>
                    <td>{item.name}</td>
                    <td>{item.quantity}</td>
                    <td>{item.unit}</td>
                    <td>${item.unitPrice.toFixed(2)}</td>
                    <td>${item.total.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan="4" className={styles.detailTotalLabel}>
                    Order Total
                  </td>
                  <td className={styles.detailTotalValue}>${order.total.toFixed(2)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {order.notes && (
            <div className={styles.detailNotes}>
              <p className={styles.detailLabel}>Notes</p>
              <p className={styles.detailValue}>{order.notes}</p>
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          <button className={styles.btnModalSecondary} onClick={() => setDetailsOpen(false)}>
            Close
          </button>
        </ModalFooter>
      </Modal>
    </>
  );
};

const NewOrderModal = ({
  isOpen,
  onClose,
  onSubmit,
  suppliers: supplierList,
  darkMode,
  presetSupplierId,
}) => {
  const [supplierId, setSupplierId] = useState('');
  const [orderDate, setOrderDate] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([
    { id: 1, name: '', quantity: '', unit: 'lbs', unitPrice: '' },
  ]);

  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (isOpen) {
      setOrderDate(today);
      setDeliveryDate('');
      setSupplierId(presetSupplierId || '');
    }
  }, [isOpen, today, presetSupplierId]);

  const handleOrderDateChange = value => {
    setOrderDate(value);
    if (deliveryDate && value && deliveryDate <= value) {
      setDeliveryDate('');
    }
  };

  const handleItemChange = (itemId, field, value) => {
    setItems(items.map(item => (item.id === itemId ? { ...item, [field]: value } : item)));
  };

  const addItem = () => {
    setItems([...items, { id: Date.now(), name: '', quantity: '', unit: 'lbs', unitPrice: '' }]);
  };

  const removeItem = itemId => {
    if (items.length <= 1) return;
    setItems(items.filter(item => item.id !== itemId));
  };

  const handleSubmit = () => {
    if (!supplierId || !orderDate || !deliveryDate) {
      toast.error('Please fill in all required fields.');
      return;
    }
    if (orderDate < today) {
      toast.error('Order date cannot be in the past.');
      return;
    }
    if (deliveryDate <= orderDate) {
      toast.error('Expected delivery must be after the order date.');
      return;
    }
    const supplier = supplierList.find(s => s._id === supplierId);
    const validItems = items.filter(i => i.name && i.quantity && i.unitPrice);
    if (validItems.length === 0) {
      toast.error('Add at least one valid item.');
      return;
    }

    const computed = validItems.map(item => ({
      ...item,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      total: Number(item.quantity) * Number(item.unitPrice),
    }));

    onSubmit({
      supplierId,
      supplier: supplier?.name || '',
      orderDate: new Date(orderDate).toISOString(),
      expectedDelivery: new Date(deliveryDate).toISOString(),
      items: computed,
      total: computed.reduce((sum, i) => sum + i.total, 0),
      notes,
    });

    setSupplierId('');
    setOrderDate(today);
    setDeliveryDate('');
    setNotes('');
    setItems([{ id: 1, name: '', quantity: '', unit: 'lbs', unitPrice: '' }]);
  };

  return (
    <Modal isOpen={isOpen} toggle={onClose} size="lg" className={darkMode ? styles.modalDark : ''}>
      <ModalHeader toggle={onClose}>New Purchase Order</ModalHeader>
      <ModalBody>
        <div className={styles.formGroup}>
          <label className={styles.label} htmlFor="supplier">
            Supplier <span className={styles.required}>*</span>
          </label>
          <select
            id="supplier"
            className={styles.select}
            value={supplierId}
            onChange={e => setSupplierId(e.target.value)}
          >
            <option value="">Select a supplier…</option>
            {supplierList.map(s => (
              <option key={s._id} value={s._id}>
                {s.specialities?.length ? `${s.name} (${s.specialities.join(', ')})` : s.name}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.formRow}>
          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="orderDate">
              Order Date <span className={styles.required}>*</span>
            </label>
            <input
              id="orderDate"
              type="date"
              className={styles.input}
              value={orderDate}
              min={today}
              onChange={e => handleOrderDateChange(e.target.value)}
            />
          </div>
          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="deliveryDate">
              Expected Delivery <span className={styles.required}>*</span>
            </label>
            <input
              id="deliveryDate"
              type="date"
              className={styles.input}
              value={deliveryDate}
              min={orderDate || today}
              disabled={!orderDate}
              onChange={e => setDeliveryDate(e.target.value)}
            />
          </div>
        </div>

        <p className={styles.label}>
          Order Items <span className={styles.required}>*</span>
        </p>
        <div className={styles.itemsFormHeader}>
          <span className={styles.itemFormColName}>Item Name</span>
          <span className={styles.itemFormColSm}>Qty</span>
          <span className={styles.itemFormColSm}>Unit</span>
          <span className={styles.itemFormColSm}>Unit Price</span>
          <span />
        </div>
        {items.map(item => (
          <div key={item.id} className={styles.itemFormRow}>
            <input
              className={`${styles.input} ${styles.itemFormColName}`}
              placeholder="Item name"
              value={item.name}
              onChange={e => handleItemChange(item.id, 'name', e.target.value)}
            />
            <input
              className={`${styles.input} ${styles.itemFormColSm}`}
              type="number"
              min="0"
              step="1"
              placeholder="Qty"
              value={item.quantity}
              onChange={e => handleItemChange(item.id, 'quantity', e.target.value)}
            />
            <select
              className={`${styles.select} ${styles.itemFormColSm}`}
              value={item.unit}
              onChange={e => handleItemChange(item.id, 'unit', e.target.value)}
            >
              <option value="lbs">lbs</option>
              <option value="kg">kg</option>
              <option value="bottles">bottles</option>
              <option value="dozen">dozen</option>
              <option value="bunches">bunches</option>
              <option value="gallons">gallons</option>
              <option value="containers">containers</option>
              <option value="pcs">pcs</option>
            </select>
            <input
              className={`${styles.input} ${styles.itemFormColSm}`}
              type="number"
              min="0"
              step="0.01"
              placeholder="$0.00"
              value={item.unitPrice}
              onChange={e => handleItemChange(item.id, 'unitPrice', e.target.value)}
            />
            <button
              type="button"
              className={styles.removeItemBtn}
              onClick={() => removeItem(item.id)}
              disabled={items.length <= 1}
            >
              ✕
            </button>
          </div>
        ))}
        <button type="button" className={styles.addItemBtn} onClick={addItem}>
          + Add Item
        </button>

        <div className={styles.formGroup}>
          <label className={styles.label} htmlFor="notes">
            Notes
          </label>
          <textarea
            id="notes"
            className={styles.textarea}
            rows="2"
            placeholder="Optional notes…"
            value={notes}
            onChange={e => setNotes(e.target.value)}
          />
        </div>
      </ModalBody>
      <ModalFooter>
        <button className={styles.btnModalSecondary} onClick={onClose}>
          Cancel
        </button>
        <button className={styles.btnModalPrimary} onClick={handleSubmit}>
          Create Order
        </button>
      </ModalFooter>
    </Modal>
  );
};

const getEditFormDefaults = supplier => ({
  name: supplier?.name || '',
  contact: supplier?.contact || '',
  email: supplier?.email || '',
  phone: supplier?.phone || '',
  website: supplier?.website || '',
  specialities: (supplier?.specialities || []).join(', '),
});

const validateSupplierEditForm = form => {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Supplier name is required.';
  if (!form.email.trim() || !EMAIL_PATTERN.test(form.email.trim())) {
    errors.email = 'A valid email address is required.';
  }
  if (!form.phone.trim()) errors.phone = 'Phone number is required.';
  return errors;
};

const SupplierDetailModal = ({
  isOpen,
  supplierId,
  onClose,
  onRequestNewOrder,
  onSupplierUpdated,
  darkMode,
}) => {
  const [view, setView] = useState('details');
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [pricingOrders, setPricingOrders] = useState([]);
  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingError, setPricingError] = useState('');
  const [pricingLoaded, setPricingLoaded] = useState(false);

  const [editForm, setEditForm] = useState(getEditFormDefaults(null));
  const [editErrors, setEditErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !supplierId) return;
    setView('details');
    setDetail(null);
    setLoadError('');
    setPricingLoaded(false);
    setPricingOrders([]);
    setLoading(true);
    fetchSupplierDetails(supplierId)
      .then(res => {
        setDetail(res.data);
        setEditForm(getEditFormDefaults(res.data));
      })
      .catch(() => setLoadError('Failed to load supplier details.'))
      .finally(() => setLoading(false));
  }, [isOpen, supplierId]);

  if (!isOpen || !supplierId) return null;

  const loadPricingHistory = () => {
    setView('pricing');
    if (pricingLoaded) return;
    setPricingLoading(true);
    setPricingError('');
    fetchSupplierOrders(supplierId)
      .then(res => {
        setPricingOrders(res.data);
        setPricingLoaded(true);
      })
      .catch(() => setPricingError('Failed to load pricing history.'))
      .finally(() => setPricingLoading(false));
  };

  const handleEditChange = (field, value) => {
    setEditForm(prev => ({ ...prev, [field]: value }));
    setEditErrors(prev => ({ ...prev, [field]: '' }));
  };

  const handleSaveEdit = async () => {
    const errors = validateSupplierEditForm(editForm);
    setEditErrors(errors);
    if (Object.values(errors).some(Boolean)) return;

    setSaving(true);
    try {
      const payload = {
        name: editForm.name.trim(),
        contact: editForm.contact.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone.trim(),
        website: editForm.website.trim(),
        specialities: editForm.specialities
          .split(',')
          .map(s => s.trim())
          .filter(Boolean),
      };
      const res = await updateSupplier(supplierId, payload);
      setDetail(prev => ({ ...prev, ...res.data }));
      onSupplierUpdated(res.data);
      toast.success('Supplier info updated.');
      setView('details');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update supplier.');
    } finally {
      setSaving(false);
    }
  };

  const modalPanelClassName = darkMode ? styles.modalDark : '';

  const renderDetails = () => (
    <>
      <ModalBody>
        {loading && <div className={styles.emptyState}>Loading supplier details…</div>}
        {!loading && loadError && <div className={styles.emptyState}>{loadError}</div>}
        {!loading && !loadError && detail && (
          <>
            <div className={styles.detailRow}>
              <div className={styles.detailSection}>
                <p className={styles.detailLabel}>Contact</p>
                <p className={styles.detailValue}>{detail.contact || 'Not specified'}</p>
              </div>
              <div className={styles.detailSection}>
                <p className={styles.detailLabel}>Phone</p>
                <p className={styles.detailValue}>{detail.phone}</p>
              </div>
              <div className={styles.detailSection}>
                <p className={styles.detailLabel}>Email</p>
                <p className={styles.detailValue}>{detail.email}</p>
              </div>
              <div className={styles.detailSection}>
                <p className={styles.detailLabel}>Website</p>
                <p className={styles.detailValue}>{detail.website || 'Not specified'}</p>
              </div>
            </div>
            <div className={styles.detailRow}>
              <div className={styles.detailSection}>
                <p className={styles.detailLabel}>Specialities</p>
                <p className={styles.detailValue}>
                  {detail.attributes?.length ? detail.attributes.join(', ') : 'General'}
                </p>
              </div>
              <div className={styles.detailSection}>
                <p className={styles.detailLabel}>Total Orders</p>
                <p className={styles.detailValue}>{detail.totalOrders}</p>
              </div>
              <div className={styles.detailSection}>
                <p className={styles.detailLabel}>Avg Delivery Days</p>
                <p className={styles.detailValue}>{detail.avgDeliveryDays}</p>
              </div>
            </div>
          </>
        )}
      </ModalBody>
      <ModalFooter>
        <button className={styles.btnModalSecondary} onClick={onClose}>
          Close
        </button>
        <button
          className={styles.btnSecondary}
          onClick={loadPricingHistory}
          disabled={loading || !!loadError}
        >
          View Pricing History
        </button>
        <button
          className={styles.btnSecondary}
          onClick={() => setView('edit')}
          disabled={loading || !!loadError}
        >
          Edit Supplier Info
        </button>
        <button
          className={styles.btnModalPrimary}
          onClick={() => onRequestNewOrder(supplierId)}
          disabled={loading || !!loadError}
        >
          New Order
        </button>
      </ModalFooter>
    </>
  );

  const renderPricingHistory = () => (
    <>
      <ModalBody>
        {pricingLoading && <div className={styles.emptyState}>Loading pricing history…</div>}
        {!pricingLoading && pricingError && <div className={styles.emptyState}>{pricingError}</div>}
        {!pricingLoading && !pricingError && pricingOrders.length === 0 && (
          <div className={styles.emptyState}>No past orders with this supplier yet.</div>
        )}
        {!pricingLoading && !pricingError && pricingOrders.length > 0 && (
          <div className={styles.detailTableWrap}>
            <table className={styles.detailTable}>
              <thead>
                <tr>
                  <th>Order Date</th>
                  <th>Item</th>
                  <th>Qty</th>
                  <th>Price / Item</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {pricingOrders.flatMap(order =>
                  order.items.map(item => (
                    <tr key={`${order._id}-${item._id || item.itemName}`}>
                      <td>{new Date(order.orderDate).toLocaleDateString()}</td>
                      <td>{item.itemName}</td>
                      <td>{item.quantity}</td>
                      <td>${item.pricePerItem.toFixed(2)}</td>
                      <td>{order.status}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <button className={styles.btnModalSecondary} onClick={() => setView('details')}>
          Back
        </button>
      </ModalFooter>
    </>
  );

  const renderEditForm = () => (
    <>
      <ModalBody>
        <div className={styles.formGroup}>
          <label className={styles.label} htmlFor="supplier-edit-name">
            Supplier Name <span className={styles.required}>*</span>
          </label>
          <input
            id="supplier-edit-name"
            className={styles.input}
            value={editForm.name}
            onChange={e => handleEditChange('name', e.target.value)}
          />
          {editErrors.name && <div className={styles.detailLabel}>{editErrors.name}</div>}
        </div>
        <div className={styles.formRow}>
          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="supplier-edit-contact">
              Contact Person
            </label>
            <input
              id="supplier-edit-contact"
              className={styles.input}
              value={editForm.contact}
              onChange={e => handleEditChange('contact', e.target.value)}
            />
          </div>
          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="supplier-edit-phone">
              Phone <span className={styles.required}>*</span>
            </label>
            <input
              id="supplier-edit-phone"
              className={styles.input}
              value={editForm.phone}
              onChange={e => handleEditChange('phone', e.target.value)}
            />
            {editErrors.phone && <div className={styles.detailLabel}>{editErrors.phone}</div>}
          </div>
        </div>
        <div className={styles.formRow}>
          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="supplier-edit-email">
              Email <span className={styles.required}>*</span>
            </label>
            <input
              id="supplier-edit-email"
              className={styles.input}
              value={editForm.email}
              onChange={e => handleEditChange('email', e.target.value)}
            />
            {editErrors.email && <div className={styles.detailLabel}>{editErrors.email}</div>}
          </div>
          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="supplier-edit-website">
              Website
            </label>
            <input
              id="supplier-edit-website"
              className={styles.input}
              value={editForm.website}
              onChange={e => handleEditChange('website', e.target.value)}
            />
          </div>
        </div>
        <div className={styles.formGroup}>
          <label className={styles.label} htmlFor="supplier-edit-specialities">
            Specialities (comma-separated)
          </label>
          <input
            id="supplier-edit-specialities"
            className={styles.input}
            value={editForm.specialities}
            onChange={e => handleEditChange('specialities', e.target.value)}
          />
        </div>
      </ModalBody>
      <ModalFooter>
        <button className={styles.btnModalSecondary} onClick={() => setView('details')}>
          Cancel
        </button>
        <button className={styles.btnModalPrimary} onClick={handleSaveEdit} disabled={saving}>
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </ModalFooter>
    </>
  );

  const titleByView = {
    details: detail?.name || 'Supplier Details',
    pricing: `Pricing History — ${detail?.name || ''}`,
    edit: `Edit Supplier — ${detail?.name || ''}`,
  };

  return (
    <Modal isOpen={isOpen} toggle={onClose} size="lg" className={modalPanelClassName}>
      <ModalHeader toggle={onClose}>{titleByView[view]}</ModalHeader>
      {view === 'details' && renderDetails()}
      {view === 'pricing' && renderPricingHistory()}
      {view === 'edit' && renderEditForm()}
    </Modal>
  );
};

SupplierDetailModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  supplierId: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onRequestNewOrder: PropTypes.func.isRequired,
  onSupplierUpdated: PropTypes.func.isRequired,
  darkMode: PropTypes.bool,
};

SupplierDetailModal.defaultProps = {
  supplierId: null,
  darkMode: false,
};

const orderItemShape = PropTypes.shape({
  name: PropTypes.string,
  quantity: PropTypes.string,
  unitPrice: PropTypes.number,
  total: PropTypes.number,
});

const orderShape = PropTypes.shape({
  id: PropTypes.string,
  status: PropTypes.string,
  supplier: PropTypes.string,
  orderDate: PropTypes.string,
  expectedDelivery: PropTypes.string,
  itemCount: PropTypes.number,
  total: PropTypes.number,
  urgent: PropTypes.string,
  items: PropTypes.arrayOf(orderItemShape),
});

OrderCard.propTypes = {
  order: orderShape,
  onStatusChange: PropTypes.func,
};

function OrdersPage() {
  const darkMode = useSelector(state => state.theme?.darkMode ?? false);

  const [orders, setOrders] = useState([]);
  const [supplierList, setSupplierList] = useState([]);
  const [activeTab, setActiveTab] = useState('purchase-orders');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [newOrderPresetSupplierId, setNewOrderPresetSupplierId] = useState(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState(null);

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      const [orderRes, supplierRes] = await Promise.all([fetchOrders(), fetchSuppliers()]);
      setOrders(orderRes.data);
      setSupplierList(supplierRes.data.filter(s => s.isActive !== false));
    } catch {
      toast.error('Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      await updateOrderStatus(orderId, newStatus);
      setOrders(prev => prev.map(o => (o._id === orderId ? { ...o, status: newStatus } : o)));
      toast.success(`Order marked as ${newStatus}.`);
    } catch {
      toast.error('Failed to update order status.');
    }
  };

  const handleCreateOrder = async orderData => {
    try {
      if (newOrderPresetSupplierId) {
        await createSupplierOrder({
          supplierId: newOrderPresetSupplierId,
          orderDate: orderData.orderDate,
          expectedDeliveryDate: orderData.expectedDelivery,
          items: orderData.items.map(item => ({
            itemName: item.name,
            quantity: item.quantity,
            pricePerItem: item.unitPrice,
          })),
        });
        toast.success('Purchase order created for supplier.');
      } else {
        await createOrder(orderData);
        toast.success('Purchase order created.');
        loadOrders();
      }
      setNewOrderOpen(false);
      setNewOrderPresetSupplierId(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create order.');
    }
  };

  const handleAutoGenerate = () => {
    toast.info(
      'Auto-generate from shortages will be available once the inventory module is connected.',
    );
  };

  const openNewOrderForSupplier = supplierIdToOrder => {
    setSelectedSupplierId(null);
    setNewOrderPresetSupplierId(supplierIdToOrder);
    setNewOrderOpen(true);
  };

  const handleSupplierUpdated = updatedSupplier => {
    setSupplierList(prev =>
      prev.map(s => (s._id === updatedSupplier._id ? { ...s, ...updatedSupplier } : s)),
    );
  };

  const pendingCount = orders.filter(o => o.status === 'ordered').length;
  const awaitingStock = orders.filter(o => o.status === 'received').length;
  const monthlySpend = orders.reduce((sum, o) => sum + o.total, 0);

  const filteredOrders = orders.filter(
    order =>
      order.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.supplier.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.items.some(i => i.name.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  const sortedOrders = [...filteredOrders].sort((a, b) => {
    const statusOrder = { ordered: 0, received: 1, stocked: 2 };
    if (statusOrder[a.status] !== statusOrder[b.status]) {
      return statusOrder[a.status] - statusOrder[b.status];
    }
    return new Date(b.orderDate) - new Date(a.orderDate);
  });

  const totalPages = Math.max(1, Math.ceil(sortedOrders.length / ORDERS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedOrders = sortedOrders.slice(
    (safePage - 1) * ORDERS_PER_PAGE,
    safePage * ORDERS_PER_PAGE,
  );

  const containerClass = `${styles.container} ${darkMode ? styles.containerDark : ''}`;

  const renderOrdersContent = () => {
    if (loading) {
      return (
        <div className={`${styles.orderCard} ${styles.emptyState}`}>
          <div className={styles.spinner} /> Loading orders…
        </div>
      );
    }
    if (paginatedOrders.length === 0) {
      return (
        <div className={`${styles.orderCard} ${styles.emptyState}`}>
          No orders found matching your search.
        </div>
      );
    }
    return (
      <>
        {paginatedOrders.map(order => (
          <OrderCard
            key={order._id}
            order={order}
            onStatusChange={handleStatusChange}
            darkMode={darkMode}
          />
        ))}

        {totalPages > 1 && (
          <div className={styles.pagination}>
            <button
              className={styles.pageBtn}
              disabled={safePage <= 1}
              onClick={() => setCurrentPage(p => p - 1)}
            >
              <FiChevronLeft size={16} />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
              <button
                key={page}
                className={`${styles.pageBtn} ${page === safePage ? styles.pageBtnActive : ''}`}
                onClick={() => setCurrentPage(page)}
              >
                {page}
              </button>
            ))}
            <button
              className={styles.pageBtn}
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(p => p + 1)}
            >
              <FiChevronRight size={16} />
            </button>
          </div>
        )}
      </>
    );
  };

  return (
    <div className={containerClass}>
      <main className={styles.main}>
        <h1 className={styles.pageTitle}>Ordering & Procurement</h1>
        <p className={styles.pageSubtitle}>
          Manage purchase orders, supplier relationships, and procurement budget
        </p>

        <div className={styles.statsGrid}>
          <StatCard
            label="Pending Orders"
            value={pendingCount}
            bgColor={darkMode ? '#3d2c00' : '#fff3e0'}
            icon="🕐"
          />
          <StatCard
            label="Awaiting Stock"
            value={awaitingStock}
            bgColor={darkMode ? '#1b4332' : '#e8f5e9'}
            icon="📦"
          />
          <StatCard
            label="Monthly Spend"
            value={`$${monthlySpend.toFixed(2)}`}
            bgColor={darkMode ? '#0d3b66' : '#e3f2fd'}
            icon="💰"
          />
          <StatCard
            label="Surplus Savings"
            value="$306"
            bgColor={darkMode ? '#4a1259' : '#f3e5f5'}
            icon="📈"
          />
        </div>

        <div className={styles.tabs}>
          {[
            { id: 'purchase-orders', label: '📋 Purchase Orders' },
            { id: 'suppliers', label: '🏢 Suppliers' },
            { id: 'surplus', label: '↗️ Surplus Opportunities' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`${styles.tab} ${activeTab === tab.id ? styles.tabActive : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'purchase-orders' && (
          <>
            <div className={styles.toolbar}>
              <div className={styles.searchWrapper}>
                <FiSearch className={styles.searchIcon} size={16} />
                <input
                  type="text"
                  placeholder="Search by order #, supplier, or item…"
                  value={searchQuery}
                  onChange={e => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className={`${styles.searchInput} ${darkMode ? styles.searchInputDark : ''}`}
                />
              </div>
              <button
                className={styles.btnPrimary}
                onClick={() => {
                  setNewOrderPresetSupplierId(null);
                  setNewOrderOpen(true);
                }}
              >
                <FiPlus size={16} /> New Order
              </button>
              <button className={styles.btnSecondary} onClick={handleAutoGenerate}>
                🔄 Auto-Generate from Shortages
              </button>
            </div>

            {renderOrdersContent()}
          </>
        )}

        {activeTab === 'suppliers' && (
          <div>
            {supplierList.length > 0 ? (
              supplierList.map(supplier => (
                <div
                  key={supplier._id}
                  role="button"
                  tabIndex={0}
                  className={`${styles.orderCard} ${darkMode ? styles.cardDark : ''}`}
                  onClick={() => setSelectedSupplierId(supplier._id)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedSupplierId(supplier._id);
                    }
                  }}
                >
                  <div className={styles.supplierCardHeader}>
                    <div className={styles.supplierCardName}>
                      <span role="img" aria-label="supplier">
                        🏢
                      </span>{' '}
                      {supplier.name}
                    </div>
                    {supplier.specialities?.length > 0 && (
                      <span className={styles.trustedBadge}>{supplier.specialities[0]}</span>
                    )}
                  </div>
                  <div className={styles.supplierCardGrid}>
                    <div className={styles.supplierCardField}>
                      <p className={styles.metaLabel}>Specialities</p>
                      <p className={styles.metaValue}>
                        {supplier.specialities?.length
                          ? supplier.specialities.join(', ')
                          : 'General'}
                      </p>
                    </div>
                    <div className={styles.supplierCardField}>
                      <p className={styles.metaLabel}>Contact</p>
                      <p className={styles.metaValue}>{supplier.contact}</p>
                    </div>
                    <div className={styles.supplierCardField}>
                      <p className={styles.metaLabel}>Phone</p>
                      <p className={styles.metaValue}>{supplier.phone}</p>
                    </div>
                    <div className={styles.supplierCardField}>
                      <p className={styles.metaLabel}>Email</p>
                      <p className={styles.metaValue}>{supplier.email}</p>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className={`${styles.orderCard} ${styles.emptyState}`}>No suppliers found.</div>
            )}
          </div>
        )}

        {activeTab === 'surplus' && (
          <div className={`${styles.orderCard} ${styles.emptyState}`}>
            Surplus Opportunities section — Coming soon
          </div>
        )}
      </main>

      <NewOrderModal
        isOpen={newOrderOpen}
        onClose={() => {
          setNewOrderOpen(false);
          setNewOrderPresetSupplierId(null);
        }}
        onSubmit={handleCreateOrder}
        suppliers={supplierList}
        darkMode={darkMode}
        presetSupplierId={newOrderPresetSupplierId}
      />

      <SupplierDetailModal
        isOpen={!!selectedSupplierId}
        supplierId={selectedSupplierId}
        onClose={() => setSelectedSupplierId(null)}
        onRequestNewOrder={openNewOrderForSupplier}
        onSupplierUpdated={handleSupplierUpdated}
        darkMode={darkMode}
      />
    </div>
  );
}

export default OrdersPage;
