// Optional, read-only recovery for user-requested prior conversations.
// No index, cache or conversation is ever written.
import { readdirSync, statSync, openSync, closeSync, readSync, realpathSync, createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { resolve, join } from 'node:path';
import { homedir } from 'node:os';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';

const home = homedir();
const roots = new Map([
  ['codex', [join(process.env.CODEX_HOME || join(home,'.codex'),'sessions'), 3]],
  ['claude', [join(process.env.CLAUDE_CONFIG_DIR || join(home,'.claude'),'projects'), 1]],
  ['pi', [join(process.env.PI_CODING_AGENT_DIR || join(home,'.pi','agent'),'sessions'), 1]]
]);
const normalize = path => {
  const value = resolve(path).replace(/^\\\\\?\\/,'');
  return process.platform === 'win32' ? value.toLowerCase() : value;
};
function* files(root, depth) {
  let entries;
  try { entries = readdirSync(root,{withFileTypes:true}); } catch { return; }
  for (const item of entries) {
    const path = join(root,item.name);
    if (depth && item.isDirectory()) yield* files(path,depth-1);
    if (!item.isFile() || !item.name.endsWith('.jsonl')) continue;
    try { yield {path,mtime:statSync(path).mtimeMs}; } catch { /* session rotated */ }
  }
}
function json(text) {
  try { return JSON.parse(text.replace(/^\uFEFF/,'')); } catch { return null; }
}
function matches({path}, project, host) {
  // Only inspect a short header until the project matches. Never follow symlinks.
  const buf = Buffer.alloc(32768);
  let fd;
  try {
    fd = openSync(path,'r');
    const prefix = buf.toString('utf8',0,readSync(fd,buf));
    for (const line of prefix.split('\n')) {
      const row = json(line);
      if (!row) continue;
      const cwd = host === 'codex' ? (row.type === 'session_meta' && row.payload?.cwd)
        : host === 'pi' ? (row.type === 'session' && row.cwd) : row.cwd;
      if (typeof cwd === 'string') return normalize(cwd) === project;
    }
  } catch { return false; }
  finally { if (fd !== undefined) closeSync(fd); }
  return false;
}
function clean(text) {
  return text.replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*/gi,'[redacted]')
    .replace(/\b(?:sk-|gh[pousr]_|github_pat_|AKIA)[\w-]{8,}/gi,'[redacted]')
    .replace(/\b(?:authorization|api[_-]?key|access[_-]?token|password|secret|token)\b\s*[:=]\s*(?:bearer\s+)?[^\s,;]+/gi,'[redacted]')
    .replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi,'[id]')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').trim();
}
function turn(row,host) {
  if (host === 'codex') {
    if (row.type !== 'event_msg') return;
    const event = row.payload;
    if (event?.type === 'user_message') return ['user',event.message];
    if (event?.type === 'agent_message') return ['assistant',event.message];
    return;
  }
  if (host === 'claude' && (row.isMeta || row.isSidechain || !['user','assistant'].includes(row.type))) return;
  if (host === 'pi' && row.type !== 'message') return;
  const msg = row.message;
  if (!['assistant','user'].includes(msg?.role)) return;
  const content = typeof msg.content === 'string' ? msg.content :
    Array.isArray(msg.content) ? msg.content.filter(c=>c?.type === 'text').map(c=>c.text).join('\n') : '';
  return [msg.role,content];
}
async function recent(path, host, project) {
  const chain = new Map(), messages = [];
  let leaf;
  const input = createReadStream(path,{encoding:'utf8'});
  for await (const line of createInterface({input,crlfDelay:Infinity})) {
    const row = json(line);
    if (!row) continue;
    const cwd = row.cwd || (row.type === 'session_meta' && row.payload?.cwd);
    if (typeof cwd === 'string' && normalize(cwd) !== project) continue;
    if (row.isSidechain) continue;
    const [role,raw] = turn(row,host) || [];
    const text = typeof raw === 'string' && !/^\s*(?:<system-reminder>|<local-command-|<command-name>|<environment_context>|# AGENTS\.md instructions)/i.test(raw)
      ? clean(raw).slice(-1600) : '';
    const message = text ? {role,text} : null;
    const id = host === 'pi' ? row.id : host === 'claude' ? row.uuid : null;
    if (id) {
      chain.set(id,{parent:row.parentId || row.parentUuid,message});
      leaf = id;
    } else if (message) {
      messages.push(message);
      if (messages.length > 16) messages.shift();
    }
  }
  if (chain.size) {
    const branch = [];
    while (chain.has(leaf) && branch.length < 16) {
      const entry = chain.get(leaf);
      chain.delete(leaf);
      if (entry.message) branch.unshift(entry.message);
      leaf = entry.parent;
    }
    return branch;
  }
  return messages;
}
async function main() {
  const { values: {host,project,pick} } = parseArgs({options:{
    host:{type:'string'},project:{type:'string'},pick:{type:'string'}
  }});
  if (!roots.has(host) || !project) throw new Error('Usage: node context.mjs --host codex|claude|pi --project DIR [--pick KEY]');
  const target = normalize(realpathSync(project));
  const candidates = [...files(...roots.get(host))].sort((a,b) => b.mtime-a.mtime);
  const rows = [];
  for (const file of candidates.slice(0,500)) {
    const key = createHash('sha256').update(file.path).digest('hex').slice(0,12);
    if (pick && key !== pick) continue;
    if (!matches(file,target,host)) continue;
    if (pick) {
      const messages = await recent(file.path,host,target);
      console.log(JSON.stringify({host,messages}));
      return;
    }
    rows.push({key,updated:new Date(file.mtime).toISOString()});
    if (rows.length === 8) break;
  }
  if (pick) throw new Error('No matching session in this project');
  console.log(JSON.stringify(rows));
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
