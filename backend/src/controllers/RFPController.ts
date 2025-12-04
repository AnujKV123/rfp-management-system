import { Request, Response, NextFunction } from 'express';
import { RFPService } from '../services/RFPService';
import { ProposalService } from '../services/ProposalService';
import { ComparisonService } from '../services/ComparisonService';

export class RFPController {
  private rfpService: RFPService;
  private proposalService: ProposalService;
  private comparisonService: ComparisonService;

  constructor(
    rfpService?: RFPService,
    proposalService?: ProposalService,
    comparisonService?: ComparisonService
  ) {
    this.rfpService = rfpService || new RFPService();
    this.proposalService = proposalService || new ProposalService();
    this.comparisonService = comparisonService || new ComparisonService();
  }

  /**
   * Create RFP from natural language
   * POST /api/rfps
   */
  createRFP = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { description } = req.body;
      const rfp = await this.rfpService.createRFP(description.trim());
      res.status(201).json(rfp);
    } catch (error) {
      next(error);
    }
  };

  /**
   * List all RFPs with pagination
   * GET /api/rfps
   */
  listRFPs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;

      // Validate pagination parameters
      if (page < 1) {
        res.status(400).json({ error: 'Page must be greater than 0' });
        return;
      }
      if (limit < 1 || limit > 100) {
        res.status(400).json({ error: 'Limit must be between 1 and 100' });
        return;
      }

      const result = await this.rfpService.listRFPs({ page, limit });
      res.json(result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get RFP details with proposals
   * GET /api/rfps/:id
   */
  getRFP = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      // Get RFP with vendors
      const rfpWithVendors = await this.rfpService.getRFPWithVendors(id);
      
      if (!rfpWithVendors) {
        res.status(404).json({ error: `RFP not found: ${id}` });
        return;
      }

      // Get proposals for this RFP
      const proposals = await this.proposalService.getProposalsWithVendors(id);

      // Combine data
      const response = {
        ...rfpWithVendors,
        proposals,
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Send RFP to selected vendors
   * POST /api/rfps/:id/send
   */
  sendRFP = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { vendorIds } = req.body;

      const result = await this.rfpService.sendToVendors(id, vendorIds);

      // Check if any sends failed
      const failedSends = result.results.filter(r => !r.success);
      
      if (failedSends.length > 0 && failedSends.length === result.results.length) {
        // All sends failed
        res.status(500).json({
          error: 'Failed to send RFP to all vendors',
          rfp: result.rfp,
          results: result.results,
        });
        return;
      } else if (failedSends.length > 0) {
        // Partial failure
        res.status(207).json({
          message: 'RFP sent with some failures',
          rfp: result.rfp,
          results: result.results,
        });
        return;
      }

      // All successful
      res.json({
        message: 'RFP sent successfully',
        rfp: result.rfp,
        results: result.results,
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get all proposals for an RFP with pagination
   * GET /api/rfps/:id/proposals
   */
  getProposals = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;

      // Validate pagination parameters
      if (page < 1) {
        res.status(400).json({ error: 'Page must be greater than 0' });
        return;
      }
      if (limit < 1 || limit > 100) {
        res.status(400).json({ error: 'Limit must be between 1 and 100' });
        return;
      }
      
      // Verify RFP exists
      const rfp = await this.rfpService.getRFP(id);
      if (!rfp) {
        res.status(404).json({ error: `RFP not found: ${id}` });
        return;
      }

      const result = await this.proposalService.getProposalsWithVendors(id, { page, limit });
      res.json(result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get AI comparison of proposals
   * GET /api/rfps/:id/comparison
   */
  getComparison = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      const comparison = await this.comparisonService.getComparisonWithVendorDetails(id);
      res.json(comparison);
    } catch (error) {
      next(error);
    }
  };
}
