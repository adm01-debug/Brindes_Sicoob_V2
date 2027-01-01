/**
 * E434 - sobe o Vite com o ambiente do backend local injetado no processo
 * (no Windows o `VAR=valor cmd` do shell nao funciona, entao o spawn e feito
 * aqui com env explicito). Chama o binario JS direto: o launcher `.bin/vite`
 * deste checkout Windows ficou com 0 bytes.
 */
import { spawn } from 'node:child_process';

const port = process.env.E434_PORT || '8089';
const child = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', port, '--strictPort'],
  {
    cwd: process.cwd(),
    env: {
      ...process.env,
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
      VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      VITE_SUPABASE_PROJECT_ID: process.env.VITE_SUPABASE_PROJECT_ID || '127',
    },
    stdio: 'inherit',
  },
);
child.on('exit', (code) => process.exit(code ?? 0));
process.on('SIGTERM', () => child.kill());
process.on('SIGINT', () => child.kill());