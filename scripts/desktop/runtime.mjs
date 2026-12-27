import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const version = JSON.parse(readFileSync(new URL('package.json', import.meta.url))).dependencies.electron;
export const cache = join(homedir(), '.cache', 'lalo-office-meeting', version + '-' + process.platform + '-' + process.arch);
export function executable(root = cache) {
  const pkg = join(root, 'node_modules', 'electron');
  try {
    const rel = readFileSync(join(pkg, 'path.txt'), 'utf8').trim();
    const exe = join(pkg, 'dist', rel);
    if (readFileSync(join(pkg, 'dist', 'version'), 'utf8').trim() === version && existsSync(exe)) return exe;
  } catch { /* The optional runtime has not been set up. */ }
}

export function launchDesktop(path) {
  const exe = executable();
  if (!exe) return false;
  const main = fileURLToPath(new URL('main.cjs',import.meta.url));
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  return new Promise((resolve) => {
    const child = spawn(exe, [main, path], { detached:true, stdio:'ignore', windowsHide:true, env });
    child.once('error', () => resolve(false));
    child.once('spawn', () => { child.unref(); resolve(true); });
  });
}
