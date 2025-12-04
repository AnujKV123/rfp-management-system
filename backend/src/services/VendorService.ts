import { VendorRepository } from '../repositories/VendorRepository';
import { Vendor } from '../types';

export class VendorService {
  private vendorRepository: VendorRepository;

  constructor(vendorRepository?: VendorRepository) {
    this.vendorRepository = vendorRepository || new VendorRepository();
  }

  /**
   * Validate email format
   * Returns true if email is valid, false otherwise
   */
  private validateEmail(email: string): boolean {
    // RFC 5322 compliant email regex (simplified version)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Create a new vendor with email validation
   */
  async createVendor(vendorData: Omit<Vendor, 'id' | 'createdAt' | 'updatedAt'>): Promise<Vendor> {
    // Validate email format before persistence
    if (!this.validateEmail(vendorData.email)) {
      throw new Error(`Invalid email format: ${vendorData.email}`);
    }

    try {
      return await this.vendorRepository.create(vendorData);
    } catch (error) {
      if (error instanceof Error) {
        // Handle unique constraint violation for email
        if (error.message.includes('unique') || error.message.includes('Unique constraint')) {
          throw new Error(`A vendor with email ${vendorData.email} already exists`);
        }
        throw error;
      }
      throw error;
    }
  }

  /**
   * Get a vendor by ID
   */
  async getVendor(id: string): Promise<Vendor | null> {
    return await this.vendorRepository.findById(id);
  }

  /**
   * List all vendors with optional pagination
   */
  async listVendors(options?: { page?: number; limit?: number }): Promise<{ vendors: Vendor[]; total: number; page: number; limit: number }> {
    const page = options?.page || 1;
    const limit = options?.limit || 50;
    const skip = (page - 1) * limit;

    const [vendors, total] = await Promise.all([
      this.vendorRepository.findAll({ skip, take: limit }),
      this.vendorRepository.count(),
    ]);

    return {
      vendors,
      total,
      page,
      limit,
    };
  }

  /**
   * Update a vendor
   */
  async updateVendor(id: string, vendorData: Partial<Omit<Vendor, 'id' | 'createdAt' | 'updatedAt'>>): Promise<Vendor> {
    // Validate email format if email is being updated
    if (vendorData.email && !this.validateEmail(vendorData.email)) {
      throw new Error(`Invalid email format: ${vendorData.email}`);
    }

    const updated = await this.vendorRepository.update(id, vendorData);
    if (!updated) {
      throw new Error(`Vendor not found: ${id}`);
    }
    return updated;
  }

  /**
   * Delete a vendor
   * Note: Will fail if vendor has associated proposals (preserves proposal references)
   */
  async deleteVendor(id: string): Promise<void> {
    const deleted = await this.vendorRepository.delete(id);
    if (!deleted) {
      throw new Error(`Vendor not found: ${id}`);
    }
  }
}
