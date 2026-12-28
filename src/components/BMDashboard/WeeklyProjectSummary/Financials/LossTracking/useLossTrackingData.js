import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { buildLossRecords } from './lossTrackingData';

/**
 * Single source of loss data for the Loss Tracking section.
 * Reads the materials already loaded by Total Construction Summary. Only material waste is
 * recorded today; Labor and Equipment losses have no data source yet.
 */
export default function useLossTrackingData() {
  const materials = useSelector(state => state.materials.materialslist);
  return useMemo(() => buildLossRecords(materials), [materials]);
}
