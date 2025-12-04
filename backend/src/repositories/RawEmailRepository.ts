import { BaseRepository } from './BaseRepository';
import { RawEmail } from '../types';

export class RawEmailRepository extends BaseRepository {
  async create(data: Omit<RawEmail, 'id'>): Promise<RawEmail> {
    const id = this.generateId();
    const query = `
      INSERT INTO raw_emails (id, from_address, to_address, subject, body, html_body, attachments, received_at, processed)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    
    const values = [
      id,
      data.from,
      data.to,
      data.subject || null,
      data.body || null,
      data.htmlBody || null,
      JSON.stringify(data.attachments || []),
      data.receivedAt || new Date(),
      data.processed || false
    ];
    
    const result = await this.query(query, values);
    const rawEmail = this.mapRowToObject(result.rows[0]);
    
    // Parse JSON fields and map field names
    if (rawEmail.attachments && typeof rawEmail.attachments === 'string') {
      rawEmail.attachments = JSON.parse(rawEmail.attachments);
    }
    
    // Map database fields to interface fields
    rawEmail.from = rawEmail.fromAddress;
    rawEmail.to = rawEmail.toAddress;
    delete rawEmail.fromAddress;
    delete rawEmail.toAddress;
    
    return rawEmail;
  }

  async findById(id: string): Promise<RawEmail | null> {
    const query = 'SELECT * FROM raw_emails WHERE id = $1';
    const result = await this.query(query, [id]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    const rawEmail = this.mapRowToObject(result.rows[0]);
    
    // Parse JSON fields and map field names
    if (rawEmail.attachments && typeof rawEmail.attachments === 'string') {
      rawEmail.attachments = JSON.parse(rawEmail.attachments);
    }
    
    // Map database fields to interface fields
    rawEmail.from = rawEmail.fromAddress;
    rawEmail.to = rawEmail.toAddress;
    delete rawEmail.fromAddress;
    delete rawEmail.toAddress;
    
    return rawEmail;
  }

  async findUnprocessed(): Promise<RawEmail[]> {
    const query = `
      SELECT * FROM raw_emails 
      WHERE processed = FALSE
      ORDER BY received_at ASC
    `;
    
    const result = await this.query(query);
    return result.rows.map((row: any) => {
      const rawEmail = this.mapRowToObject(row);
      
      // Parse JSON fields and map field names
      if (rawEmail.attachments && typeof rawEmail.attachments === 'string') {
        rawEmail.attachments = JSON.parse(rawEmail.attachments);
      }
      
      // Map database fields to interface fields
      rawEmail.from = rawEmail.fromAddress;
      rawEmail.to = rawEmail.toAddress;
      delete rawEmail.fromAddress;
      delete rawEmail.toAddress;
      
      return rawEmail;
    });
  }

  async markAsProcessed(id: string): Promise<void> {
    const query = 'UPDATE raw_emails SET processed = TRUE WHERE id = $1';
    await this.query(query, [id]);
  }

  async findByDateRange(startDate: Date, endDate: Date): Promise<RawEmail[]> {
    const query = `
      SELECT * FROM raw_emails 
      WHERE received_at >= $1 AND received_at <= $2
      ORDER BY received_at DESC
    `;
    
    const result = await this.query(query, [startDate, endDate]);
    return result.rows.map((row: any) => {
      const rawEmail = this.mapRowToObject(row);
      
      // Parse JSON fields and map field names
      if (rawEmail.attachments && typeof rawEmail.attachments === 'string') {
        rawEmail.attachments = JSON.parse(rawEmail.attachments);
      }
      
      // Map database fields to interface fields
      rawEmail.from = rawEmail.fromAddress;
      rawEmail.to = rawEmail.toAddress;
      delete rawEmail.fromAddress;
      delete rawEmail.toAddress;
      
      return rawEmail;
    });
  }

  async delete(id: string): Promise<boolean> {
    const query = 'DELETE FROM raw_emails WHERE id = $1';
    const result = await this.query(query, [id]);
    return (result.rowCount || 0) > 0;
  }

  async count(): Promise<number> {
    const query = 'SELECT COUNT(*) as count FROM raw_emails';
    const result = await this.query(query);
    return parseInt(result.rows[0].count);
  }

  async deleteOldProcessedEmails(daysOld: number = 30): Promise<number> {
    const query = `
      DELETE FROM raw_emails 
      WHERE processed = TRUE 
      AND received_at < NOW() - INTERVAL '${daysOld} days'
    `;
    
    const result = await this.query(query);
    return result.rowCount || 0;
  }
}
