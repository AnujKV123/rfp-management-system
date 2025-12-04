import { RFPRepository } from '../repositories/RFPRepository';
import { VendorRepository } from '../repositories/VendorRepository';
import { AIService } from './AIService';
import { EmailService } from './EmailService';
import { RFP, Vendor } from '../types';

export class RFPService {
  private rfpRepository: RFPRepository;
  private vendorRepository: VendorRepository;
  private aiService: AIService;
  private emailService: EmailService;

  constructor(
    rfpRepository?: RFPRepository,
    vendorRepository?: VendorRepository,
    aiService?: AIService,
    emailService?: EmailService
  ) {
    this.rfpRepository = rfpRepository || new RFPRepository();
    this.vendorRepository = vendorRepository || new VendorRepository();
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
   * Create RFP from natural language input
   * Calls AIService to parse the text and extract structured data
   */
  async createRFP(naturalLanguageText: string): Promise<RFP> {
    try {
      // Parse natural language using AI
      const parsed = await this.aiService.parseRFPFromText(naturalLanguageText);

      // Create RFP with parsed data
      const rfp: Omit<RFP, 'id' | 'createdAt'> = {
        description: naturalLanguageText,
        structuredData: parsed.structuredData,
        status: 'draft',
        sentAt: undefined,
      };

      // Persist to database
      const createdRFP = await this.rfpRepository.create(rfp);

      return createdRFP;
    } catch (error) {
      // Handle AI parsing failures - store raw input
      if (error instanceof Error) {
        console.error('AI parsing failed:', error.message);
        
        // Store RFP with empty structured data and error in description
        const rfp: Omit<RFP, 'id' | 'createdAt'> = {
          description: `[PARSING FAILED] ${naturalLanguageText}\n\nError: ${error.message}`,
          structuredData: {
            items: [],
            budget: 0,
            currency: 'USD',
            deliveryTimeline: '',
            paymentTerms: '',
            warrantyRequirements: '',
          },
          status: 'draft',
          sentAt: undefined,
        };

        const createdRFP = await this.rfpRepository.create(rfp);
        
        // Re-throw error with RFP ID so caller knows it was stored
        throw new Error(`Failed to parse RFP (stored as ${createdRFP.id}): ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Get an RFP by ID
   */
  async getRFP(id: string): Promise<RFP | null> {
    return await this.rfpRepository.findById(id);
  }

  /**
   * List all RFPs with optional pagination
   */
  async listRFPs(options?: { page?: number; limit?: number }): Promise<{ rfps: RFP[]; total: number; page: number; limit: number }> {
    const page = options?.page || 1;
    const limit = options?.limit || 50;
    const skip = (page - 1) * limit;

    const [rfps, total] = await Promise.all([
      this.rfpRepository.findAll({ skip, take: limit }),
      this.rfpRepository.count(),
    ]);

    return {
      rfps,
      total,
      page,
      limit,
    };
  }

  /**
   * Send RFP to selected vendors
   * Orchestrates email sending and metadata recording
   * Uses transaction to ensure atomicity of database operations
   */
  async sendToVendors(rfpId: string, vendorIds: string[]): Promise<{
    rfp: RFP;
    results: Array<{ vendorId: string; success: boolean; error?: string }>;
  }> {
    // Get RFP
    const rfp = await this.rfpRepository.findById(rfpId);
    if (!rfp) {
      throw new Error(`RFP not found: ${rfpId}`);
    }

    // Validate RFP has structured data
    if (!rfp.structuredData || rfp.structuredData.items.length === 0) {
      throw new Error('Cannot send RFP: RFP has no structured data');
    }

    // Get vendors
    const vendors: Vendor[] = [];
    for (const vendorId of vendorIds) {
      const vendor = await this.vendorRepository.findById(vendorId);
      if (!vendor) {
        throw new Error(`Vendor not found: ${vendorId}`);
      }
      vendors.push(vendor);
    }

    if (vendors.length === 0) {
      throw new Error('No vendors selected');
    }

    // Send emails (outside transaction as it's an external operation)
    const sendResults = await this.emailService.sendRFP(rfp, vendors);

    // Record send metadata in a transaction
    const sentAt = new Date();
    const successfulVendorIds = sendResults
      .filter(r => r.success)
      .map(r => r.vendorId);

    if (successfulVendorIds.length > 0) {
      // Wrap database operations in transaction
      await this.rfpRepository.transaction(async (client) => {
        // Associate vendors with RFP and record send timestamp
        await client.query('DELETE FROM rfp_vendors WHERE rfp_id = $1', [rfpId]);
        
        for (const vendorId of successfulVendorIds) {
          const id = this.generateId();
          await client.query(
            'INSERT INTO rfp_vendors (rfp_id, vendor_id, sent_at) VALUES ($1, $2, $3)',
            [rfpId, vendorId, sentAt]
          );
        }
        
        // Update RFP status to 'sent' and record send timestamp
        await client.query(
          'UPDATE rfps SET status = $1, sent_at = $2 WHERE id = $3',
          ['sent', sentAt, rfpId]
        );
      });
    }

    // Get updated RFP
    const updatedRFP = await this.rfpRepository.findById(rfpId);

    // Format results
    const results = sendResults.map(r => ({
      vendorId: r.vendorId,
      success: r.success,
      error: r.error,
    }));

    return {
      rfp: updatedRFP!,
      results,
    };
  }

  /**
   * Get RFP with associated vendors
   */
  async getRFPWithVendors(id: string): Promise<(RFP & { vendors: Vendor[] }) | null> {
    return await this.rfpRepository.findByIdWithVendors(id);
  }
}
