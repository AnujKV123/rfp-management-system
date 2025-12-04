// Core domain models for the RFP Management System

export interface RFP {
  id: string;
  description: string;
  structuredData: {
    items: Array<{
      name: string;
      quantity: number;
      specifications: string;
    }>;
    budget: number;
    currency: string;
    deliveryTimeline: string;
    paymentTerms: string;
    warrantyRequirements: string;
    additionalTerms?: string;
  };
  status: 'draft' | 'sent' | 'closed';
  createdAt: Date;
  sentAt?: Date;
}

export interface Vendor {
  id: string;
  name: string;
  email: string;
  contactPerson?: string;
  phone?: string;
  address?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RFPVendor {
  rfpId: string;
  vendorId: string;
  sentAt: Date;
}

export interface Proposal {
  id: string;
  rfpId: string;
  vendorId: string;
  rawEmailId: string;
  extractedData: {
    items: Array<{
      name: string;
      unitPrice: number;
      totalPrice: number;
      specifications?: string;
    }>;
    totalPrice: number;
    currency: string;
    deliveryTimeline: string;
    paymentTerms: string;
    warrantyOffered: string;
    additionalConditions?: string;
  };
  completenessScore: number;
  aiSummary: string;
  receivedAt: Date;
  processingStatus: 'pending' | 'processed' | 'failed';
}

export interface RawEmail {
  id: string;
  from: string;
  to: string;
  subject: string;
  body: string;
  htmlBody?: string;
  attachments: Array<{
    filename: string;
    contentType: string;
    content: Buffer;
  }>;
  receivedAt: Date;
  processed: boolean;
}

export interface Comparison {
  rfpId: string;
  proposals: Proposal[];
  analysis: {
    priceComparison: Array<{
      vendorId: string;
      vendorName: string;
      totalPrice: number;
      priceRank: number;
    }>;
    deliveryComparison: Array<{
      vendorId: string;
      vendorName: string;
      deliveryDays: number;
      deliveryRank: number;
    }>;
    completenessComparison: Array<{
      vendorId: string;
      vendorName: string;
      score: number;
      missingItems: string[];
    }>;
  };
  recommendation: {
    recommendedVendorId: string;
    reasoning: string;
    alternativeOptions: string;
  };
  generatedAt: Date;
}
