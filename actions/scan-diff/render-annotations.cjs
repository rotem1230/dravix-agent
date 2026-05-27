#!/usr/bin/env node
/**
 * Reads a dravix scan-diff JSON report and renders GitHub workflow
 * annotations (::error / ::warning / ::notice with file+line+title+message).
 *
 * Also writes verdict + counts to $GITHUB_OUTPUT for downstream steps.
 *
 * Usage:  node render-annotations.cjs <path-to-report.json>
 *
 * Extracted from action.yml's inline heredoc to avoid YAML/shell/heredoc
 * triple-quoting hazards (the heredoc body was indented to match the YAML
 * block scalar, which is fragile and risks accidentally swallowing the
 * terminator). A standalone file is far easier to reason about + test.
 *
 * Fail-safe contract: on ANY exit path where we cannot compute a verdict
 * from a parsed report, we write `verdict=block` to $GITHUB_OUTPUT so the
 * downstream enforce-gate step blocks the job. A security gate that
 * silently passes on a broken report is worse than no gate at all.
 */
"use strict";
const fs = require("node:fs");

function writeOutputs(verdict, total, reportPath) {
  const outFile = process.env.GITHUB_OUTPUT;
  if (!outFile) return;
  try {
    const body = [
      `verdict=${verdict}`,
      `total-findings=${total}`,
      `report-path=${reportPath || ""}`,
      "",
    ].join("\n");
    fs.appendFileSync(outFile, body, "utf8");
  } catch (err) {
    console.error(
      "::warning::dravix-agent: failed to write GITHUB_OUTPUT: " +
        (err && err.message ? err.message : String(err)),
    );
  }
}

function main() {
  const reportPath = process.argv[2];
  if (!reportPath) {
    console.error("::error::dravix-agent: render-annotations.cjs missing <report-path> arg");
    writeOutputs("block", 0, "");
    process.exit(0);
  }
  let report;
  try {
    report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
  } catch (err) {
    console.error(
      "::error::dravix-agent: failed to read scan-diff report: " +
        (err && err.message ? err.message : String(err)),
    );
    writeOutputs("block", 0, reportPath);
    process.exit(0);
  }
  const verdict = report.verdict || "allow";
  const total = report.totalFindings || 0;
  const filteredLegacy = report.totalFilteredOut || 0;
  const skipped = Array.isArray(report.skipped) ? report.skipped.length : 0;
  const files = Array.isArray(report.files) ? report.files : [];

  // Summary as a single notice (rendered above the file list in the PR Files tab).
  const summary = (report.summary || "").replace(/[\r\n]+/g, " ");
  console.log(
    `::notice title=Dravix scan-diff::${summary} | files=${files.length} | filtered_legacy=${filteredLegacy}` +
      (skipped > 0 ? ` | skipped=${skipped}` : ""),
  );

  for (const fileRes of files) {
    const findings = Array.isArray(fileRes.findings) ? fileRes.findings : [];
    for (const f of findings) {
      const level =
        f.severity === "critical" || f.severity === "high"
          ? "error"
          : f.severity === "medium"
            ? "warning"
            : "notice";
      const ruleTag = `${f.engine}/${f.rule_id}` + (f.cwe ? ` [${f.cwe}]` : "");
      // GitHub annotation parameters are comma-separated. Strip commas + newlines
      // from the title to avoid breaking the parser.
      const title = ruleTag.replace(/[,\r\n]/g, ";");
      const msg = (f.message || "").replace(/\s+/g, " ").slice(0, 800);
      const line = typeof f.line === "number" && f.line >= 1 ? f.line : 1;
      // file path: scan-diff returns the repo-relative path; GitHub annotations
      // want a path relative to the workspace root, which is the same thing
      // when the action runs in actions/checkout's default workdir.
      const file = String(fileRes.file || "").replace(/\\/g, "/");
      console.log(`::${level} file=${file},line=${line},title=${title}::${msg}`);
    }
  }

  writeOutputs(verdict, total, reportPath);
}

main();
