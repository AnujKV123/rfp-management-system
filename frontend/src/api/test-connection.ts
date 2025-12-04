/**
 * API Connection Test Utility
 * 
 * Run this to verify the frontend can connect to the backend API
 * Usage: npm run dev (then open browser console and check for logs)
 */

import { healthApi, vendorApi, apiConfig, ApiClientError } from './client';

export async function testApiConnection() {
  console.log('🔍 Testing API Connection...');
  console.log('📍 API Base URL:', apiConfig.baseUrl);
  console.log('⏱️  Timeout:', apiConfig.timeout, 'ms');
  console.log('');

  const results = {
    health: false,
    vendors: false,
    errors: [] as string[],
  };

  // Test 1: Health Check
  try {
    console.log('1️⃣ Testing health endpoint...');
    const health = await healthApi.check();
    console.log('✅ Health check passed:', health);
    results.health = true;
  } catch (error) {
    console.error('❌ Health check failed:', error);
    if (error instanceof ApiClientError) {
      results.errors.push(`Health: ${error.error.type} - ${error.error.message}`);
    } else {
      results.errors.push(`Health: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  console.log('');

  // Test 2: Vendors List
  try {
    console.log('2️⃣ Testing vendors endpoint...');
    const vendors = await vendorApi.list();
    console.log(`✅ Vendors list retrieved: ${vendors.length} vendors found`);
    results.vendors = true;
    
    if (vendors.length > 0) {
      console.log('   Sample vendor:', vendors[0]);
    }
  } catch (error) {
    console.error('❌ Vendors list failed:', error);
    if (error instanceof ApiClientError) {
      results.errors.push(`Vendors: ${error.error.type} - ${error.error.message}`);
    } else {
      results.errors.push(`Vendors: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  console.log('');
  console.log('📊 Test Results:');
  console.log('================');
  console.log('Health Check:', results.health ? '✅ PASS' : '❌ FAIL');
  console.log('Vendors API:', results.vendors ? '✅ PASS' : '❌ FAIL');
  
  if (results.errors.length > 0) {
    console.log('');
    console.log('❌ Errors:');
    results.errors.forEach(err => console.log('  -', err));
  }

  console.log('');
  
  if (results.health && results.vendors) {
    console.log('🎉 All tests passed! API connection is working.');
  } else {
    console.log('⚠️  Some tests failed. Check the errors above.');
    console.log('');
    console.log('💡 Troubleshooting:');
    console.log('  1. Make sure the backend server is running (npm run dev in backend/)');
    console.log('  2. Check that the backend is running on', apiConfig.baseUrl);
    console.log('  3. Verify CORS is enabled on the backend');
    console.log('  4. Check browser console for network errors');
  }

  return results;
}

// Auto-run in development mode
if (import.meta.env.DEV) {
  console.log('🚀 API Connection Test (Development Mode)');
  console.log('==========================================');
  
  // Run test after a short delay to let the app initialize
  setTimeout(() => {
    testApiConnection();
  }, 1000);
}
