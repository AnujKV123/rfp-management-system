import { BaseRepository } from './BaseRepository';
import { Vendor } from '../types';

export class VendorRepository extends BaseRepository {
  async create(data: Omit<Vendor, 'id' | 'createdAt' | 'updatedAt'>): Promise<Vendor> {
    const id = this.generateId();
    const query = `
      INSERT INTO vendors (id, name, email, contact_person, phone, address, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;

    const currentTimestamp = new Date();
    
    const values = [
      id,
      data.name,
      data.email,
      data.contactPerson || null,
      data.phone || null,
      data.address || null,
      currentTimestamp,
      currentTimestamp
    ];
    
    const result = await this.query(query, values);
    return this.mapRowToObject(result.rows[0]);
  }

  async findById(id: string): Promise<Vendor | null> {
    const query = 'SELECT * FROM vendors WHERE id = $1';
    const result = await this.query(query, [id]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToObject(result.rows[0]);
  }

  async findByEmail(email: string): Promise<Vendor | null> {
    const query = 'SELECT * FROM vendors WHERE email = $1';
    const result = await this.query(query, [email]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToObject(result.rows[0]);
  }

  async findAll(options?: { skip?: number; take?: number }): Promise<Vendor[]> {
    const limit = options?.take || 50;
    const offset = options?.skip || 0;
    const query = `
      SELECT * FROM vendors 
      ORDER BY created_at DESC 
      LIMIT $1 OFFSET $2
    `;
    
    const result = await this.query(query, [limit, offset]);
    return result.rows.map((row: any) => this.mapRowToObject(row));
  }

  async update(id: string, data: Partial<Omit<Vendor, 'id' | 'createdAt' | 'updatedAt'>>): Promise<Vendor | null> {
    const fields = [];
    const values = [];
    let paramIndex = 1;

    if (data.name !== undefined) {
      fields.push(`name = $${paramIndex++}`);
      values.push(data.name);
    }
    if (data.email !== undefined) {
      fields.push(`email = $${paramIndex++}`);
      values.push(data.email);
    }
    if (data.contactPerson !== undefined) {
      fields.push(`contact_person = $${paramIndex++}`);
      values.push(data.contactPerson);
    }
    if (data.phone !== undefined) {
      fields.push(`phone = $${paramIndex++}`);
      values.push(data.phone);
    }
    if (data.address !== undefined) {
      fields.push(`address = $${paramIndex++}`);
      values.push(data.address);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const query = `
      UPDATE vendors 
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await this.query(query, values);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return this.mapRowToObject(result.rows[0]);
  }

  async delete(id: string): Promise<boolean> {
    const query = 'DELETE FROM vendors WHERE id = $1';
    const result = await this.query(query, [id]);
    return (result.rowCount || 0) > 0;
  }

  async count(): Promise<number> {
    const query = 'SELECT COUNT(*) as count FROM vendors';
    const result = await this.query(query);
    return parseInt(result.rows[0].count);
  }
}
