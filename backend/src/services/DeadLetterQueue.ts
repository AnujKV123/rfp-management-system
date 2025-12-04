import { RawEmail } from '../types';

/**
 * Represents a failed email processing attempt
 */
export interface FailedEmail {
  email: RawEmail;
  error: string;
  attemptCount: number;
  firstFailedAt: Date;
  lastFailedAt: Date;
  nextRetryAt: Date;
}

/**
 * Dead Letter Queue for failed email processing
 * Stores failed emails and manages retry logic with exponential backoff
 */
export class DeadLetterQueue {
  private queue: Map<string, FailedEmail> = new Map();
  private maxRetries: number;
  private baseDelayMs: number;
  private alertThreshold: number;

  constructor(
    maxRetries: number = 5,
    baseDelayMs: number = 60000, // 1 minute
    alertThreshold: number = 3
  ) {
    this.maxRetries = maxRetries;
    this.baseDelayMs = baseDelayMs;
    this.alertThreshold = alertThreshold;
  }

  /**
   * Add a failed email to the queue
   * Returns true if email should be retried, false if max retries exceeded
   */
  addFailedEmail(email: RawEmail, error: string): boolean {
    const key = this.getEmailKey(email);
    const existing = this.queue.get(key);
    const now = new Date();

    if (existing) {
      // Increment attempt count
      existing.attemptCount++;
      existing.lastFailedAt = now;
      existing.error = error;
      
      // Calculate next retry time with exponential backoff
      const delayMs = this.calculateBackoff(existing.attemptCount);
      existing.nextRetryAt = new Date(now.getTime() + delayMs);

      // Check if we've exceeded max retries
      if (existing.attemptCount >= this.maxRetries) {
        console.error(`Email ${key} has exceeded max retries (${this.maxRetries})`);
        this.alertOnRepeatedFailure(existing);
        return false;
      }

      // Alert if we've hit the threshold
      if (existing.attemptCount === this.alertThreshold) {
        this.alertOnRepeatedFailure(existing);
      }

      this.queue.set(key, existing);
      return true;
    } else {
      // First failure
      const delayMs = this.calculateBackoff(1);
      const failedEmail: FailedEmail = {
        email,
        error,
        attemptCount: 1,
        firstFailedAt: now,
        lastFailedAt: now,
        nextRetryAt: new Date(now.getTime() + delayMs),
      };

      this.queue.set(key, failedEmail);
      console.log(`Added email to dead letter queue: ${key} (attempt 1/${this.maxRetries})`);
      return true;
    }
  }

  /**
   * Get emails that are ready for retry
   */
  getEmailsReadyForRetry(): FailedEmail[] {
    const now = new Date();
    const readyEmails: FailedEmail[] = [];

    for (const [key, failedEmail] of this.queue.entries()) {
      if (failedEmail.nextRetryAt <= now && failedEmail.attemptCount < this.maxRetries) {
        readyEmails.push(failedEmail);
      }
    }

    return readyEmails;
  }

  /**
   * Remove an email from the queue (after successful processing)
   */
  removeEmail(email: RawEmail): void {
    const key = this.getEmailKey(email);
    if (this.queue.delete(key)) {
      console.log(`Removed email from dead letter queue: ${key}`);
    }
  }

  /**
   * Get all failed emails (for monitoring/debugging)
   */
  getAllFailedEmails(): FailedEmail[] {
    return Array.from(this.queue.values());
  }

  /**
   * Get count of failed emails
   */
  getQueueSize(): number {
    return this.queue.size;
  }

  /**
   * Clear the entire queue
   */
  clear(): void {
    this.queue.clear();
    console.log('Dead letter queue cleared');
  }

  /**
   * Calculate exponential backoff delay
   * Formula: baseDelay * 2^(attempt - 1)
   * Example with 60s base: 60s, 120s, 240s, 480s, 960s
   */
  private calculateBackoff(attemptCount: number): number {
    return this.baseDelayMs * Math.pow(2, attemptCount - 1);
  }

  /**
   * Generate a unique key for an email
   */
  private getEmailKey(email: RawEmail): string {
    // Use combination of from, subject, and received time
    return `${email.from}|${email.subject}|${email.receivedAt.getTime()}`;
  }

  /**
   * Alert on repeated failures
   * In production, this would send notifications (email, Slack, PagerDuty, etc.)
   */
  private alertOnRepeatedFailure(failedEmail: FailedEmail): void {
    console.error('=== ALERT: Repeated Email Processing Failure ===');
    console.error(`Email: ${failedEmail.email.subject}`);
    console.error(`From: ${failedEmail.email.from}`);
    console.error(`Attempt Count: ${failedEmail.attemptCount}/${this.maxRetries}`);
    console.error(`First Failed: ${failedEmail.firstFailedAt.toISOString()}`);
    console.error(`Last Failed: ${failedEmail.lastFailedAt.toISOString()}`);
    console.error(`Error: ${failedEmail.error}`);
    console.error('===============================================');

    // TODO: In production, integrate with alerting service
    // - Send email notification
    // - Post to Slack channel
    // - Create PagerDuty incident
    // - Log to monitoring service (DataDog, New Relic, etc.)
  }
}
