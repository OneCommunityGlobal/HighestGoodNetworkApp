import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';

export const fetchSuppliers = () => axios.get(ENDPOINTS.KITCHEN_SUPPLIERS);

export const fetchSupplierDetails = supplierId => axios.get(ENDPOINTS.KITCHEN_SUPPLIER(supplierId));

export const updateSupplier = (supplierId, payload) =>
  axios.put(ENDPOINTS.KITCHEN_SUPPLIER(supplierId), payload);

export const fetchSupplierOrders = supplierId => axios.get(ENDPOINTS.KITCHEN_ORDERS(supplierId));

export const createSupplierOrder = payload => axios.post(ENDPOINTS.KITCHEN_ORDERS(), payload);
