import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise';
import {
  INITIAL_GATEWAYS,
  INITIAL_MENU_ITEMS,
  INITIAL_ORDERS,
} from '../../predine-frontend/src/data/seed';
import type {
  AuthenticatedOperator,
  MenuItem,
  PaymentGateway,
  StudentOrder,
} from '../../predine-frontend/src/types';
import { getMySqlConfig } from '../config/config';

export interface StoredOperator extends AuthenticatedOperator {
  passwordSalt: string;
  passwordHash: string;
}

export interface StoreData {
  operators: StoredOperator[];
  menuItems: MenuItem[];
  orders: StudentOrder[];
  gateways: PaymentGateway[];
}

export function createPasswordCredentials(password: string) {
  const passwordSalt = crypto.randomBytes(16).toString('hex');
  const passwordHash = crypto.scryptSync(password, passwordSalt, 64).toString('hex');
  return { passwordSalt, passwordHash };
}

export function verifyPassword(password: string, operator: StoredOperator): boolean {
  const candidate = crypto.scryptSync(password, operator.passwordSalt, 64);
  const stored = Buffer.from(operator.passwordHash, 'hex');
  return candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored);
}

export class Store {
  readonly data: StoreData;
  private readonly sessions = new Map<string, string>();

  private constructor(
    private readonly filePath: string,
    private readonly pool: Pool,
  ) {
    this.data = {
      operators: [],
      menuItems: [],
      orders: [],
      gateways: [],
    };
  }

  static async create(filePath: string): Promise<Store> {
    const config = getMySqlConfig();
    const admin = await mysql.createConnection({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
    });
    const databaseName = config.database.replace(/[^a-zA-Z0-9_$]/g, '_');
    await admin.query(`CREATE DATABASE IF NOT EXISTS \`${databaseName}\``);
    await admin.end();

    const pool = mysql.createPool({ ...config, database: databaseName, waitForConnections: true });
    const store = new Store(filePath, pool);
    await store.initialize();
    return store;
  }

  private async initialize(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS app_state (
        id TINYINT UNSIGNED PRIMARY KEY,
        operators JSON NOT NULL,
        menu_items JSON NOT NULL,
        orders JSON NOT NULL,
        gateways JSON NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        token CHAR(64) PRIMARY KEY,
        email VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const [rows] = await this.pool.query<RowDataPacket[]>(
      'SELECT operators, menu_items AS menuItems, orders, gateways FROM app_state WHERE id = 1',
    );
    if (rows.length > 0) {
      Object.assign(this.data, this.normalizeState(rows[0]));
    } else {
      Object.assign(this.data, await this.loadLegacyData());
      await this.save();
    }

    const [sessionRows] = await this.pool.query<RowDataPacket[]>(
      'SELECT token, email FROM sessions',
    );
    for (const session of sessionRows) {
      this.sessions.set(String(session.token), String(session.email));
    }
  }

  private normalizeState(row: RowDataPacket): StoreData {
    return {
      operators: this.parseJson(row.operators, []),
      menuItems: this.parseJson(row.menuItems, []),
      orders: this.parseJson(row.orders, []),
      gateways: this.parseJson(row.gateways, []),
    };
  }

  private parseJson<T>(value: unknown, fallback: T): T {
    if (typeof value === 'string') return JSON.parse(value) as T;
    return (value as T) ?? fallback;
  }

  private async loadLegacyData(): Promise<StoreData> {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (fs.existsSync(this.filePath)) {
      const saved = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as StoreData;
      if (
        !Array.isArray(saved.operators)
        || !Array.isArray(saved.menuItems)
        || !Array.isArray(saved.orders)
        || !Array.isArray(saved.gateways)
      ) {
        throw new Error(`Invalid PreDine data file: ${this.filePath}`);
      }
      return saved;
    }
    return {
      operators: [{
        name: 'Dana Mercer',
        email: 'dana.mercer@predine.ke',
        role: 'Diner Administrator',
        location: 'Main Cafeteria',
        ...createPasswordCredentials('PreDine@2026'),
      }],
      menuItems: INITIAL_MENU_ITEMS,
      orders: INITIAL_ORDERS,
      gateways: INITIAL_GATEWAYS,
    };
  }

  async save(): Promise<void> {
    await this.pool.query(`
      INSERT INTO app_state (id, operators, menu_items, orders, gateways)
      VALUES (1, CAST(? AS JSON), CAST(? AS JSON), CAST(? AS JSON), CAST(? AS JSON))
      ON DUPLICATE KEY UPDATE
        operators = VALUES(operators),
        menu_items = VALUES(menu_items),
        orders = VALUES(orders),
        gateways = VALUES(gateways)
    `, [
      JSON.stringify(this.data.operators),
      JSON.stringify(this.data.menuItems),
      JSON.stringify(this.data.orders),
      JSON.stringify(this.data.gateways),
    ]);
  }

  async createSession(email: string): Promise<string> {
    const token = crypto.randomBytes(32).toString('hex');
    await this.pool.query(
      'INSERT INTO sessions (token, email) VALUES (?, ?) ON DUPLICATE KEY UPDATE email = VALUES(email)',
      [token, email],
    );
    this.sessions.set(token, email);
    return token;
  }

  async deleteSession(token: string): Promise<void> {
    await this.pool.query('DELETE FROM sessions WHERE token = ?', [token]);
    this.sessions.delete(token);
  }

  getOperatorForSession(token: string | undefined): StoredOperator | undefined {
    const email = token ? this.sessions.get(token) : undefined;
    return email
      ? this.data.operators.find((operator) => operator.email.toLowerCase() === email.toLowerCase())
      : undefined;
  }

  async updateSessionEmail(oldEmail: string, newEmail: string): Promise<void> {
    await this.pool.query('UPDATE sessions SET email = ? WHERE LOWER(email) = LOWER(?)', [newEmail, oldEmail]);
    for (const [token, email] of this.sessions) {
      if (email.toLowerCase() === oldEmail.toLowerCase()) {
        this.sessions.set(token, newEmail);
      }
    }
  }
}
