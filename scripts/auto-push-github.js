/**
 * Shiv Rashtra Sena — Safe Automatic GitHub Sync (No local git binary required)
 * Uses official Antigravity GitHub CLI (`gh api`) with strict secret/runtime exclusions.
 *
 * Usage:
 *   node scripts/auto-push-github.js --once    # Push only changed files once & exit
 *   node scripts/auto-push-github.js --watch   # Watch folder & auto-push changes (12s debounce)
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const REPO = process.env.SRS_GH_REPO || 'nectradigitalshai/ShivRastraSena';
const BRANCH = process.env.SRS_GH_BRANCH || 'main';
const PLUGIN_GH_CMD = 'C:\\Users\\DELL\\.gemini\\config\\plugins\\github\\skills\\github\\scripts\\gh.cmd';
const GH_BIN = process.platform === 'win32' && fs.existsSync(PLUGIN_GH_CMD) ? PLUGIN_GH_CMD : 'gh';

const IGNORE_DIRS = new Set([
  '.git', 'node_modules', '.next', 'out', '.turbo', '.dart_tool', 'build',
  '.vscode', '.idea', 'Pods', '.symlinks', '.gradle',
]);

function isIgnoredRelative(relPosix) {
  const parts = relPosix.split('/');
  if (parts.some((p) => IGNORE_DIRS.has(p))) return true;

  const base = parts[parts.length - 1];
  if (base === '.DS_Store' || base === 'Thumbs.db' || base.endsWith('.log') || base.endsWith('.tsbuildinfo')) return true;

  // Never push env secrets or private credential docs
  if (base === '.env' || (base.startsWith('.env.') && base !== '.env.example')) return true;
  if (/^docs\/.*(?:login_credentials|credentials|password)/i.test(relPosix)) return true;

  // Skip runtime DBs & translation cache
  if (/^backend\/data\/.*\.(db|db-shm|db-wal)$/i.test(relPosix)) return true;
  if (relPosix === 'backend/data/translations_cache.json') return true;

  // Keep only seed SVG / event-*.webp posters under backend/uploads
  if (relPosix.startsWith('backend/uploads/')) {
    if (!/\.(svg)$/i.test(base) && !/^event-.*\.webp$/i.test(base)) return true;
  }

  // Flutter generated files
  if (relPosix === 'mobile_flutter/.packages' ||
      relPosix === 'mobile_flutter/.metadata' ||
      relPosix === 'mobile_flutter/.flutter-plugins' ||
      relPosix === 'mobile_flutter/.flutter-plugins-dependencies' ||
      relPosix === 'mobile_flutter/android/local.properties') {
    return true;
  }

  return false;
}

function walkFiles(dir, prefix = '', acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (isIgnoredRelative(rel)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, rel, acc);
    } else if (entry.isFile()) {
      acc.push({ rel, full });
    }
  }
  return acc;
}

function gitBlobSha(buf) {
  return crypto
    .createHash('sha1')
    .update(`blob ${buf.length}\0`)
    .update(buf)
    .digest('hex');
}

function ghApi(args, body = null) {
  return new Promise((resolve, reject) => {
    const cmd = process.platform === 'win32' && GH_BIN.endsWith('.cmd') ? 'cmd.exe' : GH_BIN;
    const cmdArgs = cmd === 'cmd.exe' ? ['/c', GH_BIN, 'api', ...args] : ['api', ...args];
    const child = spawn(cmd, cmdArgs, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d.toString('utf8')));
    child.stderr.on('data', (d) => (err += d.toString('utf8')));
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(err.trim() || out.trim() || `gh api exited ${code}`));
      resolve(out.trim() ? JSON.parse(out) : {});
    });
    if (body !== null) child.stdin.write(JSON.stringify(body));
    child.stdin.end();
  });
}

let syncing = false;
let rerunPending = false;

async function syncOnce(reason = 'manual') {
  if (syncing) {
    rerunPending = true;
    return;
  }
  syncing = true;
  try {
    const ref = await ghApi([`repos/${REPO}/git/ref/heads/${BRANCH}`]);
    const parentSha = ref.object.sha;
    const parentCommit = await ghApi([`repos/${REPO}/git/commits/${parentSha}`]);
    const remoteTreeRes = await ghApi([`repos/${REPO}/git/trees/${parentCommit.tree.sha}?recursive=1`]);

    const remoteShas = new Map();
    for (const item of remoteTreeRes.tree || []) {
      if (item.type === 'blob') remoteShas.set(item.path, { sha: item.sha, mode: item.mode });
    }

    const localFiles = walkFiles(ROOT);
    const changed = [];
    for (const f of localFiles) {
      const buf = fs.readFileSync(f.full);
      const sha = gitBlobSha(buf);
      const remote = remoteShas.get(f.rel);
      if (!remote || remote.sha !== sha) {
        const mode = remote?.mode || (f.rel.endsWith('.sh') ? '100755' : '100644');
        changed.push({ rel: f.rel, buf, mode });
      }
    }

    if (changed.length === 0) {
      console.log(`[${new Date().toISOString()}] In sync with ${REPO}@${BRANCH} (${parentSha.slice(0, 7)}) — 0 changes.`);
      return;
    }

    console.log(`[${new Date().toISOString()}] Pushing ${changed.length} changed file(s) (${reason}):`);
    const treeEntries = [];
    for (const item of changed) {
      const blob = await ghApi(['-X', 'POST', `repos/${REPO}/git/blobs`, '--input', '-'], {
        content: item.buf.toString('base64'),
        encoding: 'base64',
      });
      treeEntries.push({ path: item.rel, mode: item.mode, type: 'blob', sha: blob.sha });
      console.log(`  + ${item.rel}`);
    }

    const newTree = await ghApi(['-X', 'POST', `repos/${REPO}/git/trees`, '--input', '-'], {
      base_tree: parentCommit.tree.sha,
      tree: treeEntries,
    });

    const summary = changed.length <= 3
      ? changed.map((c) => c.rel).join(', ')
      : `${changed.slice(0, 2).map((c) => c.rel).join(', ')} +${changed.length - 2} more`;

    const newCommit = await ghApi(['-X', 'POST', `repos/${REPO}/git/commits`, '--input', '-'], {
      message: `chore(auto-sync): update ${summary}`,
      tree: newTree.sha,
      parents: [parentSha],
    });

    await ghApi(['-X', 'PATCH', `repos/${REPO}/git/refs/heads/${BRANCH}`, '--input', '-'], {
      sha: newCommit.sha,
      force: false,
    });
    console.log(`[${new Date().toISOString()}] PUSHED_COMMIT=${newCommit.sha}`);
  } catch (err) {
    console.error(`[${new Date().toISOString()}] AUTO_PUSH_ERROR:`, err.message);
  } finally {
    syncing = false;
    if (rerunPending) {
      rerunPending = false;
      setTimeout(() => syncOnce('queued-change'), 2000);
    }
  }
}

const mode = process.argv.includes('--watch') ? 'watch' : 'once';
if (mode === 'once') {
  syncOnce('once');
} else {
  console.log(`Watching ${ROOT} -> auto-pushing changes to ${REPO}@${BRANCH} (12s debounce)...`);
  console.log('Secrets (.env), runtime DBs, caches & docs/*Credentials* are strictly excluded.');
  syncOnce('startup');
  let timer = null;
  fs.watch(ROOT, { recursive: true }, (_event, filename) => {
    if (!filename) return;
    const rel = filename.replace(/\\/g, '/');
    if (isIgnoredRelative(rel)) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => syncOnce(`edit:${rel}`), 12000);
  });
}
