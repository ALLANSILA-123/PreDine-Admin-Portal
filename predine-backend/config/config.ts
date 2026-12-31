import path from 'node:path';

export const port = Number(process.env.PORT || 3001);

export function getStorePath(): string {
  const configuredPath = process.env.PREDINE_LEGACY_DATA_FILE || process.env.PREDINE_DATA_FILE;
  return configuredPath
    ? path.resolve(configuredPath)
    : path.resolve(process.cwd(), 'data', 'store.json');
}

export function getMySqlConfig() {
  return {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'predine',
  };
}
