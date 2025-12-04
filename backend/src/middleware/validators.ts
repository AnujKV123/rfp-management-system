import { Request, Response, NextFunction } from 'express';

/**
 * Validation middleware for vendor creation/update
 */
export const validateVendorData = (req: Request, res: Response, next: NextFunction) => {
  const { name, email } = req.body;

  if (req.method === 'POST') {
    // For creation, name and email are required
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({ error: 'Vendor name is required' });
    }

    if (!email || typeof email !== 'string' || email.trim() === '') {
      return res.status(400).json({ error: 'Vendor email is required' });
    }
  }

  // For updates, validate only if fields are provided
  if (name !== undefined && (typeof name !== 'string' || name.trim() === '')) {
    return res.status(400).json({ error: 'Vendor name must be a non-empty string' });
  }

  if (email !== undefined && (typeof email !== 'string' || email.trim() === '')) {
    return res.status(400).json({ error: 'Vendor email must be a non-empty string' });
  }

  next();
};

/**
 * Validation middleware for RFP creation
 */
export const validateRFPCreation = (req: Request, res: Response, next: NextFunction) => {
  const { description } = req.body;

  if (!description || typeof description !== 'string' || description.trim() === '') {
    return res.status(400).json({ error: 'RFP description is required' });
  }

  next();
};

/**
 * Validation middleware for sending RFP
 */
export const validateRFPSend = (req: Request, res: Response, next: NextFunction) => {
  const { vendorIds } = req.body;

  if (!vendorIds || !Array.isArray(vendorIds) || vendorIds.length === 0) {
    return res.status(400).json({ error: 'At least one vendor ID is required' });
  }

  // Validate all vendor IDs are strings
  if (!vendorIds.every((id: any) => typeof id === 'string')) {
    return res.status(400).json({ error: 'All vendor IDs must be strings' });
  }

  next();
};

/**
 * Validation middleware for email processing
 */
export const validateEmailData = (req: Request, res: Response, next: NextFunction) => {
  const { from, to, subject, body } = req.body;

  if (!from || typeof from !== 'string' || from.trim() === '') {
    return res.status(400).json({ error: 'Email "from" address is required' });
  }

  if (!to || typeof to !== 'string' || to.trim() === '') {
    return res.status(400).json({ error: 'Email "to" address is required' });
  }

  if (!subject || typeof subject !== 'string') {
    return res.status(400).json({ error: 'Email subject is required' });
  }

  if (!body || typeof body !== 'string' || body.trim() === '') {
    return res.status(400).json({ error: 'Email body is required' });
  }

  next();
};
