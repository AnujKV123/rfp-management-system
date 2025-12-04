import { Router } from 'express';
import { RFPController } from '../controllers/RFPController';
import { validateRFPCreation, validateRFPSend } from '../middleware/validators';

const router = Router();
const rfpController = new RFPController();

/**
 * POST /api/rfps - Create RFP from natural language
 */
router.post('/', validateRFPCreation, rfpController.createRFP);

/**
 * GET /api/rfps - List all RFPs with pagination
 * Query params: page (default: 1), limit (default: 50)
 */
router.get('/', rfpController.listRFPs);

/**
 * GET /api/rfps/:id - Get RFP details with proposals
 */
router.get('/:id', rfpController.getRFP);

/**
 * POST /api/rfps/:id/send - Send RFP to selected vendors
 */
router.post('/:id/send', validateRFPSend, rfpController.sendRFP);

/**
 * GET /api/rfps/:id/proposals - Get all proposals for an RFP with pagination
 * Query params: page (default: 1), limit (default: 50)
 */
router.get('/:id/proposals', rfpController.getProposals);

/**
 * GET /api/rfps/:id/comparison - Get AI comparison of proposals
 */
router.get('/:id/comparison', rfpController.getComparison);

export default router;
