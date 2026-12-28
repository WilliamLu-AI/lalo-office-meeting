// Standalone adaptation of the Lalo Office slide and narration pipeline.
import { readFileSync, writeFileSync, mkdtempSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { spawn, spawnSync } from 'node:child_process';

const resource = path => new URL('../' + path, import.meta.url);
const read = path => readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
const flag = { type: 'boolean' }, filename = { type: 'string' };
const options = { demo: flag, open: flag, desktop: flag, pet: flag, from: filename, 'browser-only': flag, help: flag,
  input: filename, output: filename, read: filename };

function check(condition, message) {
  if (!condition) throw new Error(message);
}
function string(value, key, limit = 240) {
  check(typeof value === 'string' && value.trim() && value.length <= limit,
    key + ' must be nonempty text (max ' + limit + ')');
  return value.trim();
}
function list(value, key, min, max = min) {
  check(Array.isArray(value) && value.length >= min && value.length <= max,
    key + ' needs ' + (max === min ? min : min + '-' + max) + ' items');
  return value;
}
function slide(p, index) {
  const at = 'slides[' + index + '].';
  const kind = p?.kind ?? 'cards';
  check(['cards','flow','table','bars','architecture','sequence'].includes(kind), at + 'kind is unknown');
  const out = { kind, title: string(p.title, at + 'title', 96), basis: string(p.basis, at + 'basis', 800) };
  const texts = (arr, key, min, max = min, limit = 72) =>
    list(arr, at + key, min, max).map(t => string(t, at + key, limit));
  let count;
  if (kind === 'table') {
    out.columns = texts(p.columns, 'columns', 2, 4);
    const n = out.columns.length;
    out.rows = list(p.rows, at + 'rows', 1, 5).map(row => texts(row, 'row', n));
    count = out.rows.length;
  } else {
    const graph = ['architecture','sequence'].includes(kind);
    out.nodes = texts(p.nodes, 'nodes', kind === 'cards' ? 1 : 2,
      { cards: 3, flow: 4, bars: 5, architecture: 6, sequence: 4 }[kind]);
    count = out.nodes.length;
    if (graph) {
      out.edges = list(p.edges, at + 'edges', 1, 6).map(pair => {
        const [from,to] = list(pair, at + 'edge', 2);
        check(from !== to && pair.every(x => Number.isInteger(x) && x >= 1 && x <= out.nodes.length),
          at + 'edges must connect two different nodes (numbered from 1)');
        return [from,to];
      });
      if (kind === 'sequence') count = out.edges.length;
    }
    if (p.labels || kind === 'sequence') out.labels = texts(p.labels, 'labels', count, count, 120);
    if (kind === 'bars') {
      out.values = list(p.values, at + 'values', count);
      check(out.values.every(v => Number.isFinite(v) && v >= 0), at + 'values must be nonnegative numbers');
      out.unit = string(p.unit, at + 'unit', 24);
    }
  }
  out.notes = texts(p.notes, 'notes', count, count, 500);
  if (p.qa) out.qa = list(p.qa, at + 'qa', 1, 3).map(pair => texts(pair, 'qa pair', 2, 2, 400));
  return out;
}
function normalize(data) {
  const lang = data?.lang ?? 'zh-CN';
  check(typeof lang === 'string' && /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(lang), 'Use a language tag like zh-CN');
  return { title: string(data?.title, 'title', 120), lang,
    slides: list(data.slides, 'slides', 1, 20).map(slide) };
}

// Only projected fields enter the file. Keep raw transcripts and speaker research out.
function parse(raw) {
  try { return JSON.parse(raw); }
  catch { throw new Error('Invalid input JSON. Use UTF-8 and no Markdown fences.'); }
}
function loadFile(path, maxBytes) {
  check(statSync(path).size <= maxBytes, 'Input too large');
  return read(path);
}
function unpack(path) {
  const html = loadFile(path, 150 * 1024 * 1024);
  return extractDeck(html);
}
function extractDeck(html) {
  const match = html.match(/<script type="application\/json" id="deck">([^<]+)<\/script>/);
  check(match, 'Expected a Lalo Office Meeting HTML file');
  return normalize(parse(match[1]));
}

function narration(deck) {
  if (process.platform !== 'win32') return [];
  const program = read(resource('scripts/voice.ps1'));
  const input = Buffer.from(JSON.stringify({ lang: deck.lang, notes: deck.slides.flatMap(s => s.notes) })).toString('base64');
  const result = spawnSync(join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe'),
    ['-NoProfile','-NonInteractive','-Command',program],
    { windowsHide: true, timeout: 60000, maxBuffer: 96 * 1024 * 1024, input, encoding: 'utf8' });
  if (result.status === 0) {
    const clips = result.stdout.trim().split(/\s+/);
    if (clips.length === deck.slides.flatMap(s => s.notes).length &&
        clips.every(s => /^UklGR[A-Za-z0-9+/=]+$/.test(s))) return clips;
  }
  console.error('No embedded audio. The browser will try a local voice.');
  return [];
}
// Privileged windows only run the installed player, never scripts from a saved file.
export function desktopMeeting(path) {
  const html = loadFile(path, 150 * 1024 * 1024);
  const deck = extractDeck(html);
  const match = html.match(/<script type="application\/json" id="audio">([^<]+)<\/script>/);
  const clips = match ? parse(match[1]) : [];
  check(Array.isArray(clips) && clips.length <= 120 &&
    clips.every(c => typeof c === 'string' && /^UklGR[A-Za-z0-9+/=]+$/.test(c)), 'Invalid meeting audio');
  return {deck, html:render(deck,clips,html.includes('<body data-view="pet">'),true)};
}
function render(deck, clips, pet, desktop = false) {
  const image = readFileSync(resource('assets/lan-meeting.png')).toString('base64');
  const parts = {
    VIEW: pet ? 'pet' : 'room',
    SNACK: readFileSync(resource('assets/lan-snack.png')).toString('base64'),
    IDLE: read(resource('assets/snack.js')),
    STYLE: read(resource('assets/room.css')) + '\n' + read(resource('assets/floating.css')) +
      (desktop ? '\n' + read(resource('assets/live.css')) : ''),
    LOCAL: desktop ? " 'self'" : '',
    LIVE: desktop ? read(resource('assets/live.template')) + '\n<script>' + read(resource('assets/live.js')) + '</script>' : '',
    PRESENTER: readFileSync(resource('assets/lan-presenter.png')).toString('base64'),
    VIEWS: read(resource('assets/views.js')),
    IMAGE: image,
    DECK: JSON.stringify(deck).replaceAll('<', '\\u003c'),
    AUDIO: JSON.stringify(clips),
    PLAYER: read(resource('assets/player.js'))
  };
  return '\uFEFF' + read(resource('assets/room.template')).replace(/@@([A-Z]+)@@/g, (_, key) => parts[key]);
}
async function reveal(path) {
  const target = pathToFileURL(path).href;
  const [exe, ...args] = process.platform === 'win32'
    ? [join(process.env.SystemRoot, 'System32/rundll32.exe'), 'url.dll,FileProtocolHandler', target]
    : [process.platform === 'darwin' ? 'open' : 'xdg-open', target];
  return new Promise((done, fail) => {
    const child = spawn(exe, args, { windowsHide: true, stdio: 'ignore' });
    child.once('error', fail);
    child.once('exit', code => code === 0 ? done() : fail(new Error('Open the file manually')));
  });
}
async function main() {
  const { values: args } = parseArgs({ options });
  if (args.help) {
    console.log('node meeting.mjs [--input file.json | --demo | --from previous.html] [--output new.html] [--open | --desktop] [--pet] [--browser-only]\n--pet starts with the board collapsed.\nWithout --input or --demo, reads JSON from stdin.\nnode meeting.mjs --read meeting.html');
    return;
  }
  check([args.demo, args.input, args.read, args.from].filter(Boolean).length <= 1, 'Choose one input');
  if (args.read) {
    console.log(JSON.stringify(unpack(args.read), null, 2));
    return;
  }
  check(args.input || args.demo || args.from || !process.stdin.isTTY, 'Pass --input or pipe JSON on stdin');
  const raw = args.from ? null : args.demo ? read(resource('assets/example.json')) :
    args.input ? loadFile(args.input, 1024 * 1024) : read(0);
  const deck = args.from ? unpack(args.from) : normalize(parse(raw));
  const path = args.output ? resolve(args.output) : join(mkdtempSync(join(tmpdir(), 'lalo-meeting-')), 'meeting.html');
  check(/\.html$/i.test(path), 'Output must end with .html');
  const clips = args['browser-only'] ? [] : narration(deck);
  writeFileSync(path, render(deck, clips, args.pet), { mode: 0o600, flag: 'wx' });
  console.log(JSON.stringify({ path, pages: deck.slides.length, embeddedClips: clips.length }));
  if (args.desktop) {
    const { launchDesktop } = await import('./desktop/runtime.mjs');
    if (await launchDesktop(path)) return;
    console.error('Desktop runtime unavailable. Opening the standalone meeting. Optional setup: node scripts/desktop/setup.mjs');
  }
  if (args.open || args.desktop) await reveal(path);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(e => { console.error(e.message); process.exitCode = 1; });
}
