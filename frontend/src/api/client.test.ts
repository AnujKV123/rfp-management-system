/**
 * API Client Tests
 * 
 * These tests verify the API client configuration and basic functionality
 */

import { describe, it, expect, beforeAll, vi } from 'vitest';
import { vendorApi, rfpApi, proposalApi, healthApi, apiConfig, ApiClientError } from './client';

describe('API Client Configuration', () => {
  it('should load configuration from environment variables', () => {
    expect(apiConfig.baseUrl).toBeDefined();
    expect(apiConfig.timeout).toBeGreaterThan(0);
    console.log('API Base URL:', apiConfig.baseUrl);
    console.log('API Timeout:', apiConfig.timeout, 'ms');
  });

  it('should have correct base URL format', () => {
    expect(apiConfig.baseUrl).toMatch(/^https?:\/\//);
  });
});

describe('API Client Structure', () => {
  it('should have vendorApi with all methods', () => {
    expect(vendorApi).toHaveProperty('list');
    expect(vendorApi).toHaveProperty('getById');
    expect(vendorApi).toHaveProperty('create');
    expect(vendorApi).toHaveProperty('update');
    expect(vendorApi).toHaveProperty('delete');
  });

  it('should have rfpApi with all methods', () => {
    expect(rfpApi).toHaveProperty('list');
    expect(rfpApi).toHaveProperty('getById');
    expect(rfpApi).toHaveProperty('create');
    expect(rfpApi).toHaveProperty('sendToVendors');
    expect(rfpApi).toHaveProperty('getProposals');
    expect(rfpApi).toHaveProperty('getComparison');
  });

  it('should have proposalApi with all methods', () => {
    expect(proposalApi).toHaveProperty('processEmail');
  });

  it('should have healthApi with check method', () => {
    expect(healthApi).toHaveProperty('check');
  });
});

describe('API Error Handling', () => {
  it('should create ApiClientError with correct properties', () => {
    const error = new ApiClientError(404, {
      type: 'NotFoundError',
      message: 'Resource not found',
    });

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('ApiClientError');
    expect(error.status).toBe(404);
    expect(error.error.type).toBe('NotFoundError');
    expect(error.error.message).toBe('Resource not found');
    expect(error.message).toBe('Resource not found');
  });
});

// Mock fetch for integration-style tests
describe('API Client Integration (Mocked)', () => {
  beforeAll(() => {
    // Mock fetch globally
    globalThis.fetch = vi.fn() as any;
  });

  it('should make GET request with correct URL', async () => {
    const mockResponse = {
      ok: true,
      status: 200,
      json: async () => [{ id: '1', name: 'Test Vendor' }],
    };
    
    (globalThis.fetch as any).mockResolvedValueOnce(mockResponse);

    await vendorApi.list();

    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/vendors'),
      expect.objectContaining({
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
        }),
      })
    );
  });

  it('should make POST request with body', async () => {
    const mockResponse = {
      ok: true,
      status: 201,
      json: async () => ({ id: '1', name: 'New Vendor' }),
    };
    
    (globalThis.fetch as any).mockResolvedValueOnce(mockResponse);

    const vendorData = {
      name: 'New Vendor',
      email: 'vendor@example.com',
    };

    await vendorApi.create(vendorData);

    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/vendors'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(vendorData),
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
        }),
      })
    );
  });

  it('should handle 404 errors', async () => {
    const mockResponse = {
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: async () => ({
        error: {
          type: 'NotFoundError',
          message: 'Vendor not found',
        },
      }),
    };
    
    (globalThis.fetch as any).mockResolvedValueOnce(mockResponse);

    await expect(vendorApi.getById('non-existent-id')).rejects.toThrow(ApiClientError);
  });

  it('should handle network errors', async () => {
    (globalThis.fetch as any).mockRejectedValueOnce(new Error('Network error'));

    await expect(vendorApi.list()).rejects.toThrow(ApiClientError);
  });
});
