import { BaseRepository } from './BaseRepository';
import { RFP, Vendor } from '../types';
import { PoolClient } from 'pg';

export class RFPRepository extends BaseRepository {
  async create(data: Omit<RFP, 'id' | 'createdAt'>): Promise<RFP> {
    const id = this.generateId();
    const query = `
      INSERT INTO rfps (id, description, structured_data, status, sent_at)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    
    const values = [
      id,
      data.description,
      JSON.stringify(data.structuredData || {}),
      data.status || 'draft',
      data.sentAt || null
    ];
    
    const result = await this.query(query, values);
    const rfp = this.mapRowToObject(result.rows[0]);
    
    // Parse JSON fields
    if (rfp.structuredData && typeof rfp.structuredData === 'string') {
      rfp.structuredData = JSON.parse(rfp.structuredData);
    }
    
    return rfp;
  }

  async findById(id: string): Promise<RFP | null> {
    const query = 'SELECT * FROM rfps WHERE id = $1';
    const result = await this.query(query, [id]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    const rfp = this.mapRowToObject(result.rows[0]);
    
    // Parse JSON fields
    if (rfp.structuredData && typeof rfp.structuredData === 'string') {
      rfp.structuredData = JSON.parse(rfp.structuredData);
    }
    
    return rfp;
  }

  async findAll(options?: { skip?: number; take?: number }): Promise<RFP[]> {
    const limit = options?.take || 50;
    const offset = options?.skip || 0;
    const query = `
      SELECT * FROM rfps 
      ORDER BY created_at DESC 
      LIMIT $1 OFFSET $2
    `;
    
    const result = await this.query(query, [limit, offset]);
    return result.rows.map((row: any) => {
      const rfp = this.mapRowToObject(row);
      
      // Parse JSON fields
      if (rfp.structuredData && typeof rfp.structuredData === 'string') {
        rfp.structuredData = JSON.parse(rfp.structuredData);
      }
      
      return rfp;
    });
  }

  async addVendors(rfpId: string, vendorIds: string[], sentAt?: Date): Promise<void> {
    await this.transaction(async (client: PoolClient) => {
      // First, remove existing vendors for this RFP
      await client.query('DELETE FROM rfp_vendors WHERE rfp_id = $1', [rfpId]);
      
      // Then add new vendors
      for (const vendorId of vendorIds) {
        const id = this.generateId();
        // await client.query(
        //   'INSERT INTO rfp_vendors (rfp_id, vendor_id, sent_at) VALUES ($1, $2, $3)',
        //   [rfpId, vendorId, sentAt || null]
        // );
        await client.query(
          'INSERT INTO rfp_vendors (rfp_id, vendor_id, sent_at) VALUES ($1, $2, $3)',
          [rfpId, vendorId, sentAt]
        );
      }
    });
  }

  async getVendors(rfpId: string): Promise<Vendor[]> {
    const query = `
      SELECT v.* FROM vendors v
      INNER JOIN rfp_vendors rv ON v.id = rv.vendor_id
      WHERE rv.rfp_id = $1
      ORDER BY v.name
    `;
    
    const result = await this.query(query, [rfpId]);
    return result.rows.map((row: any) => this.mapRowToObject(row));
  }

  async recordSendMetadata(rfpId: string, sentAt: Date): Promise<void> {
    await this.query(
      'UPDATE rfps SET status = $1, sent_at = $2 WHERE id = $3',
      ['sent', sentAt, rfpId]
    );
  }

  async findByIdWithVendors(id: string): Promise<(RFP & { vendors: Vendor[] }) | null> {
    const rfp = await this.findById(id);
    if (!rfp) {
      return null;
    }
    
    const vendors = await this.getVendors(id);
    
    return {
      ...rfp,
      vendors
    };
  }

  async update(id: string, data: Partial<Omit<RFP, 'id' | 'createdAt'>>): Promise<RFP | null> {
    const fields = [];
    const values = [];
    let paramIndex = 1;

    if (data.description !== undefined) {
      fields.push(`description = $${paramIndex++}`);
      values.push(data.description);
    }
    if (data.structuredData !== undefined) {
      fields.push(`structured_data = $${paramIndex++}`);
      values.push(JSON.stringify(data.structuredData));
    }
    if (data.status !== undefined) {
      fields.push(`status = $${paramIndex++}`);
      values.push(data.status);
    }
    if (data.sentAt !== undefined) {
      fields.push(`sent_at = $${paramIndex++}`);
      values.push(data.sentAt);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    values.push(id);

    const query = `
      UPDATE rfps 
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await this.query(query, values);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    const rfp = this.mapRowToObject(result.rows[0]);
    
    // Parse JSON fields
    if (rfp.structuredData && typeof rfp.structuredData === 'string') {
      rfp.structuredData = JSON.parse(rfp.structuredData);
    }
    
    return rfp;
  }

  async delete(id: string): Promise<boolean> {
    const query = 'DELETE FROM rfps WHERE id = $1';
    const result = await this.query(query, [id]);
    return (result.rowCount || 0) > 0;
  }

  async count(): Promise<number> {
    const query = 'SELECT COUNT(*) as count FROM rfps';
    const result = await this.query(query);
    return parseInt(result.rows[0].count);
  }
}
