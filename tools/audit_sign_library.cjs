const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const OWNER_REPORTED = new Set(['HELLO', 'THANK-YOU', 'PLEASE', 'HELP']);

function loadLibrary() {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/scripts/sign-library.js'), 'utf8'), context);
  return context.window.SIGN_LIBRARY;
}

function auditLibrary(library = loadLibrary()) {
  const ids = library.map(entry => entry.driveVideoId || '').filter(Boolean);
  const glosses = library.map(entry => entry.gloss);
  const duplicateIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  const duplicateGlosses = [...new Set(glosses.filter((gloss, index) => glosses.indexOf(gloss) !== index))];
  const invalidEntries = library.filter(entry => (
    typeof entry.gloss !== 'string' || !entry.gloss.trim()
    || typeof entry.category !== 'string' || !entry.category.trim()
    || !entry.aliases || !Object.values(entry.aliases).some(values =>
      Array.isArray(values) && values.some(value => typeof value === 'string' && value.trim()))
    || !/^[A-Za-z0-9_-]+$/.test(entry.driveVideoId || '')
    || !['islrtc', 'community'].includes(entry.driveSource)
  ));

  if (duplicateIds.length || duplicateGlosses.length || invalidEntries.length) {
    throw new Error(`Library audit failed: duplicate IDs=${duplicateIds.length}, duplicate glosses=${duplicateGlosses.length}, invalid entries=${invalidEntries.length}`);
  }

  const entries = library.map(entry => ({
    gloss: entry.gloss,
    aliases: entry.aliases,
    category: entry.category,
    videoId: entry.driveVideoId,
    sourceAttribution: entry.driveSource,
    previewUrl: `https://drive.google.com/file/d/${encodeURIComponent(entry.driveVideoId)}/preview`,
    sourceUrl: `https://drive.google.com/file/d/${encodeURIComponent(entry.driveVideoId)}/view`,
    structureStatus: 'PASS_SCHEMA_ONLY',
    sourceAccessStatus: OWNER_REPORTED.has(entry.gloss)
      ? 'OWNER_REPORTED_DIRECT_PLAYBACK; NOT_INDEPENDENTLY_RETESTED'
      : 'NOT_TESTED',
    embeddedPlaybackStatus: 'NOT_TESTED',
    semanticStatus: 'NEEDS_DEAF_ISL_USER_OR_QUALIFIED_INTERPRETER_REVIEW',
  }));

  return {
    reportDate: new Date().toISOString().slice(0, 10),
    scope: 'Schema and URL construction only. No external URLs were opened by this generator.',
    counts: {
      totalEntries: entries.length,
      uniqueDriveIds: new Set(ids).size,
      islrtcAttributed: entries.filter(entry => entry.sourceAttribution === 'islrtc').length,
      communityAttributed: entries.filter(entry => entry.sourceAttribution === 'community').length,
      ownerReportedPlayback: OWNER_REPORTED.size,
      independentlyPlaybackVerified: 0,
      structurallyInvalid: invalidEntries.length,
      duplicateDriveIds: duplicateIds.length,
      duplicateGlosses: duplicateGlosses.length,
    },
    entries,
  };
}

function csvEscape(value) {
  const text = value && typeof value === 'object' ? JSON.stringify(value) : String(value ?? '');
  return `"${text.replaceAll('"', '""')}"`;
}

function writeReports() {
  const report = auditLibrary();
  const columns = [
    'gloss', 'aliases', 'category', 'videoId', 'sourceAttribution', 'previewUrl', 'sourceUrl',
    'structureStatus', 'sourceAccessStatus', 'embeddedPlaybackStatus', 'semanticStatus',
  ];
  const csv = [columns.map(csvEscape).join(','), ...report.entries.map(entry =>
    columns.map(column => csvEscape(entry[column])).join(','))].join('\r\n') + '\r\n';
  fs.writeFileSync(path.join(root, 'docs/sign-library-audit.csv'), csv, 'utf8');
  fs.writeFileSync(path.join(root, 'docs/sign-library-audit.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  process.stdout.write(`${JSON.stringify(report.counts, null, 2)}\n`);
}

if (require.main === module) writeReports();

module.exports = { auditLibrary };
