import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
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

  constructor(private readonly filePath: string) {
    this.data = this.load();
  }

  private load(): StoreData {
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

    const data: StoreData = {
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
    this.write(data);
    return data;
  }

  save(): void {
    this.write(this.data);
  }

  private write(data: StoreData): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(temporaryPath, JSON.stringify(data, null, 2));
    fs.renameSync(temporaryPath, this.filePath);
  }

  createSession(email: string): string {
    const token = crypto.randomBytes(32).toString('hex');
    this.sessions.set(token, email);
    return token;
  }

  deleteSession(token: string): void {
    this.sessions.delete(token);
  }

  getOperatorForSession(token: string | undefined): StoredOperator | undefined {
    const email = token ? this.sessions.get(token) : undefined;
    return email
      ? this.data.operators.find((operator) => operator.email.toLowerCase() === email.toLowerCase())
      : undefined;
  }

  updateSessionEmail(oldEmail: string, newEmail: string): void {
    for (const [token, email] of this.sessions) {
      if (email.toLowerCase() === oldEmail.toLowerCase()) {
        this.sessions.set(token, newEmail);
      }
    }
  }
}
