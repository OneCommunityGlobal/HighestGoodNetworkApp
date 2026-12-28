import { useEffect, useId, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { Button, Input, Label } from 'reactstrap';
import { QRCode } from 'antd';
import PropTypes from 'prop-types';
import {
  materialRequestError,
  readMaterialSupplier,
  updateMaterialSku,
} from './materialRegistrationApi';
import styles from './AddMaterial.module.css';

export function MaterialSupplierDetails({ initialAssociation }) {
  const isManager = useSelector(state => state.auth.user.role === 'Manager');
  const [association, setAssociation] = useState(initialAssociation);
  const [sku, setSku] = useState(initialAssociation.sku || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const inFlight = useRef(false);
  const qr = useRef(null);
  const skuId = useId();
  const qrUrl = new URL(association.qrPath, window.location.origin).href;

  const update = async changes => {
    if (!isManager || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    setFeedback('');
    let updated;
    try {
      if (changes) {
        updated = await updateMaterialSku(association.id, {
          ...changes,
          expectedVersion: association.version,
        });
        setAssociation(updated);
        setSku(updated.sku || '');
        setFeedback('SKU updated.');
      }
      const current = await readMaterialSupplier(association.id);
      setAssociation(current);
      if (updated) setSku(current.sku || '');
      setNeedsRefresh(false);
      if (!changes) setFeedback('Current SKU loaded. Review it before saving.');
    } catch (requestError) {
      if (updated) {
        setError('SKU saved. Could not refresh the association.');
        setNeedsRefresh(true);
      } else {
        setError(materialRequestError(requestError, 'sku'));
        if (requestError.response?.status === 409) setNeedsRefresh(true);
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const download = () => {
    const canvas = qr.current?.querySelector('canvas');
    if (!canvas) return;
    const image = document.createElement('canvas');
    // Keep a white quiet zone around the downloaded QR symbol.
    const padding = Math.ceil(canvas.width / 5);
    image.width = canvas.width + 2 * padding;
    image.height = canvas.height + 2 * padding;
    const context = image.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, image.width, image.height);
    context.drawImage(canvas, padding, padding);
    const link = document.createElement('a');
    link.href = image.toDataURL('image/png');
    link.download = `material-supplier-${association.id}.png`;
    link.click();
  };

  const skuValue = sku.trim().toUpperCase();
  return (
    <section className="mb-3">
      <p>
        Material <strong>{association.material.name}</strong>
      </p>
      <p>
        Supplier <strong>{association.supplier.name}</strong>
      </p>
      <p>{association.sku ? `SKU ${association.sku}` : 'No SKU assigned.'}</p>
      {isManager && (
        <div className="mb-3">
          <Label for={skuId}>SKU</Label>
          <Input
            id={skuId}
            value={sku}
            maxLength={56}
            disabled={busy}
            onChange={event => {
              setSku(event.target.value);
              setError('');
              setFeedback('');
            }}
          />
          <small>Use letters, digits and single hyphen separators.</small>
          <div className={styles.navigationActions}>
            <Button
              type="button"
              outline
              disabled={
                busy ||
                needsRefresh ||
                !/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(skuValue) ||
                skuValue === association.sku
              }
              onClick={() => update({ sku: skuValue })}
            >
              Save SKU
            </Button>
            {!association.sku && (
              <Button
                type="button"
                outline
                disabled={busy || needsRefresh}
                onClick={() => update({ generate: true })}
              >
                Generate SKU
              </Button>
            )}
            {needsRefresh && (
              <Button type="button" outline disabled={busy} onClick={() => update()}>
                Refresh current SKU
              </Button>
            )}
          </div>
          {error && (
            <p className={styles.materialFormError} role="alert">
              {error}
            </p>
          )}
          {feedback && <output className="d-block mb-3">{feedback}</output>}
        </div>
      )}
      <div ref={qr} className="mb-2">
        <QRCode
          value={qrUrl}
          size={192}
          bgColor="#ffffff"
          color="#000000"
          style={{ padding: 24 }}
          role="img"
          aria-label="Material QR code"
        />
      </div>
      <div className={styles.navigationActions}>
        <Button type="button" outline onClick={download}>
          Download QR code
        </Button>
        <Button tag="a" outline href={qrUrl}>
          Open scan link
        </Button>
      </div>
    </section>
  );
}

MaterialSupplierDetails.propTypes = {
  initialAssociation: PropTypes.shape({
    id: PropTypes.string.isRequired,
    material: PropTypes.shape({ name: PropTypes.string.isRequired }).isRequired,
    supplier: PropTypes.shape({ name: PropTypes.string.isRequired }).isRequired,
    sku: PropTypes.string,
    version: PropTypes.number.isRequired,
    qrPath: PropTypes.string.isRequired,
  }).isRequired,
};

export default function MaterialSupplierPage() {
  const { id } = useParams();
  const darkMode = useSelector(state => state.theme?.darkMode);
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    readMaterialSupplier(id).then(
      association => {
        if (active) setResult({ id, association });
      },
      error => {
        if (active) setResult({ id, error: materialRequestError(error, 'read') });
      },
    );
    return () => {
      active = false;
    };
  }, [id, retry]);

  const current = result?.id === id ? result : null;
  return (
    <main className={`${styles.addMaterialContainer} ${darkMode ? styles.darkDialog : ''}`}>
      <h2>Material and Supplier</h2>
      {!current && <output className="d-block mb-3">Loading material and supplier…</output>}
      {current?.error && (
        <>
          <p className={styles.materialFormError} role="alert">
            {current.error}
          </p>
          <Button
            type="button"
            outline
            onClick={() => {
              setResult(null);
              setRetry(count => count + 1);
            }}
          >
            Retry association lookup
          </Button>
        </>
      )}
      {current?.association && (
        <MaterialSupplierDetails key={id} initialAssociation={current.association} />
      )}
    </main>
  );
}
