// Install only the portable skill files. No package manager or project writes.
import { existsSync, mkdirSync, copyFileSync, readFileSync, lstatSync, constants } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: { target: { type:'string',default:'all' } } });
const roots = {
  shared: join(homedir(),'.agents','skills'),
  claude: join(process.env.CLAUDE_CONFIG_DIR || join(homedir(),'.claude'),'skills')
};
const source = fileURLToPath(new URL('../',import.meta.url));
const files = [
  'LICENSE','NOTICE','agents/openai.yaml','assets/example.json','assets/lan-meeting.png',
  'assets/lan-presenter.png','assets/floating.css','assets/views.js',
  'assets/lan-snack.png','assets/snack.js',
  'assets/live.js','assets/live.css','assets/live.template','assets/capture.js','scripts/desktop/realtime.cjs',
  'scripts/desktop/package.json','scripts/desktop/package-lock.json','scripts/desktop/setup.mjs',
  'scripts/desktop/runtime.mjs','scripts/desktop/main.cjs','scripts/desktop/preload.cjs',
  'assets/player.js','assets/room.css','assets/room.template','references/context.md',
  'references/room.md','scripts/context.mjs','scripts/meeting.mjs','scripts/voice.ps1','SKILL.md'
];
function install(root) {
  const dest = resolve(root,'lalo-office-meeting');
  if (resolve(source) === dest) return;
  const pending = [];
  for (const file of files) {
    const from = join(source,file), to = join(dest,file);
    for (const entry of [dest,dirname(to),to]) {
      if (existsSync(entry) && lstatSync(entry).isSymbolicLink()) throw new Error('Existing link: ' + entry);
    }
    if (!existsSync(to)) pending.push([from,to]);
    else if (!readFileSync(from).equals(readFileSync(to))) {
      throw new Error('Existing files differ. Back up or move this skill before reinstalling: ' + dest);
    }
  }
  for (const [from,to] of pending) {
    mkdirSync(dirname(to),{recursive:true});
    copyFileSync(from,to,constants.COPYFILE_EXCL);
  }
  console.log((pending.length ? 'Installed: ' : 'Already installed: ') + dest);
}
try {
  if (values.target === 'all') Object.values(roots).forEach(install);
  else if (Object.hasOwn(roots,values.target)) install(roots[values.target]);
  else throw new Error('Use --target shared, --target claude or --target all');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
