import { networkInterfaces } from 'node:os';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const envPath = join(root, '.env.local');
const args = process.argv.slice(2);
const explicitHost = args.find((value) => !value.startsWith('--'));
const portFlag = args.find((value) => value.startsWith('--port='));
const port = portFlag ? portFlag.slice('--port='.length) : '8000';

function detectLanIp() {
  for (const addresses of Object.values(networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family !== 'IPv4' || address.internal) continue;
      const ip = address.address;
      if (ip.startsWith('127.') || ip.startsWith('169.254.')) continue;
      if (/^192\.168\./.test(ip) || /^10\./.test(ip) || /^172\.(1[6-9]|2\d|3[01])\./.test(ip)) {
        return ip;
      }
      return ip;
    }
  }
  return '127.0.0.1';
}

const host = explicitHost ?? detectLanIp();
const url = `http://${host}:${port}`;
let current = '';
try {
  current = await readFile(envPath, 'utf8');
} catch {
  current = '';
}

const lines = current
  .split(/\r?\n/)
  .filter((line) => line.trim() && !line.startsWith('NEXT_PUBLIC_API_URL='));
lines.push(`NEXT_PUBLIC_API_URL=${url}`);
await writeFile(envPath, `${lines.join('\n')}\n`, 'utf8');
console.log(`NEXT_PUBLIC_API_URL=${url}`);
console.log(`Da ghi vao ${envPath}`);
