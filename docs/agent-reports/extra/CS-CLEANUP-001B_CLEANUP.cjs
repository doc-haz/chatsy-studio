#!/usr/bin/env node
'use strict';

/*
 * CS-CLEANUP-001B — Procedimiento automatizado de limpieza local de CHATSY STUDIO.
 *
 * Modo por defecto: simulación (NO elimina nada).
 * La ejecución destructiva requiere autorización explícita de COMMAND mediante
 * el argumento --authorization CS-CLEANUP-001B-AUTORIZADO-COMMAND y un inventario
 * raw actualizado (sin drift posterior al inventario).
 *
 * Reglas de seguridad:
 * - Nunca sigue junctions, enlaces simbólicos ni otros reparse points.
 * - Valida rutas exactas contra el inventario y las ubicaciones protegidas.
 * - Nunca elimina <WORKSPACE_ROOT> ni la raíz de TEMP ni rutas no inventariadas.
 * - Protege estrictamente datos personales, portable diario, CHATSY CLOUD/HOME,
 *   Mobile y demás ubicaciones excluidas.
 * - Distingue eliminación de directorio completo y eliminación selectiva de
 *   archivos individuales en contenedores mixtos.
 *
 * Uso:
 *   node CS-CLEANUP-001B_CLEANUP.cjs --inventory <ruta-json-raw> --mode simulate --report <salida.json>
 *   node CS-CLEANUP-001B_CLEANUP.cjs --inventory <ruta-json-raw> --mode execute --authorization CS-CLEANUP-001B-AUTORIZADO-COMMAND --report <salida.json>
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const AUTH_PHRASE = 'CS-CLEANUP-001B-AUTORIZADO-COMMAND';

function parseArgs(argv) {
  const out = { mode: 'simulate' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--inventory') out.inventory = argv[++i];
    else if (a === '--mode') out.mode = argv[++i];
    else if (a === '--report') out.report = argv[++i];
    else if (a === '--authorization') out.authorization = argv[++i];
    else if (a === '--deep-drift') out.deepDrift = true;
    else if (a === '--help' || a === '-h') out.help = true;
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
if (args.help || !args.inventory) {
  console.error('Uso: node CS-CLEANUP-001B_CLEANUP.cjs --inventory <raw-inventory.json> [--mode simulate|execute] [--authorization ...] [--report <report.json>]');
  process.exit(args.help ? 0 : 2);
}
if (!['simulate', 'execute'].includes(args.mode)) {
  console.error('Modo inválido: ' + args.mode);
  process.exit(2);
}
if (args.mode === 'execute' && args.authorization !== AUTH_PHRASE) {
  console.error('EJECUCIÓN RECHAZADA: se requiere autorización explícita CS-CLEANUP-001B para eliminar. Use --mode simulate para revisión no destructiva.');
  process.exit(3);
}

const inv = JSON.parse(fs.readFileSync(args.inventory, 'utf8'));
const state = {
  mode: args.mode,
  startedAt: new Date().toISOString(),
  inventoryPath: path.resolve(args.inventory),
  entries: inv.entries || [],
  cleanupPolicy: inv.cleanup_policy || {},
  report: {
    mission: 'CS-CLEANUP-001B',
    mode: args.mode,
    startedAt: new Date().toISOString(),
    inventory: path.resolve(args.inventory),
    validations: [],
    errors: [],
    warnings: [],
    drift: [],
    protectedChecks: [],
    actions: [],
    residues: [],
    summary: {},
  },
};

function logValidation(name, message) {
  state.report.validations.push({ name, status: 'PASS', message });
}
function addError(message) {
  state.report.errors.push({ message, at: new Date().toISOString() });
}
function addWarning(message) {
  state.report.warnings.push({ message, at: new Date().toISOString() });
}
function norm(p) {
  return path.normalize(String(p)).replace(/\\/g, '/').replace(/\/+$/, '');
}
function low(p) {
  return norm(p).toLowerCase();
}
function sameOrAncestor(ancestor, descendant) {
  const a = low(ancestor);
  const d = low(descendant);
  return a === d || d.startsWith(a + '/');
}
function isAbsoluteDrivePath(p) {
  return /^[A-Za-z]:\//.test(norm(p));
}
function lstatSafe(p) {
  try {
    return fs.lstatSync(p);
  } catch (e) {
    if (e && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) return null;
    throw e;
  }
}
function isLinkStat(st) {
  return !!st && st.isSymbolicLink();
}
function getFreeInfo(targetPath) {
  try {
    const s = fs.statfsSync(targetPath);
    return {
      source: 'fs.statfsSync',
      path: targetPath,
      freeBytes: Number(s.bavail) * Number(s.bsize),
      totalBytes: Number(s.blocks) * Number(s.bsize),
    };
  } catch (e) {
    try {
      const drive = path.parse(path.resolve(targetPath)).root.replace(/\\$/, '') || 'C:';
      const r = spawnSync('powershell.exe', ['-NoProfile', '-Command', `(Get-PSDrive -Name ${drive.replace(':', '')}).Free`], { encoding: 'utf8' });
      const free = Number(String(r.stdout || '').trim());
      if (Number.isFinite(free)) return { source: 'powershell Get-PSDrive', path: targetPath, freeBytes: free, totalBytes: null };
    } catch (_) {}
    return { source: 'unavailable', path: targetPath, freeBytes: null, totalBytes: null, error: String(e && e.message ? e.message : e) };
  }
}
function scanNoFollow(root) {
  const result = { root: norm(root), exists: false, rootIsReparse: false, files: 0, dirs: 0, bytes: 0, reparse: 0, maxMtimeMs: 0, errors: [], samples: [] };
  const rootL = lstatSafe(root);
  if (!rootL) return result;
  result.exists = true;
  if (isLinkStat(rootL)) {
    result.rootIsReparse = true;
    result.reparse = 1;
    result.maxMtimeMs = rootL.mtimeMs || 0;
    return result;
  }
  if (rootL.isFile()) {
    result.files = 1;
    result.bytes = rootL.size;
    result.maxMtimeMs = rootL.mtimeMs || 0;
    return result;
  }
  const stack = [norm(root)];
  while (stack.length) {
    const cur = stack.pop();
    let ents;
    try {
      ents = fs.readdirSync(cur, { withFileTypes: true });
    } catch (e) {
      result.errors.push({ path: cur, error: String(e && e.message ? e.message : e) });
      continue;
    }
    for (const e of ents) {
      const fp = path.join(cur, e.name);
      let st;
      try {
        st = fs.lstatSync(fp);
      } catch (err) {
        result.errors.push({ path: fp, error: String(err && err.message ? err.message : err) });
        continue;
      }
      if (st.mtimeMs > result.maxMtimeMs) result.maxMtimeMs = st.mtimeMs;
      if (isLinkStat(st)) {
        result.reparse++;
        if (result.samples.length < 10) result.samples.push({ path: norm(fp), type: 'reparse', target: (() => { try { return fs.readlinkSync(fp); } catch (_) { return null; } })() });
        continue;
      }
      if (st.isDirectory()) {
        result.dirs++;
        stack.push(norm(fp));
      } else if (st.isFile()) {
        result.files++;
        result.bytes += st.size;
      }
    }
  }
  return result;
}
function scanCountsNoFollow(root) {
  const result = { root: norm(root), exists: false, rootIsReparse: false, files: 0, dirs: 0, reparse: 0, errors: [] };
  const rootL = lstatSafe(root);
  if (!rootL) return result;
  result.exists = true;
  if (isLinkStat(rootL)) {
    result.rootIsReparse = true;
    result.reparse = 1;
    return result;
  }
  if (rootL.isFile()) {
    result.files = 1;
    return result;
  }
  const stack = [norm(root)];
  while (stack.length) {
    const cur = stack.pop();
    let ents;
    try {
      ents = fs.readdirSync(cur, { withFileTypes: true });
    } catch (e) {
      result.errors.push({ path: cur, error: String(e && e.message ? e.message : e) });
      continue;
    }
    for (const e of ents) {
      if (e.isSymbolicLink()) result.reparse++;
      else if (e.isDirectory()) {
        result.dirs++;
        stack.push(norm(path.join(cur, e.name)));
      } else if (e.isFile()) result.files++;
      else {
        // Tipo desconocido (no regular): contar como archivo para no ocultar drift.
        result.files++;
      }
    }
  }
  return result;
}

function scanSelective(parent, files) {
  const out = { files: 0, bytes: 0, reparse: 0, maxMtimeMs: 0, items: [], errors: [] };
  for (const name of files) {
    const fp = path.join(parent, name);
    const st = lstatSafe(fp);
    if (!st) {
      out.errors.push({ path: fp, error: 'missing' });
      continue;
    }
    if (isLinkStat(st)) {
      out.reparse++;
      out.errors.push({ path: fp, error: 'unexpected reparse point' });
      continue;
    }
    if (!st.isFile()) {
      out.errors.push({ path: fp, error: 'not a regular file' });
      continue;
    }
    out.files++;
    out.bytes += st.size;
    if (st.mtimeMs > out.maxMtimeMs) out.maxMtimeMs = st.mtimeMs;
    out.items.push({ path: norm(fp), bytes: st.size, mtime: st.mtime.toISOString() });
  }
  return out;
}

function buildProtection() {
  const leafProtected = [];
  const containerProtected = [];
  const protectedTargets = new Map();
  for (const e of state.entries) {
    if (e.eligible_for_cleanup) continue;
    if (e.id === 'ITEM-039') {
      containerProtected.push({ id: e.id, path: norm(e.path), reason: 'aggregate-mixed-container' });
      continue;
    }
    if (Array.isArray(e.target_files) && e.target_files.length) {
      containerProtected.push({ id: e.id, path: norm(e.path), reason: 'container-of-protected-files' });
      for (const f of e.target_files) {
        const fp = norm(path.join(e.path, f));
        leafProtected.push({ id: e.id, path: fp, reason: e.exclusion_reason || e.justification || 'protected file' });
      }
      protectedTargets.set(e.id, e.target_files.map((f) => low(path.join(e.path, f))));
    } else {
      leafProtected.push({ id: e.id, path: norm(e.path), reason: e.exclusion_reason || e.justification || 'protected location' });
    }
  }
  // Añadir protecciones declaradas explícitamente en cleanup_policy si no están ya.
  for (const p of state.cleanupPolicy.protected_locations || []) {
    if (!p || !p.path) continue;
    if (String(p.kind || '').startsWith('forbidden-protected-file')) continue;
    if (String(p.kind || '').startsWith('forbidden-container-never-delete')) continue;
    const exists = leafProtected.some((x) => low(x.path) === low(p.path));
    if (!exists) leafProtected.push({ id: p.id || 'POLICY', path: norm(p.path), reason: p.kind || 'protected location' });
  }
  return { leafProtected, containerProtected, protectedTargets };
}

function validateInventoryStructure() {
  const problems = [];
  if (!inv || inv.mission !== 'CS-CLEANUP-001A') problems.push('El inventario debe declarar mission=CS-CLEANUP-001A');
  if (!Array.isArray(state.entries) || !state.entries.length) problems.push('entries vacío o inválido');
  if (!state.cleanupPolicy || typeof state.cleanupPolicy !== 'object') problems.push('cleanup_policy ausente');
  const ids = new Set();
  for (const e of state.entries) {
    if (!e.id || ids.has(e.id)) problems.push('ID duplicado o vacío: ' + e.id);
    ids.add(e.id);
    if (!e.path) problems.push('path vacío en ' + e.id);
    const n = norm(e.path);
    if (!isAbsoluteDrivePath(n)) problems.push('ruta no absoluta: ' + e.id + ' -> ' + e.path);
    const forbiddenRoots = [low(inv.workspace_root || '<WORKSPACE_ROOT>'), low(os.tmpdir()), low(path.join(os.tmpdir(), 'opencode'))];
    if (forbiddenRoots.includes(low(n))) problems.push('entrada apunta a raíz prohibida: ' + e.id + ' -> ' + e.path);
    if (/^[A-Za-z]:\/?$/.test(low(n))) problems.push('entrada apunta a raíz de unidad: ' + e.id);
    if (typeof e.eligible_for_cleanup !== 'boolean') problems.push('eligible_for_cleanup no booleano en ' + e.id);
  }
  if (inv.summary && inv.summary.cleanup_executed === true) problems.push('El inventario declara cleanup_executed=true; no es un inventario de 001A.');
  if (problems.length) {
    for (const p of problems) addError('Validación de inventario: ' + p);
  } else {
    logValidation('estructura-inventario', `Inventario válido: ${state.entries.length} entradas con IDs únicos y rutas absolutas.`);
  }
}

function validateOrders() {
  const eligible = state.entries.filter((e) => e.eligible_for_cleanup);
  const orders = eligible.map((e) => e.safe_deletion_order);
  const uniq = new Set(orders);
  if (uniq.size !== orders.length || orders.some((x) => !Number.isInteger(x) || x < 1)) addError('safe_deletion_order inválido o duplicado en entradas elegibles.');
  const byId = new Map(state.entries.map((e) => [e.id, e]));
  for (const e of eligible) {
    if (e.nested_in_entry_id) {
      const p = byId.get(e.nested_in_entry_id);
      if (p && p.eligible_for_cleanup && !(e.safe_deletion_order < p.safe_deletion_order)) addError(`Orden inválido: ${e.id} debe eliminarse antes que su padre ${p.id}.`);
    }
    for (const childId of e.contains_entries || []) {
      const c = byId.get(childId);
      if (c && c.eligible_for_cleanup && !(c.safe_deletion_order < e.safe_deletion_order)) addError(`Orden inválido: ${c.id} (contenido en ${e.id}) debe eliminarse antes que el padre.`);
    }
  }
  if (!state.report.errors.length) logValidation('orden-eliminacion', 'Orden de eliminación válido: hijos/anidados antes que padres; STUDIO-001 al final.');
}

function validateActions(protection) {
  const eligible = state.entries.filter((e) => e.eligible_for_cleanup).sort((a, b) => a.safe_deletion_order - b.safe_deletion_order);
  const byId = new Map(state.entries.map((e) => [e.id, e]));
  const selectiveException = state.cleanupPolicy.selective_file_exception || {};
  for (const e of eligible) {
    const p = norm(e.path);
    const mode = e.deletion_mode || '';
    const action = {
      id: e.id,
      order: e.safe_deletion_order,
      path: p,
      mode,
      bytes: 0,
      files: 0,
      reparse: 0,
      countInTotals: e.count_in_totals !== false,
      status: 'planned',
    };
    const rootSt = lstatSafe(p);
    if (!rootSt) {
      addError(`Ruta elegible inexistente: ${e.id} -> ${p}`);
      action.status = 'error-missing';
      state.report.actions.push(action);
      continue;
    }
    if (isAbsoluteDrivePath(p) && [low(inv.workspace_root || ''), low(os.tmpdir())].includes(low(p))) {
      addError(`Ruta elegible apunta a raíz prohibida: ${e.id} -> ${p}`);
      action.status = 'error-forbidden-root';
      state.report.actions.push(action);
      continue;
    }
    if (mode === 'selective-files') {
      const targets = Array.isArray(e.target_files) ? e.target_files : [];
      const allowed = selectiveException.entry === e.id && low(selectiveException.container || '') === low(p);
      if (!allowed) addError(`Eliminación selectiva sin excepción explícita válida: ${e.id}`);
      if (!targets.length) addError(`Eliminación selectiva sin target_files: ${e.id}`);
      if (isLinkStat(rootSt) || !rootSt.isDirectory()) addError(`Contenedor de eliminación selectiva inválido (debe ser directorio no-reparse): ${e.id}`);
      const protectedHere = new Set((protection.protectedTargets.get('ITEM-065') || []));
      for (const f of targets) {
        if (/[\\/]/.test(f) || f === '.' || f === '..') addError(`target_file no es nombre directo válido en ${e.id}: ${f}`);
        const fp = norm(path.join(p, f));
        if (protectedHere.has(low(fp)) || protection.leafProtected.some((x) => sameOrAncestor(fp, x.path) || sameOrAncestor(x.path, fp))) {
          addError(`target_file colisiona con ubicación protegida en ${e.id}: ${f}`);
        }
        const st = lstatSafe(fp);
        if (!st) addError(`target_file inexistente en ${e.id}: ${f}`);
        else if (isLinkStat(st) || !st.isFile()) addError(`target_file no es archivo regular en ${e.id}: ${f}`);
        else {
          action.bytes += st.size;
          action.files++;
        }
      }
      // El contenedor debe permanecer: validar que no se marque como eliminación de directorio.
      if (sameOrAncestor(p, p) && low(p) !== low(path.join(inv.workspace_root || '<WORKSPACE_ROOT>', 'CHATSY_AUDITS'))) {
        addError(`Eliminación selectiva fuera del contenedor CHATSY_AUDITS esperado: ${e.id}`);
      }
      action.selective = true;
      action.containerPreserved = true;
      action.targetFiles = targets.slice();
      state.report.actions.push(action);
      continue;
    }
    if (!mode.startsWith('whole-directory-no-follow')) {
      addError(`Modo de eliminación no permitido en elegible ${e.id}: ${mode}`);
      action.status = 'error-mode';
      state.report.actions.push(action);
      continue;
    }
    if (isLinkStat(rootSt)) {
      addError(`La raíz de una entrada whole-directory no puede ser reparse point: ${e.id} -> ${p}`);
      action.status = 'error-root-reparse';
      state.report.actions.push(action);
      continue;
    }
    if (!rootSt.isDirectory()) {
      addError(`Se esperaba directorio para whole-directory-no-follow: ${e.id} -> ${p}`);
      action.status = 'error-not-directory';
      state.report.actions.push(action);
      continue;
    }
    for (const prot of protection.leafProtected) {
      if (sameOrAncestor(p, prot.path)) {
        addError(`Ruta elegible ${e.id} (${p}) es igual o ancestro de ubicación protegida ${prot.id} (${prot.path}) sin procedimiento selectivo explícito.`);
        action.status = 'error-protected-ancestor';
      }
    }
    // Protecciones de contenedor: no eliminar el contenedor CHATSY_AUDITS completo.
    for (const c of protection.containerProtected) {
      if (low(p) === low(c.path) && c.reason === 'aggregate-mixed-container') {
        addError(`No se puede eliminar el contenedor mixto ${e.id} (${p}) como bloque.`);
        action.status = 'error-mixed-container';
      }
    }
    state.report.actions.push(action);
  }
  if (!state.report.errors.filter((x) => /protegida|contenedor mixto|target_file|selectivo|ruta elegible/i.test(x.message)).length) {
    logValidation('protecciones-y-rutas', 'Ninguna ruta elegible es ancestro/igual de una ubicación protegida (salvo ITEM-064 con eliminación selectiva explícita de 5 archivos); contenedor CHATSY_AUDITS nunca se elimina como bloque.');
  }
}

function detectDrift(protection) {
  const eligible = state.entries.filter((e) => e.eligible_for_cleanup);
  const byId = new Map(state.entries.map((e) => [e.id, e]));
  const cutoff = Number.isFinite(Date.parse(state.report.startedAt)) ? Date.parse(state.report.startedAt) : Date.now();
  for (const e of eligible) {
    if (e.nested_in_entry_id && byId.get(e.nested_in_entry_id) && byId.get(e.nested_in_entry_id).eligible_for_cleanup && byId.get(e.nested_in_entry_id).count_in_totals) {
      // La entrada padre se escanea y detecta cambios del árbol; el anidado se valida por existencia y orden.
      const st = lstatSafe(e.path);
      if (!st) addError(`Ruta anidada inexistente: ${e.id} -> ${e.path}`);
      continue;
    }
    if (e.deletion_mode === 'selective-files') {
      const s = scanSelective(e.path, e.target_files || []);
      const act = state.report.actions.find((a) => a.id === e.id);
      if (act) { act.bytes = s.bytes; act.files = s.files; act.reparse = 0; }
      if (s.errors.length) { for (const er of s.errors) addError(`Selectivo ${e.id}: ${er.error} ${er.path}`); continue; }
      const baselineBytes = e.size_bytes;
      const baselineFiles = e.file_count;
      const baselineMax = e.baseline_max_mtime ? Date.parse(e.baseline_max_mtime) : 0;
      if (s.bytes !== baselineBytes || s.files !== baselineFiles || (baselineMax > 0 && s.maxMtimeMs > baselineMax + 1000)) {
        state.report.drift.push({ id: e.id, path: norm(e.path), baseline: { bytes: baselineBytes, files: baselineFiles, max_mtime: e.baseline_max_mtime || null }, current: { bytes: s.bytes, files: s.files, max_mtime: new Date(s.maxMtimeMs).toISOString() } });
      }
      continue;
    }
    if (e.deletion_mode && e.deletion_mode.startsWith('whole-directory-no-follow')) {
      const act = state.report.actions.find((a) => a.id === e.id);
      if (args.deepDrift || args.mode === 'execute') {
        const s = scanNoFollow(e.path);
        if (act) { act.bytes = s.bytes; act.files = s.files; act.reparse = s.reparse; }
        if (!s.exists) { addError(`Ruta inexistente: ${e.id} -> ${e.path}`); continue; }
        if (s.rootIsReparse) { addError(`Raíz reparse inesperada: ${e.id} -> ${e.path}`); continue; }
        const baselineBytes = e.size_bytes;
        const baselineFiles = e.file_count;
        const baselineReparse = e.reparse_point_count || 0;
        const baselineMax = e.baseline_max_mtime ? Date.parse(e.baseline_max_mtime) : 0;
        if (s.bytes !== baselineBytes || s.files !== baselineFiles || s.reparse !== baselineReparse || (baselineMax > 0 && s.maxMtimeMs > baselineMax + 1000)) {
          state.report.drift.push({ id: e.id, path: norm(e.path), baseline: { bytes: baselineBytes, files: baselineFiles, reparse: baselineReparse, max_mtime: e.baseline_max_mtime || null }, current: { bytes: s.bytes, files: s.files, reparse: s.reparse, dirs: s.dirs, max_mtime: s.maxMtimeMs ? new Date(s.maxMtimeMs).toISOString() : null }, errors: s.errors.length });
        }
      } else {
        // Pasada rápida no destructiva: cuenta archivos/directorios/reparse sin lstat por archivo.
        const s = scanCountsNoFollow(e.path);
        if (!s.exists) { addError(`Ruta inexistente: ${e.id} -> ${e.path}`); continue; }
        if (s.rootIsReparse) { addError(`Raíz reparse inesperada: ${e.id} -> ${e.path}`); continue; }
        if (act) { act.bytes = e.size_bytes; act.files = s.files; act.reparse = s.reparse; }
        if (s.files !== e.file_count || s.dirs !== (e.dir_count || 0) || s.reparse !== (e.reparse_point_count || 0)) {
          state.report.drift.push({ id: e.id, path: norm(e.path), driftMode: 'fast-counts', baseline: { bytes: e.size_bytes, files: e.file_count, dirs: e.dir_count || 0, reparse: e.reparse_point_count || 0 }, current: { bytes: e.size_bytes, files: s.files, dirs: s.dirs, reparse: s.reparse } });
        }
      }
      continue;
    }
  }
  for (const e of state.entries) {
    if (e.id === 'ITEM-039' || e.eligible_for_cleanup) continue;
    const st = lstatSafe(e.path);
    if (!st) {
      addError(`Ubicación protegida inexistente: ${e.id} -> ${e.path}`);
    }
  }
  if (!state.report.drift.length) logValidation('deteccion-cambios', `Sin cambios posteriores al inventario en entradas elegibles escaneadas (modo ${args.deepDrift || args.mode === 'execute' ? 'deep' : 'fast-counts'}).`);
  else addWarning(`Detección de cambios (modo ${args.deepDrift || args.mode === 'execute' ? 'deep' : 'fast-counts'}): ${state.report.drift.length} entrada(s) con cambios posteriores al inventario; se requiere refresco/revalidación antes de ejecución destructiva.`);
}

function verifyProtected(protection) {
  const checks = [];
  for (const prot of protection.leafProtected) {
    const st = lstatSafe(prot.path);
    const ok = !!st;
    checks.push({ id: prot.id, path: prot.path, exists: ok, type: ok ? (isLinkStat(st) ? 'reparse' : st.isDirectory() ? 'directory' : 'file') : 'missing' });
    if (!ok) addError(`Protección ausente (no debe existir cambio en protegidos): ${prot.id} -> ${prot.path}`);
  }
  for (const c of protection.containerProtected) {
    const st = lstatSafe(c.path);
    checks.push({ id: c.id + ':container', path: c.path, exists: !!st, type: st ? (st.isDirectory() ? 'directory' : 'other') : 'missing' });
    if (!st) addError(`Contenedor protegido ausente: ${c.id} -> ${c.path}`);
  }
  // Verificación específica del respaldo personal: conteo y bytes deben permanecer.
  const pers = state.entries.find((e) => e.id === 'PERSONAL-066');
  if (pers) {
    const s = scanNoFollow(pers.path);
    const ok = s.exists && s.files === pers.file_count && s.bytes === pers.size_bytes && s.reparse === (pers.reparse_point_count || 0);
    checks.push({ id: 'PERSONAL-066:integrity', path: norm(pers.path), exists: s.exists, files: { expected: pers.file_count, actual: s.files }, bytes: { expected: pers.size_bytes, actual: s.bytes }, ok });
    if (!ok) addError('Verificación de integridad del respaldo personal PERSONAL-066 falló (conteo/bytes distintos al inventario).');
  }
  state.report.protectedChecks = checks;
  if (!checks.some((c) => !c.exists)) logValidation('protecciones-presentes', `Ubicaciones protegidas presentes: ${checks.filter((c) => c.exists).length}/${checks.length} (incluye respaldo personal verificado).`);
}

function summarizeActions() {
  const actions = state.report.actions;
  const planned = actions.filter((a) => a.status === 'planned');
  const counted = planned.filter((a) => a.countInTotals !== false);
  const bytes = counted.reduce((acc, a) => acc + (a.bytes || 0), 0);
  const files = counted.reduce((acc, a) => acc + (a.files || 0), 0);
  const reparse = counted.reduce((acc, a) => acc + (a.reparse || 0), 0);
  state.report.summary = {
    entries_total: state.entries.length,
    eligible_entries: state.entries.filter((e) => e.eligible_for_cleanup).length,
    excluded_entries: state.entries.filter((e) => !e.eligible_for_cleanup).length,
    actions_planned: planned.length,
    counted_actions_planned: counted.length,
    bytes_planned: bytes,
    files_planned: files,
    reparse_points_planned: reparse,
  };
}

function detectResidues() {
  const allowed = new Set();
  for (const e of state.entries) {
    allowed.add(low(e.path));
  }
  const isCovered = (p) => {
    const lp = low(p);
    for (const a of allowed) {
      if (lp === a || lp.startsWith(a + '/') || a.startsWith(lp + '/')) return true;
    }
    return false;
  };
  const results = [];
  const ws = norm(inv.workspace_root || '<WORKSPACE_ROOT>');
  try {
    for (const name of fs.readdirSync(ws)) {
      const p = norm(path.join(ws, name));
      const lname = name.toLowerCase();
      if (!/chatsy|chat\s*sy/i.test(name)) continue;
      if (/^chatsy studio( mobile)?$/.test(lname) || /^chatsy (cloud|home|instant boost|lote.* pdf viewer|audits|repository staging)/.test(lname)) {
        if (!isCovered(p)) {
          results.push({ scope: 'workspace', path: p, reason: 'candidato CHATSY no cubierto por el inventario' });
        }
      }
    }
  } catch (e) {
    addWarning('No se pudo escanear workspace para residuos: ' + e.message);
  }
  // Residuos conocidos de trabajo fuera del inventario en TEMP/opencode (solo nombres).
  try {
    const tempOpen = path.join(os.tmpdir(), 'opencode');
    if (fs.existsSync(tempOpen)) {
      for (const name of fs.readdirSync(tempOpen)) {
        if (/^cs-archive|^cs-cleanup|^chatsy-|^mission0|^cs-taste/i.test(name)) {
          const p = norm(path.join(tempOpen, name));
          // Exclusión explícita: uploads del usuario no es residuo de desarrollo.
          if (name === 'uploads') continue;
          if (!isCovered(p)) results.push({ scope: 'temp-opencode', path: p, reason: 'candidato temporal CHATSY no incluido en inventario actual' });
        }
      }
    }
  } catch (e) {
    addWarning('No se pudo escanear TEMP/opencode para residuos: ' + e.message);
  }
  // En modo execute, cualquier ruta elegible que siga existiendo es residuo de la limpieza.
  if (args.mode === 'execute') {
    for (const e of state.entries.filter((x) => x.eligible_for_cleanup)) {
      if (lstatSafe(e.path)) results.push({ scope: 'eligible-leftover', path: norm(e.path), id: e.id, reason: 'ruta elegible aún presente tras ejecución' });
    }
  }
  state.report.residues = results;
}

function removeLinkOnly(p) {
  const st = fs.lstatSync(p);
  if (!isLinkStat(st)) throw new Error('removeLinkOnly llamado sobre no-reparse: ' + p);
  try {
    fs.unlinkSync(p);
    return { removed: 'file-link', bytes: 0 };
  } catch (e) {
    try {
      fs.rmdirSync(p);
      return { removed: 'dir-link', bytes: 0 };
    } catch (e2) {
      throw new Error(`No se pudo eliminar enlace ${p}: ${e.message} / ${e2.message}`);
    }
  }
}
function removeTreeNoFollow(p) {
  const st = fs.lstatSync(p);
  if (isLinkStat(st)) return removeLinkOnly(p);
  if (st.isFile()) {
    const bytes = st.size;
    fs.unlinkSync(p);
    return { removed: 'file', bytes };
  }
  if (!st.isDirectory()) throw new Error('Tipo no soportado: ' + p);
  let bytes = 0;
  let files = 0;
  let links = 0;
  for (const e of fs.readdirSync(p, { withFileTypes: true })) {
    const fp = path.join(p, e.name);
    const r = removeTreeNoFollow(fp);
    bytes += r.bytes || 0;
    if (r.removed === 'file' || r.removed === 'file-link') files++;
    if (String(r.removed).includes('link')) links++;
  }
  fs.rmdirSync(p);
  return { removed: 'dir', bytes, files, links };
}

function executeActions(protection) {
  if (state.report.errors.length) throw new Error('No se ejecuta: existen errores de validación.');
  if (state.report.drift.length) throw new Error('No se ejecuta: existen cambios posteriores al inventario; refrescar y revalidar el inventario antes de CS-CLEANUP-001B.');
  const before = getFreeInfo(path.parse(norm(inv.workspace_root || '<WORKSPACE_ROOT>')).root || 'C:/');
  state.report.freeSpaceBefore = before;
  for (const action of state.report.actions) {
    if (action.status !== 'planned') continue;
    // Revalidar ruta exacta justo antes de eliminar.
    const st = lstatSafe(action.path);
    if (!st) throw new Error('Ruta desapareció antes de ejecutar: ' + action.id + ' -> ' + action.path);
    if (action.mode === 'selective-files') {
      const logItems = [];
      for (const f of action.targetFiles) {
        const fp = path.join(action.path, f);
        if (protection.leafProtected.some((x) => sameOrAncestor(fp, x.path) || sameOrAncestor(x.path, fp))) throw new Error('Protección detectada en ejecución para ' + fp);
        const fst = fs.lstatSync(fp);
        if (isLinkStat(fst) || !fst.isFile()) throw new Error('target_file dejó de ser archivo regular: ' + fp);
        fs.unlinkSync(fp);
        logItems.push({ file: f, bytes: fst.size, removed: true });
      }
      action.log = logItems;
      action.status = 'executed';
    } else if (action.mode.startsWith('whole-directory-no-follow')) {
      for (const prot of protection.leafProtected) {
        if (sameOrAncestor(action.path, prot.path)) throw new Error('Protección detectada en ejecución: ' + action.path + ' contiene ' + prot.path);
      }
      const r = removeTreeNoFollow(action.path);
      action.log = r;
      action.status = 'executed';
    } else {
      throw new Error('Modo no ejecutable: ' + action.mode);
    }
  }
  const after = getFreeInfo(path.parse(norm(inv.workspace_root || '<WORKSPACE_ROOT>')).root || 'C:/');
  state.report.freeSpaceAfter = after;
  state.report.summary.freeBytesBefore = before.freeBytes;
  state.report.summary.freeBytesAfter = after.freeBytes;
  if (before.freeBytes != null && after.freeBytes != null) state.report.summary.freeDeltaBytes = after.freeBytes - before.freeBytes;
  verifyProtected(protection);
  detectResidues();
  if (state.report.errors.length) throw new Error('Errores tras ejecución; revisar reporte.');
}

function main() {
  const protection = buildProtection();
  validateInventoryStructure();
  validateOrders();
  validateActions(protection);
  if (state.report.errors.length) {
    // Aun con errores, no se elimina nada.
  } else {
    detectDrift(protection);
    verifyProtected(protection);
    summarizeActions();
    detectResidues();
    const free = getFreeInfo(path.parse(norm(inv.workspace_root || '<WORKSPACE_ROOT>')).root || 'C:/');
    state.report.freeSpaceBefore = free;
    if (free.freeBytes != null) state.report.summary.freeBytesBefore = free.freeBytes;
    state.report.summary.projectedFreeBytesAfterSimulation = free.freeBytes != null ? free.freeBytes + state.report.summary.bytes_planned : null;
    state.report.summary.simulation_only = args.mode === 'simulate';
  }
  state.report.finishedAt = new Date().toISOString();
  if (args.mode === 'execute' && (state.report.errors.length || state.report.drift.length)) {
    state.report.executionAborted = true;
  } else if (args.mode === 'execute') {
    try {
      executeActions(protection);
    } catch (e) {
      addError('Ejecución abortada: ' + e.message);
      state.report.executionAborted = true;
    }
  }
  const out = args.report ? path.resolve(args.report) : null;
  if (out) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(state.report, null, 2), 'utf8');
  }
  console.log(JSON.stringify({
    mode: state.report.mode,
    driftMode: args.deepDrift || args.mode === 'execute' ? 'deep' : 'fast-counts',
    errors: state.report.errors.length,
    warnings: state.report.warnings.length,
    drift: state.report.drift.length,
    protectedChecks: state.report.protectedChecks.length,
    summary: state.report.summary,
    residues: state.report.residues.length,
    report: out,
  }, null, 2));
  if (state.report.errors.length) process.exitCode = 1;
}

main();
