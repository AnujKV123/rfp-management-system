import { Router } from 'express';
import { VendorController } from '../controllers/VendorController';
import { validateVendorData } from '../middleware/validators';

const router = Router();
const vendorController = new VendorController();

/**
 * POST /api/vendors - Create a new vendor
 */
router.post('/', validateVendorData, vendorController.createVendor);

/**
 * GET /api/vendors - List all vendors with pagination
 * Query params: page (default: 1), limit (default: 50)
 */
router.get('/', vendorController.listVendors);

/**
 * GET /api/vendors/:id - Get vendor details
 */
router.get('/:id', vendorController.getVendor);

/**
 * PUT /api/vendors/:id - Update vendor
 */
router.put('/:id', validateVendorData, vendorController.updateVendor);

/**
 * DELETE /api/vendors/:id - Delete vendor
 */
router.delete('/:id', vendorController.deleteVendor);

export default router;
