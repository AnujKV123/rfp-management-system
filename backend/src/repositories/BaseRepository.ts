import { Pool, PoolClient } from 'pg';
import { pool, transaction } from '../config/database';

export abstract class BaseRepository {
  protected pool: Pool;

  constructor() {
    this.pool = pool;
  }

  protected async query(text: string, params?: any[]) {
    return await this.pool.query(text, params);
  }

  async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    return await transaction(callback);
  }

  protected generateId(): string {
    // Generate UUID v4
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  protected mapRowToObject(row: any): any {
    if (!row) return null;
    
    // Convert snake_case to camelCase
    const mapped: any = {};
    for (const [key, value] of Object.entries(row)) {
      const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
      mapped[camelKey] = value;
    }
    return mapped;
  }

  protected mapObjectToRow(obj: any): any {
    if (!obj) return null;
    
    // Convert camelCase to snake_case
    const mapped: any = {};
    for (const [key, value] of Object.entries(obj)) {
      const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
      mapped[snakeKey] = value;
    }
    return mapped;
  }
}
