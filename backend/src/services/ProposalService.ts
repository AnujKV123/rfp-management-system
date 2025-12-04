import { ProposalRepository } from '../repositories/ProposalRepository';
import { RawEmailRepository } from '../repositories/RawEmailRepository';
import { VendorRepository } from '../repositories/VendorRepository';
import { RFPRepository } from '../repositories/RFPRepository';
import { AIService } from './AIService';
import { EmailService } from './EmailService';
import { Proposal, RawEmail } from '../types';

// Confidence threshold for flagging proposals
const LOW_CONFIDENCE_THRESHOLD = 0.7;

export class ProposalService {
  private proposalRepository: ProposalRepository;
  private rawEmailRepository: RawEmailRepository;
  private vendorRepository: VendorRepository;
  private rfpRepository: RFPRepository;
  private aiService: AIService;
  private emailService: EmailService;

  constructor(
    proposalRepository?: ProposalRepository,
    rawEmailRepository?: RawEmailRepository,
    vendorRepository?: VendorRepository,
    rfpRepository?: RFPRepository,
    aiService?: AIService,
    emailService?: EmailService
  ) {
    this.proposalRepository = proposalRepository || new ProposalRepository();
    this.rawEmailRepository = rawEmailRepository || new RawEmailRepository();
    this.vendorRepository = vendorRepository || new VendorRepository();
    this.rfpRepository = rfpRepository || new RFPRepository();
    this.aiService = aiService || new AIService();
    this.emailService = emailService || new EmailService();
  }

  private generateId(): string {
    // Generate UUID v4
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  /**
   * Process incoming email and create proposal
   * Orchestrates email storage, parsing, and proposal creation
   * Uses transaction to ensure atomicity of database operations
   */
  async processIncomingEmail(email: RawEmail): Promise<Proposal> {
    try {
      // Step 1: Store raw email (outside transaction to preserve email even if processing fails)
      const storedEmail = await this.rawEmailRepository.create(email);

      // Step 2: Match email to RFP
      const rfpId = this.emailService.matchProposalToRFP(storedEmail);
      if (!rfpId) {
        // Mark email as processed but failed
        await this.rawEmailRepository.markAsProcessed(storedEmail.id);
        throw new Error('Could not match email to any RFP');
      }

      // Verify RFP exists
      const rfp = await this.rfpRepository.findById(rfpId);
      if (!rfp) {
        await this.rawEmailRepository.markAsProcessed(storedEmail.id);
        throw new Error(`RFP not found: ${rfpId}`);
      }

      // Step 3: Identify vendor by email address
      const vendor = await this.vendorRepository.findByEmail(storedEmail.from);
      if (!vendor) {
        await this.rawEmailRepository.markAsProcessed(storedEmail.id);
        throw new Error(`Vendor not found for email: ${storedEmail.from}`);
      }

      // Step 4: Extract proposal data using AI (outside transaction as it's an external operation)
      let extractedData;
      let confidence: number;
      let processingStatus: 'pending' | 'processed' | 'failed' = 'processed';
      let aiSummary = '';

      try {
        const emailContent = storedEmail.htmlBody || storedEmail.body;
        const parsed = await this.aiService.extractProposalData(emailContent);
        extractedData = parsed.extractedData;
        confidence = parsed.confidence;

        // Flag low-confidence extractions
        if (confidence < LOW_CONFIDENCE_THRESHOLD) {
          processingStatus = 'pending';
          aiSummary = `[LOW CONFIDENCE: ${confidence.toFixed(2)}] This proposal requires manual verification.`;
        } else {
          aiSummary = 'Proposal successfully extracted and processed.';
        }
      } catch (error) {
        // Handle parsing failures
        console.error('Failed to extract proposal data:', error);
        
        // Create proposal with empty data and failed status
        extractedData = {
          items: [],
          totalPrice: 0,
          currency: 'USD',
          deliveryTimeline: '',
          paymentTerms: '',
          warrantyOffered: '',
        };
        confidence = 0;
        processingStatus = 'failed';
        aiSummary = `[PARSING FAILED] ${error instanceof Error ? error.message : 'Unknown error'}`;
      }

      // Step 5 & 6: Create proposal and mark email as processed in a transaction
      const createdProposal = await this.proposalRepository.transaction(async (client) => {
        // Create proposal with relationships
        const proposalId = this.generateId();
        const proposalQuery = `
          INSERT INTO proposals (id, rfp_id, vendor_id, raw_email_id, extracted_data, completeness_score, ai_summary, received_at, processing_status)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          RETURNING *
        `;
        
        const proposalValues = [
          proposalId,
          rfp.id,
          vendor.id,
          storedEmail.id,
          JSON.stringify(extractedData),
          0, // Will be calculated during comparison
          aiSummary,
          storedEmail.receivedAt,
          processingStatus
        ];
        
        const proposalResult = await client.query(proposalQuery, proposalValues);

        // Mark email as processed
        await client.query('UPDATE raw_emails SET processed = TRUE WHERE id = $1', [storedEmail.id]);

        // Map result to Proposal object
        const row = proposalResult.rows[0];
        const proposal: Proposal = {
          id: row.id,
          rfpId: row.rfp_id,
          vendorId: row.vendor_id,
          rawEmailId: row.raw_email_id,
          extractedData: typeof row.extracted_data === 'string' ? JSON.parse(row.extracted_data) : row.extracted_data,
          completenessScore: parseFloat(row.completeness_score),
          aiSummary: row.ai_summary,
          receivedAt: row.received_at,
          processingStatus: row.processing_status
        };

        return proposal;
      });

      return createdProposal;
    } catch (error) {
      // Log error and re-throw
      console.error('Error processing incoming email:', error);
      throw error;
    }
  }

  /**
   * Get a proposal by ID
   */
  async getProposal(id: string): Promise<Proposal | null> {
    return await this.proposalRepository.findById(id);
  }

  /**
   * Get all proposals for an RFP with optional pagination
   */
  async getProposalsForRFP(rfpId: string, options?: { page?: number; limit?: number }): Promise<{ proposals: Proposal[]; total: number; page: number; limit: number }> {
    const page = options?.page || 1;
    const limit = options?.limit || 50;
    const skip = (page - 1) * limit;

    const [proposals, total] = await Promise.all([
      this.proposalRepository.findByRfpId(rfpId, { skip, take: limit }),
      this.proposalRepository.countByRfpId(rfpId),
    ]);

    return {
      proposals,
      total,
      page,
      limit,
    };
  }

  /**
   * Get proposals for an RFP with vendor information (optimized with JOIN)
   */
  async getProposalsWithVendors(rfpId: string, options?: { page?: number; limit?: number }) {
    const page = options?.page || 1;
    const limit = options?.limit || 50;
    const skip = (page - 1) * limit;

    const [proposals, total] = await Promise.all([
      this.proposalRepository.findByRfpIdWithVendor(rfpId, { skip, take: limit }),
      this.proposalRepository.countByRfpId(rfpId),
    ]);

    return {
      proposals,
      total,
      page,
      limit,
    };
  }

  /**
   * Update proposal processing status
   */
  async updateProposalStatus(
    id: string,
    status: 'pending' | 'processed' | 'failed'
  ): Promise<Proposal> {
    const updated = await this.proposalRepository.update(id, { processingStatus: status });
    if (!updated) {
      throw new Error(`Proposal not found: ${id}`);
    }
    return updated;
  }

  /**
   * Get proposals that need verification (low confidence or failed)
   */
  async getProposalsNeedingVerification(): Promise<Proposal[]> {
    const allProposals = await this.proposalRepository.findByRfpId(''); // This would need a better query
    return allProposals.filter(
      p => p.processingStatus === 'pending' || p.processingStatus === 'failed'
    );
  }
}
