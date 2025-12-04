import { Router } from 'express';
import { ProposalController } from '../controllers/ProposalController';
import { validateEmailData } from '../middleware/validators';

const router = Router();
const proposalController = new ProposalController();

/**
 * POST /api/proposals/process-email - Webhook for incoming emails
 * This endpoint can be used by email services to forward incoming proposal emails
 */
router.post('/process-email', validateEmailData, proposalController.processEmail);

export default router;
