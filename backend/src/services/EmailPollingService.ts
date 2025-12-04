import { EmailService } from './EmailService';
import { ProposalService } from './ProposalService';
import { DeadLetterQueue } from './DeadLetterQueue';
import { RawEmail } from '../types';

/**
 * Background service that polls for new emails and processes them
 */
export class EmailPollingService {
  private emailService: EmailService;
  private proposalService: ProposalService;
  private deadLetterQueue: DeadLetterQueue;
  private isRunning: boolean = false;
  private pollIntervalMs: number;
  private retryIntervalMs: number;
  private retryTimer: NodeJS.Timeout | null = null;

  constructor(
    emailService?: EmailService,
    proposalService?: ProposalService,
    deadLetterQueue?: DeadLetterQueue,
    pollIntervalMs?: number,
    retryIntervalMs?: number
  ) {
    this.emailService = emailService || new EmailService();
    this.proposalService = proposalService || new ProposalService();
    this.deadLetterQueue = deadLetterQueue || new DeadLetterQueue();
    this.pollIntervalMs = pollIntervalMs || parseInt(process.env.EMAIL_POLL_INTERVAL_MS || '60000');
    this.retryIntervalMs = retryIntervalMs || 30000; // Check for retries every 30 seconds
  }

  /**
   * Start the email polling service
   * Polls for new emails every 60 seconds (or configured interval)
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.log('Email polling service is already running');
      return;
    }

    this.isRunning = true;
    console.log(`Starting email polling service with ${this.pollIntervalMs}ms interval`);

    // Start the email listener with callback to process emails
    await this.emailService.startEmailListener(async (email: RawEmail) => {
      await this.processEmail(email);
    });

    // Start retry processor for failed emails
    this.startRetryProcessor();
  }

  /**
   * Stop the email polling service
   */
  stop(): void {
    if (!this.isRunning) {
      console.log('Email polling service is not running');
      return;
    }

    this.isRunning = false;
    this.emailService.stopEmailListener();
    
    // Stop retry processor
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    
    console.log('Email polling service stopped');
  }

  /**
   * Process a single email through ProposalService
   * Logs processing results and adds to dead letter queue on failure
   */
  private async processEmail(email: RawEmail, isRetry: boolean = false): Promise<void> {
    const retryPrefix = isRetry ? '[RETRY] ' : '';
    console.log(`${retryPrefix}Processing email from ${email.from} - Subject: ${email.subject}`);
    
    try {
      const proposal = await this.proposalService.processIncomingEmail(email);
      
      console.log(`✓ Successfully processed email and created proposal ${proposal.id}`);
      console.log(`  - RFP ID: ${proposal.rfpId}`);
      console.log(`  - Vendor ID: ${proposal.vendorId}`);
      console.log(`  - Status: ${proposal.processingStatus}`);
      
      if (proposal.processingStatus === 'pending') {
        console.warn(`  ⚠ Proposal flagged for verification (low confidence)`);
      } else if (proposal.processingStatus === 'failed') {
        console.error(`  ✗ Proposal processing failed - stored for manual review`);
      }

      // Remove from dead letter queue if it was a retry
      if (isRetry) {
        this.deadLetterQueue.removeEmail(email);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`✗ Failed to process email from ${email.from}:`, error);
      console.error(`  Subject: ${email.subject}`);
      console.error(`  Error: ${errorMessage}`);
      
      // Add to dead letter queue for retry
      const shouldRetry = this.deadLetterQueue.addFailedEmail(email, errorMessage);
      
      if (shouldRetry) {
        console.log(`  → Email added to dead letter queue for retry`);
      } else {
        console.error(`  → Email has exceeded max retries and will not be retried`);
      }
      
      // Error is logged but not re-thrown to allow processing of other emails
    }
  }

  /**
   * Start the retry processor that periodically checks for failed emails ready for retry
   */
  private startRetryProcessor(): void {
    const processRetries = async () => {
      if (!this.isRunning) {
        return;
      }

      try {
        const emailsToRetry = this.deadLetterQueue.getEmailsReadyForRetry();
        
        if (emailsToRetry.length > 0) {
          console.log(`Found ${emailsToRetry.length} email(s) ready for retry`);
          
          for (const failedEmail of emailsToRetry) {
            await this.processEmail(failedEmail.email, true);
          }
        }
      } catch (error) {
        console.error('Error in retry processor:', error);
      }

      // Schedule next retry check
      if (this.isRunning) {
        this.retryTimer = setTimeout(processRetries, this.retryIntervalMs);
      }
    };

    // Start the retry processor
    this.retryTimer = setTimeout(processRetries, this.retryIntervalMs);
    console.log(`Started retry processor with ${this.retryIntervalMs}ms interval`);
  }

  /**
   * Check if the service is running
   */
  isServiceRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Get dead letter queue statistics
   */
  getDeadLetterQueueStats() {
    return {
      queueSize: this.deadLetterQueue.getQueueSize(),
      failedEmails: this.deadLetterQueue.getAllFailedEmails(),
    };
  }

  /**
   * Get the dead letter queue instance (for testing/monitoring)
   */
  getDeadLetterQueue(): DeadLetterQueue {
    return this.deadLetterQueue;
  }
}
