import { BaseRepository } from './BaseRepository';
import { Proposal, Vendor } from '../types';

export class ProposalRepository extends BaseRepository {
  async create(data: Omit<Proposal, 'id'>): Promise<Proposal> {
    const id = this.generateId();
    const query = `
      INSERT INTO proposals (id, rfp_id, vendor_id, raw_email_id, extracted_data, completeness_score, ai_summary, received_at, processing_status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    
    const values = [
      id,
      data.rfpId,
      data.vendorId,
      data.rawEmailId || null,
      JSON.stringify(data.extractedData || {}),
      data.completenessScore || null,
      data.aiSummary || null,
      data.receivedAt || new Date(),
      data.processingStatus || 'pending'
    ];
    
    const result = await this.query(query, values);
    const proposal = this.mapRowToObject(result.rows[0]);
    
    // Parse JSON fields
    if (proposal.extractedData && typeof proposal.extractedData === 'string') {
      proposal.extractedData = JSON.parse(proposal.extractedData);
    }
    
    return proposal;
  }

  async findById(id: string): Promise<Proposal | null> {
    const query = 'SELECT * FROM proposals WHERE id = $1';
    const result = await this.query(query, [id]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    const proposal = this.mapRowToObject(result.rows[0]);
    
    // Parse JSON fields
    if (proposal.extractedData && typeof proposal.extractedData === 'string') {
      proposal.extractedData = JSON.parse(proposal.extractedData);
    }
    
    return proposal;
  }

  async findByRfpId(rfpId: string, options?: { skip?: number; take?: number }): Promise<Proposal[]> {
    const limit = options?.take || 50;
    const offset = options?.skip || 0;
    const query = `
      SELECT * FROM proposals 
      WHERE rfp_id = $1
      ORDER BY received_at DESC 
      LIMIT $2 OFFSET $3
    `;
    
    const result = await this.query(query, [rfpId, limit, offset]);
    return result.rows.map((row: any) => {
      const proposal = this.mapRowToObject(row);
      
      // Parse JSON fields
      if (proposal.extractedData && typeof proposal.extractedData === 'string') {
        proposal.extractedData = JSON.parse(proposal.extractedData);
      }
      
      return proposal;
    });
  }

  async countByRfpId(rfpId: string): Promise<number> {
    const query = 'SELECT COUNT(*) as count FROM proposals WHERE rfp_id = $1';
    const result = await this.query(query, [rfpId]);
    return parseInt(result.rows[0].count);
  }

  async findByRfpIdWithVendor(rfpId: string, options?: { skip?: number; take?: number }): Promise<(Proposal & { vendor: Vendor })[]> {
    const limit = options?.take || 50;
    const offset = options?.skip || 0;
    const query = `
      SELECT p.*, v.id as vendor_id, v.name as vendor_name, v.email as vendor_email, 
             v.contact_person as vendor_contact_person, v.phone as vendor_phone, 
             v.address as vendor_address, v.created_at as vendor_created_at, 
             v.updated_at as vendor_updated_at
      FROM proposals p
      INNER JOIN vendors v ON p.vendor_id = v.id
      WHERE p.rfp_id = $1
      ORDER BY p.received_at DESC
      LIMIT $2 OFFSET $3
    `;
    
    const result = await this.query(query, [rfpId, limit, offset]);
    return result.rows.map((row: any) => {
      const proposal = this.mapRowToObject(row);
      
      // Parse JSON fields
      if (proposal.extractedData && typeof proposal.extractedData === 'string') {
        proposal.extractedData = JSON.parse(proposal.extractedData);
      }
      
      // Extract vendor info
      const vendor: Vendor = {
        id: row.vendor_id,
        name: row.vendor_name,
        email: row.vendor_email,
        contactPerson: row.vendor_contact_person || undefined,
        phone: row.vendor_phone || undefined,
        address: row.vendor_address || undefined,
        createdAt: row.vendor_created_at,
        updatedAt: row.vendor_updated_at
      };
      
      return {
        ...proposal,
        vendor
      };
    });
  }

  async update(id: string, data: Partial<Omit<Proposal, 'id' | 'rfpId' | 'vendorId' | 'rawEmailId' | 'receivedAt'>>): Promise<Proposal | null> {
    const fields = [];
    const values = [];
    let paramIndex = 1;

    if (data.extractedData !== undefined) {
      fields.push(`extracted_data = $${paramIndex++}`);
      values.push(JSON.stringify(data.extractedData));
    }
    if (data.completenessScore !== undefined) {
      fields.push(`completeness_score = $${paramIndex++}`);
      values.push(data.completenessScore);
    }
    if (data.aiSummary !== undefined) {
      fields.push(`ai_summary = $${paramIndex++}`);
      values.push(data.aiSummary);
    }
    if (data.processingStatus !== undefined) {
      fields.push(`processing_status = $${paramIndex++}`);
      values.push(data.processingStatus);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    values.push(id);

    const query = `
      UPDATE proposals 
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await this.query(query, values);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    const proposal = this.mapRowToObject(result.rows[0]);
    
    // Parse JSON fields
    if (proposal.extractedData && typeof proposal.extractedData === 'string') {
      proposal.extractedData = JSON.parse(proposal.extractedData);
    }
    
    return proposal;
  }

  async updateRawEmailReference(proposalId: string, rawEmailId: string): Promise<Proposal | null> {
    const query = `
      UPDATE proposals 
      SET raw_email_id = $1
      WHERE id = $2
      RETURNING *
    `;

    const result = await this.query(query, [rawEmailId, proposalId]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    const proposal = this.mapRowToObject(result.rows[0]);
    
    // Parse JSON fields
    if (proposal.extractedData && typeof proposal.extractedData === 'string') {
      proposal.extractedData = JSON.parse(proposal.extractedData);
    }
    
    return proposal;
  }

  async delete(id: string): Promise<boolean> {
    const query = 'DELETE FROM proposals WHERE id = $1';
    const result = await this.query(query, [id]);
    return (result.rowCount || 0) > 0;
  }
}
