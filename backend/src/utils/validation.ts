// Validation utilities for the RFP Management System

import { RFP, Vendor } from '../types';

/**
 * Validates email format using RFC 5322 compliant regex
 * @param email - Email address to validate
 * @returns true if email is valid, false otherwise
 */
export function isValidEmail(email: string): boolean {
  if (!email || typeof email !== 'string') {
    return false;
  }

  // RFC 5322 compliant email regex (simplified but robust)
  // Requires at least one dot in domain to ensure proper TLD
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  
  return emailRegex.test(email);
}

/**
 * Validation result interface
 */
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Validates RFP structure and required fields
 * @param rfp - Partial RFP object to validate
 * @returns ValidationResult with errors if any
 */
export function validateRFPStructure(rfp: Partial<RFP>): ValidationResult {
  const errors: string[] = [];

  // Validate description
  if (!rfp.description || typeof rfp.description !== 'string' || rfp.description.trim().length === 0) {
    errors.push('Description is required and must be a non-empty string');
  }

  // Validate structured data
  if (!rfp.structuredData) {
    errors.push('Structured data is required');
    return { isValid: false, errors };
  }

  const { structuredData } = rfp;

  // Validate items array
  if (!Array.isArray(structuredData.items) || structuredData.items.length === 0) {
    errors.push('At least one item is required');
  } else {
    structuredData.items.forEach((item, index) => {
      if (!item.name || typeof item.name !== 'string' || item.name.trim().length === 0) {
        errors.push(`Item ${index + 1}: name is required`);
      }
      if (typeof item.quantity !== 'number' || item.quantity <= 0) {
        errors.push(`Item ${index + 1}: quantity must be a positive number`);
      }
      if (!item.specifications || typeof item.specifications !== 'string') {
        errors.push(`Item ${index + 1}: specifications are required`);
      }
    });
  }

  // Validate budget
  if (typeof structuredData.budget !== 'number' || structuredData.budget < 0) {
    errors.push('Budget must be a non-negative number');
  }

  // Validate currency
  if (!structuredData.currency || typeof structuredData.currency !== 'string' || structuredData.currency.trim().length === 0) {
    errors.push('Currency is required');
  }

  // Validate delivery timeline
  if (!structuredData.deliveryTimeline || typeof structuredData.deliveryTimeline !== 'string' || structuredData.deliveryTimeline.trim().length === 0) {
    errors.push('Delivery timeline is required');
  }

  // Validate payment terms
  if (!structuredData.paymentTerms || typeof structuredData.paymentTerms !== 'string' || structuredData.paymentTerms.trim().length === 0) {
    errors.push('Payment terms are required');
  }

  // Validate warranty requirements
  if (!structuredData.warrantyRequirements || typeof structuredData.warrantyRequirements !== 'string' || structuredData.warrantyRequirements.trim().length === 0) {
    errors.push('Warranty requirements are required');
  }

  // Validate status if provided
  if (rfp.status && !['draft', 'sent', 'closed'].includes(rfp.status)) {
    errors.push('Status must be one of: draft, sent, closed');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Identifies missing required fields in RFP structured data
 * @param structuredData - Partial structured data to check
 * @returns Array of missing field names
 */
export function identifyMissingRFPFields(structuredData: Partial<RFP['structuredData']>): string[] {
  const missingFields: string[] = [];
  const requiredFields = [
    'items',
    'budget',
    'currency',
    'deliveryTimeline',
    'paymentTerms',
    'warrantyRequirements'
  ];

  requiredFields.forEach(field => {
    if (!structuredData[field as keyof RFP['structuredData']]) {
      missingFields.push(field);
    } else if (field === 'items' && Array.isArray(structuredData.items) && structuredData.items.length === 0) {
      missingFields.push('items (array is empty)');
    }
  });

  return missingFields;
}

/**
 * Validates vendor data
 * @param vendor - Partial vendor object to validate
 * @returns ValidationResult with errors if any
 */
export function validateVendorData(vendor: Partial<Vendor>): ValidationResult {
  const errors: string[] = [];

  // Validate name
  if (!vendor.name || typeof vendor.name !== 'string' || vendor.name.trim().length === 0) {
    errors.push('Vendor name is required and must be a non-empty string');
  }

  // Validate email
  if (!vendor.email || typeof vendor.email !== 'string') {
    errors.push('Vendor email is required');
  } else if (!isValidEmail(vendor.email)) {
    errors.push('Vendor email format is invalid');
  }

  // Validate optional fields if provided
  if (vendor.contactPerson !== undefined && vendor.contactPerson !== null) {
    if (typeof vendor.contactPerson !== 'string' || vendor.contactPerson.trim().length === 0) {
      errors.push('Contact person must be a non-empty string if provided');
    }
  }

  if (vendor.phone !== undefined && vendor.phone !== null) {
    if (typeof vendor.phone !== 'string' || vendor.phone.trim().length === 0) {
      errors.push('Phone must be a non-empty string if provided');
    }
  }

  if (vendor.address !== undefined && vendor.address !== null) {
    if (typeof vendor.address !== 'string' || vendor.address.trim().length === 0) {
      errors.push('Address must be a non-empty string if provided');
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Sanitizes string input by trimming whitespace
 * @param input - String to sanitize
 * @returns Sanitized string
 */
export function sanitizeString(input: string): string {
  if (typeof input !== 'string') {
    return '';
  }
  return input.trim();
}
