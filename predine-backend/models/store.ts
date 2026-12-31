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
import { getMySqlConfig, isProduction } from '../config/config';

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

function derivePasswordHash(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

export async function createPasswordCredentials(password: string) {
  const passwordSalt = crypto.randomBytes(16).toString('hex');
  const passwordHash = (await derivePasswordHash(password, passwordSalt)).toString('hex');
  return { passwordSalt, passwordHash };
}

export async function verifyPassword(password: string, operator: StoredOperator): Promise<boolean> {
  const candidate = await derivePasswordHash(password, operator.passwordSalt);
  const stored = Buffer.from(operator.passwordHash, 'hex');
  return candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored);
}

export class Store {
  readonly data: StoreData;
  private readonly sessions = new Map<string, string>();

  private constructor(
    private readonly filePath: string | undefined,
    private readonly pool: Pool,
  ) {
    this.data = {
      operators: [],
      menuItems: [],
      orders: [],
      gateways: [],
    };
  }

  static async create(filePath: string | undefined): Promise<Store> {
    const config = getMySqlConfig();
    if (!isProduction()) {
      const admin = await mysql.createConnection({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
      });
      await admin.query(`CREATE DATABASE IF NOT EXISTS \`${config.database}\``);
      await admin.end();
    }

    const pool = mysql.createPool({
      ...config,
      waitForConnections: true,
      enableKeepAlive: true,
    });
    const store = new Store(filePath, pool);
    try {
      await store.initialize();
      return store;
    } catch (error) {
      await pool.end();
      throw error;
    }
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
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        expires_at TIMESTAMP NULL
      )
    `);
    const [sessionColumns] = await this.pool.query<RowDataPacket[]>(
      `SELECT COLUMN_NAME FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sessions' AND COLUMN_NAME = 'expires_at'`,
    );
    if (sessionColumns.length === 0) {
      await this.pool.query('ALTER TABLE sessions ADD COLUMN expires_at TIMESTAMP NULL');
    }
    await this.pool.query(
      'UPDATE sessions SET expires_at = DATE_ADD(created_at, INTERVAL 12 HOUR) WHERE expires_at IS NULL',
    );
    await this.pool.query('DELETE FROM sessions WHERE expires_at <= CURRENT_TIMESTAMP');

    const [rows] = await this.pool.query<RowDataPacket[]>(
      'SELECT operators, menu_items AS menuItems, orders, gateways FROM app_state WHERE id = 1',
    );
    if (rows.length > 0) {
      Object.assign(this.data, this.normalizeState(rows[0]));
    } else {
      Object.assign(this.data, await this.loadLegacyData());
      await this.save();
    }
    await this.rejectDemoCredentials();

    const [sessionRows] = await this.pool.query<RowDataPacket[]>(
      'SELECT token, email FROM sessions WHERE expires_at > CURRENT_TIMESTAMP',
    );
    for (const session of sessionRows) {
      this.sessions.set(String(session.token), String(session.email));
    }
  }

  private async rejectDemoCredentials(): Promise<void> {
    if (!isProduction()) return;
    const demoOperator = this.data.operators.find(
      (operator) => operator.email.toLowerCase() === 'dana.mercer@predine.ke',
    );
    if (demoOperator && await verifyPassword('PreDine@2026', demoOperator)) {
      throw new Error(
        'The production database contains the default demo password. Change it before deploying.',
      );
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
    if (this.filePath) {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    }
    if (this.filePath && fs.existsSync(this.filePath)) {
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
    if (isProduction()) {
      const name = String(process.env.INITIAL_ADMIN_NAME || '').trim();
      const email = String(process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
      const password = String(process.env.INITIAL_ADMIN_PASSWORD || '');
      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 16) {
        throw new Error(
          'A new production database requires INITIAL_ADMIN_NAME, INITIAL_ADMIN_EMAIL, and an INITIAL_ADMIN_PASSWORD of at least 16 characters.',
        );
      }
      return {
        operators: [{
          name,
          email,
          role: 'Diner Administrator',
          location: 'Main Cafeteria',
          ...(await createPasswordCredentials(password)),
        }],
        menuItems: [],
        orders: [],
        gateways: [],
      };
    }
    return {
      operators: [{
        name: 'Dana Mercer',
        email: 'dana.mercer@predine.ke',
        role: 'Diner Administrator',
        location: 'Main Cafeteria',
        ...(await createPasswordCredentials('PreDine@2026')),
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
      `INSERT INTO sessions (token, email, expires_at)
       VALUES (?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 12 HOUR))
       ON DUPLICATE KEY UPDATE email = VALUES(email), expires_at = VALUES(expires_at)`,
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

  async close(): Promise<void> {
    await this.pool.end();
  }

  async ping(): Promise<void> {
    await this.pool.query('SELECT 1');
  }
}
