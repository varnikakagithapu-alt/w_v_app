const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const playbackPath = path.join(root, 'docs/sign-library-playback-qa-2026-11-29.json');
const playbackCsvPath = path.join(root, 'docs/sign-library-playback-qa-2026-11-29.csv');
const reviewSheetPath = path.join(root, 'docs/isl-human-review-sheet-2026-11-29.csv');

function loadSignLibrary() {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/scripts/sign-library.js'), 'utf8'), context);
  return context.window.SIGN_LIBRARY;
}

function escapeCsv(value) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

function writeCsv(filePath, columns, rows) {
  const content = [
    columns.map(escapeCsv).join(','),
    ...rows.map(row => columns.map(column => escapeCsv(row[column])).join(',')),
  ].join('\r\n') + '\r\n';
  fs.writeFileSync(filePath, content, 'utf8');
}

function preparePlaybackReport(report, entries) {
  const entryIds = entries.map(entry => entry.driveVideoId);
  const recordIds = report.records.map(record => record.driveVideoId);
  if (entries.length !== 135 || report.records.length !== entries.length
      || new Set(entryIds).size !== entryIds.length
      || entryIds.some(id => !recordIds.includes(id))
      || recordIds.some(id => !entryIds.includes(id))) {
    throw new Error('Playback report IDs do not exactly match the 135 source-library entries.');
  }

  for (const record of report.records) {
    record.permissionAssessment = 'NOT_DETERMINED';
    record.embeddingRestrictionAssessment = 'NOT_DETERMINED';
    record.resourceAvailabilityAssessment = record.status === 'playback-confirmed'
      ? 'MEDIA_PLAYED_IN_THIS_TEST_BROWSER_ONLY'
      : 'NOT_DETERMINED_FROM_VIEWER_HTTP_200';
    record.causeAssessment = record.status === 'playback-confirmed'
      ? 'MEDIA_TIME_ADVANCED; DOES NOT CONFIRM CLIP COMPLETION OR SIGN RELEVANCE'
      : 'INCONCLUSIVE_NO_MEDIA_TIME_ADVANCEMENT; PERMISSIONS, EMBEDDING RESTRICTIONS, AND MEDIA AVAILABILITY WERE NOT DISTINGUISHED';
    record.semanticReviewStatus = 'NOT_REVIEWED_BY_DEAF_ISL_USER_OR_QUALIFIED_INTERPRETER';
  }

  report.investigation = {
    checkedEntries: report.records.length,
    driveViewerHttp200: report.records.filter(record => record.httpStatus === 200).length,
    playbackConfirmedByMediaTime: report.records.filter(record => record.status === 'playback-confirmed').length,
    playbackUnavailableConfirmed: report.records.filter(record => record.status === 'playback-unavailable').length,
    playbackNotVerified: report.records.filter(record => record.status === 'playback-not-verified').length,
    unverifiedEvidenceBreakdown: {
      firstAttemptNoInspectableVideoElement: report.records.filter(record => record.status === 'playback-not-verified'
        && /no inspectable HTML video element/.test(record.evidence)).length,
      firstAttemptReadyState0: report.records.filter(record => record.status === 'playback-not-verified'
        && /ready 0\)/.test(record.evidence)).length,
      firstAttemptReadyState1: report.records.filter(record => record.status === 'playback-not-verified'
        && /ready 1\)/.test(record.evidence)).length,
      firstAttemptReadyState4: report.records.filter(record => record.status === 'playback-not-verified'
        && /ready 4\)/.test(record.evidence)).length,
      slowerRetryReadyState0: report.records.filter(record => record.status === 'playback-not-verified'
        && /ready 0\)/.test(record.retryEvidence || '')).length,
    },
    permissionCauseDetermined: false,
    embeddingRestrictionCauseDetermined: false,
    unavailableMediaCauseDetermined: false,
    conclusion: 'For the 62 unverified entries the viewer URL returned HTTP 200 but nested media time did not advance in this anonymous browser run. The captured evidence cannot distinguish Drive permissions, embedding restrictions, unavailable media, browser/network behavior, or other causes. HTTP 200 and iframe load are not playback evidence.',
    sourceIdsChanged: false,
  };
  report.scope = 'Anonymous Playwright browser attempts against each existing Google Drive /view URL. Playback is confirmed only where decoded video dimensions were present and media time advanced after a player click. HTTP 200 or an outer iframe load alone never counts. Permission/API metadata and sign semantics were not inspected.';
  return report;
}

function prepareReviewSheet(entries, report) {
  const playbackById = new Map(report.records.map(record => [record.driveVideoId, record]));
  return entries.map(entry => {
    const playback = playbackById.get(entry.driveVideoId);
    return {
      gloss: entry.gloss,
      category: entry.category,
      english_aliases: (entry.aliases.en || []).join(' | '),
      video_reference: `https://drive.google.com/file/d/${entry.driveVideoId}/view`,
      drive_video_id: entry.driveVideoId,
      source_attribution_metadata: entry.driveSource,
      current_playback_status: playback.status,
      current_playback_evidence: [playback.evidence, playback.retryEvidence].filter(Boolean).join(' | '),
      reviewer_confirmation: '',
      linguistic_accuracy: '',
      context_and_meaning: '',
      corrections_required: '',
      reviewer_name_or_qualification: '',
      review_date: '',
      review_status: 'NOT_REVIEWED',
    };
  });
}

function generateArtifacts() {
  const entries = loadSignLibrary();
  const report = preparePlaybackReport(JSON.parse(fs.readFileSync(playbackPath, 'utf8')), entries);
  fs.writeFileSync(playbackPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  const playbackColumns = [
    'gloss', 'driveVideoId', 'driveSource', 'sourceUrl', 'httpStatus', 'status', 'evidence',
    'retryAttempted', 'retryEvidence', 'ownerReportedDirectPlayback', 'appEmbeddedPlayback',
    'permissionAssessment', 'embeddingRestrictionAssessment', 'resourceAvailabilityAssessment',
    'causeAssessment', 'semanticReviewStatus',
  ];
  writeCsv(playbackCsvPath, playbackColumns, report.records);

  const reviewRows = prepareReviewSheet(entries, report);
  writeCsv(reviewSheetPath, Object.keys(reviewRows[0]), reviewRows);
  process.stdout.write(`${JSON.stringify({ investigation: report.investigation, reviewRows: reviewRows.length }, null, 2)}\n`);
}

if (require.main === module) generateArtifacts();

module.exports = { loadSignLibrary, preparePlaybackReport, prepareReviewSheet };
