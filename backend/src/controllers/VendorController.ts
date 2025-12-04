import { Request, Response, NextFunction } from 'express';
import { VendorService } from '../services/VendorService';
import { Vendor } from '../types';

export class VendorController {
  private vendorService: VendorService;

  constructor(vendorService?: VendorService) {
    this.vendorService = vendorService || new VendorService();
  }

  /**
   * Create a new vendor
   * POST /api/vendors
   */
  createVendor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const vendorData: Omit<Vendor, 'id' | 'createdAt' | 'updatedAt'> = {
        name: req.body.name.trim(),
        email: req.body.email.trim(),
        contactPerson: req.body.contactPerson?.trim(),
        phone: req.body.phone?.trim(),
        address: req.body.address?.trim(),
      };

      const vendor = await this.vendorService.createVendor(vendorData);
      res.status(201).json(vendor);
    } catch (error) {
      next(error);
    }
  };

  /**
   * List all vendors with pagination
   * GET /api/vendors
   */
  listVendors = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

      const result = await this.vendorService.listVendors({ page, limit });
      res.json(result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get vendor details by ID
   * GET /api/vendors/:id
   */
  getVendor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const vendor = await this.vendorService.getVendor(id);

      if (!vendor) {
        res.status(404).json({ error: `Vendor not found: ${id}` });
        return;
      }

      res.json(vendor);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update vendor
   * PUT /api/vendors/:id
   */
  updateVendor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      // Build update data from request body
      const updateData: Partial<Omit<Vendor, 'id' | 'createdAt' | 'updatedAt'>> = {};
      
      if (req.body.name !== undefined) {
        updateData.name = req.body.name.trim();
      }
      if (req.body.email !== undefined) {
        updateData.email = req.body.email.trim();
      }
      if (req.body.contactPerson !== undefined) {
        updateData.contactPerson = req.body.contactPerson?.trim();
      }
      if (req.body.phone !== undefined) {
        updateData.phone = req.body.phone?.trim();
      }
      if (req.body.address !== undefined) {
        updateData.address = req.body.address?.trim();
      }

      const vendor = await this.vendorService.updateVendor(id, updateData);
      res.json(vendor);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Delete vendor
   * DELETE /api/vendors/:id
   */
  deleteVendor = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      await this.vendorService.deleteVendor(id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };
}
