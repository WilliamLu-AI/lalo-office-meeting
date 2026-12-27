// Explicit opt-in. Browser meetings never install or download a runtime.
import { cache, executable } from './runtime.mjs';
import { cpSync, mkdirSync, mkdtempSync, renameSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';

const [major, minor] = process.versions.node.split('.').map(Number);
if (executable()) {
  console.log('Lalo desktop is ready.');
} else if (major < 22 || (major === 22 && minor < 12)) {
  console.error('Desktop setup requires Node.js 22.12+ with npm.');
  process.exitCode = 1;
} else if (existsSync(cache)) {
  console.error('Incomplete desktop runtime. Move this directory aside before retrying:', cache);
  process.exitCode = 1;
} else {
  mkdirSync(dirname(cache),{ recursive:true });
  const cwd = mkdtempSync(cache + '-setup-');
  for (const file of ['package.json','package-lock.json']) cpSync(new URL(file,import.meta.url), join(cwd,file));
  const run = (exe,args) => {
    const result = spawnSync(exe,args,{cwd, stdio:'inherit', windowsHide:true});
    if (result.status !== 0) throw result.error || new Error('Installation failed in ' + cwd);
  };
  const flags = ['ci','--ignore-scripts','--no-audit','--no-fund'];
  if (process.platform === 'win32') run('cmd.exe',['/d','/c','npm',...flags]);
  else run('npm', flags);
  run(process.execPath, [join(cwd,'node_modules','electron','install.js')]);
  if (!executable(cwd)) throw new Error('Electron was not installed in ' + cwd);
  renameSync(cwd,cache);
  console.log('Lalo desktop is ready.');
}
