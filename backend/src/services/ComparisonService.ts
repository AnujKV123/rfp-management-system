import { ProposalRepository } from '../repositories/ProposalRepository';
import { RFPRepository } from '../repositories/RFPRepository';
import { VendorRepository } from '../repositories/VendorRepository';
import { AIService } from './AIService';
import { Comparison, RFP, Proposal } from '../types';

export class ComparisonService {
  private proposalRepository: ProposalRepository;
  private rfpRepository: RFPRepository;
  private vendorRepository: VendorRepository;
  private aiService: AIService;

  constructor(
    proposalRepository?: ProposalRepository,
    rfpRepository?: RFPRepository,
    vendorRepository?: VendorRepository,
    aiService?: AIService
  ) {
    this.proposalRepository = proposalRepository || new ProposalRepository();
    this.rfpRepository = rfpRepository || new RFPRepository();
    this.vendorRepository = vendorRepository || new VendorRepository();
    this.aiService = aiService || new AIService();
  }

  /**
   * Get comparison analysis for all proposals of an RFP
   * Retrieves proposals, calls AI service for analysis, and returns structured comparison
   */
  async getComparison(rfpId: string): Promise<Comparison> {
    // Step 1: Get RFP
    const rfp = await this.rfpRepository.findById(rfpId);
    if (!rfp) {
      throw new Error(`RFP not found: ${rfpId}`);
    }

    // Step 2: Get all proposals for this RFP
    const proposals = await this.proposalRepository.findByRfpId(rfpId);
    
    if (proposals.length === 0) {
      throw new Error(`No proposals found for RFP: ${rfpId}`);
    }

    // Step 3: Call AI service to generate comparison
    const comparison = await this.aiService.compareProposals(rfp, proposals);

    // Step 4: Enrich comparison with vendor names
    const vendorMap = new Map<string, string>();
    for (const proposal of proposals) {
      if (!vendorMap.has(proposal.vendorId)) {
        const vendor = await this.vendorRepository.findById(proposal.vendorId);
        if (vendor) {
          vendorMap.set(proposal.vendorId, vendor.name);
        }
      }
    }

    // Add vendor names to comparison arrays
    comparison.analysis.priceComparison = comparison.analysis.priceComparison.map(pc => ({
      ...pc,
      vendorName: vendorMap.get(pc.vendorId) || 'Unknown Vendor',
    }));

    comparison.analysis.deliveryComparison = comparison.analysis.deliveryComparison.map(dc => ({
      ...dc,
      vendorName: vendorMap.get(dc.vendorId) || 'Unknown Vendor',
    }));

    comparison.analysis.completenessComparison = comparison.analysis.completenessComparison.map(cc => ({
      ...cc,
      vendorName: vendorMap.get(cc.vendorId) || 'Unknown Vendor',
    }));

    // Step 5: Update proposals with AI summaries and completeness scores
    for (const proposal of comparison.proposals) {
      await this.proposalRepository.update(proposal.id, {
        aiSummary: proposal.aiSummary,
        completenessScore: proposal.completenessScore,
      });
    }

    return comparison;
  }

  /**
   * Get comparison for RFP with vendor details
   */
  async getComparisonWithVendorDetails(rfpId: string): Promise<Comparison & { 
    proposalsWithVendors: Array<Proposal & { vendorName: string; vendorEmail: string }> 
  }> {
    const comparison = await this.getComparison(rfpId);

    // Enrich proposals with vendor details
    const proposalsWithVendors = await Promise.all(
      comparison.proposals.map(async (proposal) => {
        const vendor = await this.vendorRepository.findById(proposal.vendorId);
        return {
          ...proposal,
          vendorName: vendor?.name || 'Unknown Vendor',
          vendorEmail: vendor?.email || '',
        };
      })
    );

    return {
      ...comparison,
      proposalsWithVendors,
    };
  }
}
