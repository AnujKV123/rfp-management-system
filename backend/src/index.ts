import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import vendorRoutes from './routes/vendors';
import rfpRoutes from './routes/rfps';
import proposalRoutes from './routes/proposals';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { EmailPollingService } from './services/EmailPollingService';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// API routes
app.use('/api/vendors', vendorRoutes);
app.use('/api/rfps', rfpRoutes);
app.use('/api/proposals', proposalRoutes);

// 404 handler for undefined routes
app.use(notFoundHandler);

// Global error handling middleware (must be last)
app.use(errorHandler);

// Initialize email polling service
let emailPollingService: EmailPollingService | null = null;

// Only start server if not in test environment
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    
    // Start email polling service
    emailPollingService = new EmailPollingService();
    emailPollingService.start().catch((error) => {
      console.error('Failed to start email polling service:', error);
    });
  });
}

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  if (emailPollingService) {
    emailPollingService.stop();
  }
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  if (emailPollingService) {
    emailPollingService.stop();
  }
  process.exit(0);
});

export default app;
