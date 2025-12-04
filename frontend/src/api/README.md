# Frontend API Client

Simplified API client for the RFP Management System frontend.

## Configuration

The API client is configured using environment variables in `.env`:

```env
# Backend API URL
VITE_API_URL=http://localhost:3000

# API Timeout (milliseconds)
VITE_API_TIMEOUT=30000
```

### Environment Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. Update `VITE_API_URL` if your backend runs on a different URL

3. Restart the dev server after changing `.env` files

## Usage

### Import the API client

```typescript
import { vendorApi, rfpApi, proposalApi, healthApi } from './api/client';
```

### Vendor API

```typescript
// List all vendors
const vendors = await vendorApi.list();

// Get vendor by ID
const vendor = await vendorApi.getById('vendor-id');

// Create vendor
const newVendor = await vendorApi.create({
  name: 'Acme Corp',
  email: 'contact@acme.com',
  contactPerson: 'John Doe',
  phone: '+1-555-0123',
  address: '123 Main St'
});

// Update vendor
const updated = await vendorApi.update('vendor-id', {
  phone: '+1-555-9999'
});

// Delete vendor
await vendorApi.delete('vendor-id');
```

### RFP API

```typescript
// List all RFPs
const rfps = await rfpApi.list();

// Get RFP by ID
const rfp = await rfpApi.getById('rfp-id');

// Create RFP
const newRfp = await rfpApi.create('Office supplies for Q1 2024');

// Send RFP to vendors
await rfpApi.sendToVendors('rfp-id', ['vendor-1', 'vendor-2']);

// Get proposals for RFP
const proposals = await rfpApi.getProposals('rfp-id');

// Get comparison analysis
const comparison = await rfpApi.getComparison('rfp-id');
```

### Proposal API

```typescript
// Process email proposal
const proposal = await proposalApi.processEmail({
  from: 'vendor@company.com',
  to: 'rfp@mycompany.com',
  subject: 'Proposal Response',
  body: 'Here is our proposal...',
  htmlBody: '<p>Here is our proposal...</p>',
  attachments: []
});
```

### Health Check

```typescript
// Check API health
const health = await healthApi.check();
console.log(health.status); // 'ok'
```

## Error Handling

All API methods throw `ApiClientError` on failure:

```typescript
import { ApiClientError } from './api/client';

try {
  const vendor = await vendorApi.getById('non-existent-id');
} catch (error) {
  if (error instanceof ApiClientError) {
    console.error('Status:', error.status);
    console.error('Type:', error.error.type);
    console.error('Message:', error.error.message);
    
    // Handle specific errors
    if (error.status === 404) {
      console.log('Vendor not found');
    } else if (error.status === 0) {
      console.log('Network error or timeout');
    }
  }
}
```

### Error Types

- **NetworkError**: Network connection failed
- **TimeoutError**: Request exceeded timeout limit
- **NotFoundError**: Resource not found (404)
- **ValidationError**: Invalid request data (400)
- **UnknownError**: Other errors

## Testing

### Run Unit Tests

```bash
npm test
```

### Test API Connection

The API connection is automatically tested in development mode. Check the browser console for results.

You can also manually test:

```typescript
import { testApiConnection } from './api/test-connection';

// Run connection test
const results = await testApiConnection();
```

### Expected Console Output

```
🚀 API Connection Test (Development Mode)
==========================================
🔍 Testing API Connection...
📍 API Base URL: http://localhost:3000
⏱️  Timeout: 30000 ms

1️⃣ Testing health endpoint...
✅ Health check passed: { status: 'ok', timestamp: '...' }

2️⃣ Testing vendors endpoint...
✅ Vendors list retrieved: 5 vendors found

📊 Test Results:
================
Health Check: ✅ PASS
Vendors API: ✅ PASS

🎉 All tests passed! API connection is working.
```

## Architecture

### Simplified Design

The API client follows a simple, flat structure:

```
frontend/src/api/
├── client.ts           # Main API client (simplified)
├── client.test.ts      # Unit tests
├── test-connection.ts  # Connection testing utility
└── README.md          # This file
```

### Key Features

✅ **Environment-based configuration** - No hardcoded URLs
✅ **Automatic timeout handling** - Prevents hanging requests
✅ **Consistent error handling** - All errors use ApiClientError
✅ **Simple, flat API** - No complex abstractions
✅ **TypeScript support** - Full type safety
✅ **Automatic testing** - Connection test runs in dev mode

### What Changed

**Before (Complex):**
- Multiple abstraction layers
- Hardcoded API URL
- Complex error handling
- No timeout handling
- No configuration management

**After (Simplified):**
- Single request function
- Environment-based configuration
- Consistent error handling
- Built-in timeout
- Automatic connection testing

## Troubleshooting

### "Network request failed"

**Problem:** Cannot connect to backend

**Solutions:**
1. Ensure backend is running: `cd backend && npm run dev`
2. Check `VITE_API_URL` in `.env` matches backend URL
3. Verify backend is running on correct port (default: 3000)

### "Request timed out"

**Problem:** Request took longer than timeout limit

**Solutions:**
1. Increase `VITE_API_TIMEOUT` in `.env`
2. Check backend performance
3. Check network connection

### CORS Errors

**Problem:** Browser blocks requests due to CORS policy

**Solutions:**
1. Ensure backend has CORS enabled
2. Check backend CORS configuration allows your frontend origin
3. In development, use Vite proxy (already configured)

### Environment Variables Not Loading

**Problem:** Changes to `.env` not taking effect

**Solutions:**
1. Restart the dev server (`npm run dev`)
2. Ensure `.env` file is in `frontend/` directory
3. Check variable names start with `VITE_`

## Production Deployment

### Update Environment Variables

For production, update `.env` or set environment variables:

```env
VITE_API_URL=https://api.yourcompany.com
VITE_API_TIMEOUT=30000
```

### Build

```bash
npm run build
```

The environment variables will be embedded in the build at build time.

### Verify Configuration

After deployment, check the browser console for the connection test results, or manually check:

```javascript
import { apiConfig } from './api/client';
console.log('API URL:', apiConfig.baseUrl);
```

## Best Practices

1. **Always use environment variables** for configuration
2. **Handle errors gracefully** with try-catch blocks
3. **Show user-friendly error messages** instead of technical details
4. **Test API connection** before deploying
5. **Monitor timeout values** and adjust if needed
6. **Use TypeScript types** for request/response data
7. **Keep API methods simple** - one method, one purpose

## Support

For issues or questions:
1. Check browser console for error messages
2. Run connection test: `testApiConnection()`
3. Verify backend is running and accessible
4. Check environment variables are correct
