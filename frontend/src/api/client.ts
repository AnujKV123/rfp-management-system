/**
 * Simplified API Client for RFP Management System
 * 
 * Configuration is loaded from environment variables:
 * - VITE_API_URL: Backend API base URL
 * - VITE_API_TIMEOUT: Request timeout in milliseconds
 */

// Load configuration from environment variables
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const API_TIMEOUT = parseInt(import.meta.env.VITE_API_TIMEOUT || '30000');

// API Error interface
export interface ApiError {
  type: string;
  message: string;
}

// Custom error class for API errors
export class ApiClientError extends Error {
  constructor(
    public status: number,
    public error: ApiError
  ) {
    super(error.message);
    this.name = 'ApiClientError';
  }
}

/**
 * Core fetch wrapper with error handling and timeout
 */
async function request<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);

  try {
    const url = `${API_BASE_URL}/api${endpoint}`;
    
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    // Handle error responses
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({
        error: {
          type: 'UnknownError',
          message: `HTTP ${response.status}: ${response.statusText}`,
        },
      }));
      throw new ApiClientError(response.status, errorData.error);
    }

    // Handle 204 No Content
    if (response.status === 204) {
      return undefined as T;
    }

    return await response.json();
  } catch (error) {
    clearTimeout(timeoutId);
    
    if (error instanceof ApiClientError) {
      throw error;
    }
    
    // Handle timeout
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiClientError(0, {
        type: 'TimeoutError',
        message: 'Request timed out',
      });
    }
    
    // Handle network errors
    throw new ApiClientError(0, {
      type: 'NetworkError',
      message: error instanceof Error ? error.message : 'Network request failed',
    });
  }
}

/**
 * Vendor API
 */
export const vendorApi = {
  list: () => request<{ vendors: any[]; total: number; page: number; limit: number }>('/vendors'),
  
  getById: (id: string) => request<any>(`/vendors/${id}`),
  
  create: (vendor: {
    name: string;
    email: string;
    contactPerson?: string;
    phone?: string;
    address?: string;
  }) => request<any>('/vendors', {
    method: 'POST',
    body: JSON.stringify(vendor),
  }),
  
  update: (id: string, vendor: {
    name?: string;
    email?: string;
    contactPerson?: string;
    phone?: string;
    address?: string;
  }) => request<any>(`/vendors/${id}`, {
    method: 'PUT',
    body: JSON.stringify(vendor),
  }),
  
  delete: (id: string) => request<void>(`/vendors/${id}`, {
    method: 'DELETE',
  }),
};

/**
 * RFP API
 */
export const rfpApi = {
  list: () => request<{ rfps: any[]; total: number; page: number; limit: number }>('/rfps'),
  
  getById: (id: string) => request<any>(`/rfps/${id}`),
  
  create: (description: string) => request<any>('/rfps', {
    method: 'POST',
    body: JSON.stringify({ description }),
  }),
  
  sendToVendors: (id: string, vendorIds: string[]) => request<any>(`/rfps/${id}/send`, {
    method: 'POST',
    body: JSON.stringify({ vendorIds }),
  }),
  
  getProposals: (id: string) => request<any[]>(`/rfps/${id}/proposals`),
  
  getComparison: (id: string) => request<any>(`/rfps/${id}/comparison`),
};

/**
 * Proposal API
 */
export const proposalApi = {
  processEmail: (email: {
    from: string;
    to: string;
    subject: string;
    body: string;
    htmlBody?: string;
    attachments?: any[];
  }) => request<any>('/proposals/process-email', {
    method: 'POST',
    body: JSON.stringify(email),
  }),
};

/**
 * Health Check API
 */
export const healthApi = {
  check: () => request<{ status: string; timestamp: string }>('/health'),
};

/**
 * Export API configuration for debugging
 */
export const apiConfig = {
  baseUrl: API_BASE_URL,
  timeout: API_TIMEOUT,
};
