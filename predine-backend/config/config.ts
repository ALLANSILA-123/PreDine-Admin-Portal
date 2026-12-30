import path from 'node:path';

export const port = Number(process.env.PORT || 3001);

export function getStorePath(): string {
  const configuredPath = process.env.PREDINE_DATA_FILE;
  return configuredPath
    ? path.resolve(configuredPath)
    : path.resolve(process.cwd(), 'data', 'store.json');
}
