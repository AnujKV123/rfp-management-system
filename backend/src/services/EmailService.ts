import nodemailer, { Transporter } from 'nodemailer';
import Imap from 'imap';
// @ts-ignore - mailparser types may not be available
import { simpleParser, ParsedMail, Attachment } from 'mailparser';
import { RFP, Vendor, RawEmail } from '../types';

export interface SendResult {
  vendorId: string;
  vendorEmail: string;
  success: boolean;
  error?: string;
  sentAt?: Date;
}

export class EmailService {
  private smtpTransport: Transporter;
  private imapConfig: Imap.Config;
  private imapConnection: Imap | null = null;
  private isListening: boolean = false;

  constructor() {
    // Initialize SMTP transport
    this.smtpTransport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    });

    // Initialize IMAP configuration
    this.imapConfig = {
      user: process.env.IMAP_USER || '',
      password: process.env.IMAP_PASSWORD || '',
      host: process.env.IMAP_HOST || '',
      port: parseInt(process.env.IMAP_PORT || '993'),
      tls: process.env.IMAP_TLS === 'true',
      tlsOptions: { rejectUnauthorized: false },
    };
  }

  /**
   * Check SMTP connection health
   */
  async checkSmtpHealth(): Promise<boolean> {
    try {
      await this.smtpTransport.verify();
      return true;
    } catch (error) {
      console.error('SMTP health check failed:', error);
      return false;
    }
  }

  /**
   * Check IMAP connection health
   */
  async checkImapHealth(): Promise<boolean> {
    return new Promise((resolve) => {
      const imap = new Imap(this.imapConfig);
      
      imap.once('ready', () => {
        imap.end();
        resolve(true);
      });

      imap.once('error', (err: Error) => {
        console.error('IMAP health check failed:', err);
        resolve(false);
      });

      try {
        imap.connect();
      } catch (error) {
        console.error('IMAP connection error:', error);
        resolve(false);
      }
    });
  }

  /**
   * Close SMTP connection
   */
  closeSmtp(): void {
    this.smtpTransport.close();
  }

  /**
   * Close IMAP connection
   */
  closeImap(): void {
    if (this.imapConnection) {
      this.imapConnection.end();
      this.imapConnection = null;
    }
    this.isListening = false;
  }

  /**
   * Format RFP data as email body
   */
  private formatRFPEmail(rfp: RFP): string {
    const { structuredData } = rfp;
    
    let emailBody = `Request for Proposal - RFP ID: ${rfp.id}\n\n`;
    emailBody += `Description:\n${rfp.description}\n\n`;
    emailBody += `=== RFP DETAILS ===\n\n`;
    
    // Items
    emailBody += `ITEMS REQUESTED:\n`;
    structuredData.items.forEach((item, index) => {
      emailBody += `${index + 1}. ${item.name}\n`;
      emailBody += `   Quantity: ${item.quantity}\n`;
      emailBody += `   Specifications: ${item.specifications}\n\n`;
    });
    
    // Budget
    emailBody += `BUDGET: ${structuredData.currency} ${structuredData.budget}\n\n`;
    
    // Delivery Timeline
    emailBody += `DELIVERY TIMELINE: ${structuredData.deliveryTimeline}\n\n`;
    
    // Payment Terms
    emailBody += `PAYMENT TERMS: ${structuredData.paymentTerms}\n\n`;
    
    // Warranty Requirements
    emailBody += `WARRANTY REQUIREMENTS: ${structuredData.warrantyRequirements}\n\n`;
    
    // Additional Terms
    if (structuredData.additionalTerms) {
      emailBody += `ADDITIONAL TERMS:\n${structuredData.additionalTerms}\n\n`;
    }
    
    emailBody += `\n---\n`;
    emailBody += `Please reply to this email with your proposal.\n`;
    emailBody += `Reference RFP ID: ${rfp.id} in your response.\n`;
    
    return emailBody;
  }

  /**
   * Send email with retry logic and exponential backoff
   */
  private async sendEmailWithRetry(
    to: string,
    subject: string,
    text: string,
    maxRetries: number = 5
  ): Promise<void> {
    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        await this.smtpTransport.sendMail({
          from: process.env.EMAIL_FROM,
          replyTo: process.env.EMAIL_REPLY_TO,
          to,
          subject,
          text,
        });
        return; // Success
      } catch (error) {
        lastError = error as Error;
        
        if (attempt < maxRetries - 1) {
          // Calculate exponential backoff: 1s, 2s, 4s, 8s, 16s
          const delayMs = Math.pow(2, attempt) * 1000;
          console.log(`Email send failed (attempt ${attempt + 1}/${maxRetries}), retrying in ${delayMs}ms...`);
          await new Promise(resolve => setTimeout(resolve, delayMs));
        }
      }
    }
    
    throw lastError || new Error('Failed to send email after retries');
  }

  /**
   * Send RFP to multiple vendors
   */
  async sendRFP(rfp: RFP, vendors: Vendor[]): Promise<SendResult[]> {
    const emailBody = this.formatRFPEmail(rfp);
    const subject = `Request for Proposal - ${rfp.id}`;
    const results: SendResult[] = [];
    
    for (const vendor of vendors) {
      const result: SendResult = {
        vendorId: vendor.id,
        vendorEmail: vendor.email,
        success: false,
      };
      
      try {
        await this.sendEmailWithRetry(vendor.email, subject, emailBody);
        result.success = true;
        result.sentAt = new Date();
      } catch (error) {
        result.success = false;
        result.error = error instanceof Error ? error.message : 'Unknown error';
        console.error(`Failed to send RFP to ${vendor.email}:`, error);
      }
      
      results.push(result);
    }
    
    return results;
  }

  /**
   * Parse email message to RawEmail format
   */
  private async parseEmailToRawEmail(message: Buffer): Promise<RawEmail> {
    const parsed: any = await simpleParser(message);
    
    const attachments = (parsed.attachments || []).map((att: any) => ({
      filename: att.filename || 'unnamed',
      contentType: att.contentType,
      content: att.content,
    }));
    
    return {
      id: '', // Will be set by repository
      from: parsed.from?.text || '',
      to: parsed.to?.text || '',
      subject: parsed.subject || '',
      body: parsed.text || '',
      htmlBody: parsed.html || undefined,
      attachments,
      receivedAt: parsed.date || new Date(),
      processed: false,
    };
  }

  /**
   * Fetch unread emails from IMAP
   */
  private async fetchUnreadEmails(): Promise<RawEmail[]> {
    return new Promise((resolve, reject) => {
      const emails: RawEmail[] = [];
      const imap = new Imap(this.imapConfig);

      imap.once('ready', () => {
        imap.openBox('INBOX', false, (err, box) => {
          if (err) {
            imap.end();
            return reject(err);
          }

          // Search for unread emails
          imap.search(['UNSEEN'], async (err, results) => {
            if (err) {
              imap.end();
              return reject(err);
            }

            if (!results || results.length === 0) {
              imap.end();
              return resolve([]);
            }

            const fetch = imap.fetch(results, { bodies: '', markSeen: false });
            const messagePromises: Promise<RawEmail>[] = [];

            fetch.on('message', (msg, seqno) => {
              const messagePromise = new Promise<RawEmail>((resolveMsg, rejectMsg) => {
                let buffer = Buffer.alloc(0);

                msg.on('body', (stream, info) => {
                  stream.on('data', (chunk) => {
                    buffer = Buffer.concat([buffer, chunk]);
                  });
                });

                msg.once('end', async () => {
                  try {
                    const rawEmail = await this.parseEmailToRawEmail(buffer);
                    resolveMsg(rawEmail);
                  } catch (error) {
                    rejectMsg(error);
                  }
                });
              });

              messagePromises.push(messagePromise);
            });

            fetch.once('error', (err) => {
              imap.end();
              reject(err);
            });

            fetch.once('end', async () => {
              try {
                const parsedEmails = await Promise.all(messagePromises);
                imap.end();
                resolve(parsedEmails);
              } catch (error) {
                imap.end();
                reject(error);
              }
            });
          });
        });
      });

      imap.once('error', (err: Error) => {
        reject(err);
      });

      imap.connect();
    });
  }

  /**
   * Mark email as processed in IMAP
   */
  private async markEmailAsProcessed(emailSubject: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const imap = new Imap(this.imapConfig);

      imap.once('ready', () => {
        imap.openBox('INBOX', false, (err, box) => {
          if (err) {
            imap.end();
            return reject(err);
          }

          // Search for email by subject
          imap.search([['SUBJECT', emailSubject]], (err, results) => {
            if (err) {
              imap.end();
              return reject(err);
            }

            if (!results || results.length === 0) {
              imap.end();
              return resolve();
            }

            // Mark as seen
            imap.addFlags(results, ['\\Seen'], (err) => {
              imap.end();
              if (err) {
                return reject(err);
              }
              resolve();
            });
          });
        });
      });

      imap.once('error', (err: Error) => {
        reject(err);
      });

      imap.connect();
    });
  }

  /**
   * Start email listener that polls for new emails
   */
  async startEmailListener(
    onEmailReceived: (email: RawEmail) => Promise<void>
  ): Promise<void> {
    if (this.isListening) {
      console.log('Email listener is already running');
      return;
    }

    this.isListening = true;
    const pollInterval = parseInt(process.env.EMAIL_POLL_INTERVAL_MS || '60000');

    console.log(`Starting email listener with ${pollInterval}ms poll interval`);

    const poll = async () => {
      if (!this.isListening) {
        return;
      }

      try {
        const emails = await this.fetchUnreadEmails();
        
        for (const email of emails) {
          try {
            await onEmailReceived(email);
            // Mark as processed after successful handling
            await this.markEmailAsProcessed(email.subject);
          } catch (error) {
            console.error('Error processing email:', error);
            // Continue with next email even if one fails
          }
        }
      } catch (error) {
        console.error('Error fetching emails:', error);
      }

      // Schedule next poll
      if (this.isListening) {
        setTimeout(poll, pollInterval);
      }
    };

    // Start polling
    poll();
  }

  /**
   * Stop email listener
   */
  stopEmailListener(): void {
    this.isListening = false;
    console.log('Email listener stopped');
  }

  /**
   * Extract RFP ID from email subject or body
   * Looks for patterns like "RFP ID: xxx" or "Reference RFP ID: xxx"
   */
  extractRFPId(email: RawEmail): string | null {
    // Pattern to match RFP IDs (alphanumeric with hyphens)
    const rfpIdPattern = /RFP\s+ID:\s*([a-zA-Z0-9-]+)/i;
    const refPattern = /Reference\s+RFP\s+ID:\s*([a-zA-Z0-9-]+)/i;

    // Try to extract from subject first
    const subjectMatch = email.subject.match(rfpIdPattern);
    if (subjectMatch) {
      return subjectMatch[1];
    }

    // Try to extract from body with "RFP ID:"
    const bodyMatch = email.body.match(rfpIdPattern);
    if (bodyMatch) {
      return bodyMatch[1];
    }

    // Try alternative pattern "Reference RFP ID:"
    const refMatch = email.body.match(refPattern);
    if (refMatch) {
      return refMatch[1];
    }

    return null;
  }

  /**
   * Match proposal email to RFP
   * Returns RFP ID if found, null otherwise
   */
  matchProposalToRFP(email: RawEmail): string | null {
    const rfpId = this.extractRFPId(email);
    
    if (!rfpId) {
      console.warn(`Could not extract RFP ID from email: ${email.subject}`);
      return null;
    }
    
    return rfpId;
  }
}
