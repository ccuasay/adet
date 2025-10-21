import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import * as mysql from 'mysql2/promise';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class UsersService {
  private pool: mysql.Pool;

  constructor(private db: DatabaseService) {
    this.pool = this.db.getPool() as unknown as mysql.Pool;
  }

  async createUser(username: string, password: string, role = 'user') {
    const hashed = await bcrypt.hash(password, 10);
    const [result] = await this.pool.execute<mysql.ResultSetHeader>(
  `INSERT INTO users (username, password, role) VALUES (?, ?, ?)`,
  [username, hashed, role],
);

    return { id: result.insertId, username, role };
  }

  async findByUsername(username: string) {
    const [rows] = await this.pool.execute<mysql.RowDataPacket[]>(
      `SELECT id, username, password, role, refresh_token FROM users WHERE username = ?`,
      [username],
    );
    return rows[0];
  }

  async findById(id: number) {
    const [rows] = await this.pool.execute<mysql.RowDataPacket[]>(
      `SELECT id, username, role, created_at FROM users WHERE id = ?`,
      [id],
    );

    return rows[0];
  }

  async getAll() {
    const [rows] = await this.pool.execute<mysql.RowDataPacket[]>(
      `SELECT id, username, role, created_at FROM users`,
    );

    return rows;
  }

  async updateUser(Id: number, partial: { username?: string; password?: string; role?: string }) {
    const fields: string[] = [];
    const values: any[] = [];

    if (partial.username) {
      fields.push(`username = ?`);
      values.push(partial.username);
    }

    if (partial.password) {
      const hashedPassword = await bcrypt.hash(partial.password, 10);
      fields.push(`password = ?`);
      values.push(hashedPassword);
    }

    if (partial.role) {
      fields.push(`role = ?`);
      values.push(partial.role);
    }

    if (fields.length === 0) return await this.findById(Id);
    values.push(Id);
      const sql = `UPDATE users SET ${fields.join(',')} WHERE id  = ?`;
      await this.pool.execute(sql, values);
      return this.findById(Id);

  }

  async deleteUser(Id: number) {
    const [res] = await this.pool.execute<mysql.OkPacket>(`DELETE FROM users WHERE id = ?`, [Id]);
    return res.affectedRows > 0;
  }

  async setRefreshToken(Id: number, refreshToken: string | null) {
    await this.pool.execute('UPDATE users SET refresh_token = ? WHERE id = ?', [refreshToken, Id]);
  }

  async findByRefreshToken(refreshToken: string) {
    const [rows] = await this.pool.execute<mysql.RowDataPacket[]>(
      'SELECT id, username, role FROM users WHERE refresh_token = ?',
      [refreshToken],
    );
    return rows[0];
  }
}