import fs from 'fs';
import path from 'path';

const pageUrl = (process.argv[2] ?? '').trim();
if (!pageUrl) {
  console.error('Usage: node scripts/update-readme-qr.mjs <page_url>');
  process.exit(1);
}

const readmePath = path.resolve(process.cwd(), 'README.md');
const startMarker = '<!-- PAGES_QR_START -->';
const endMarker = '<!-- PAGES_QR_END -->';

const replacement = [
  startMarker,
  `**URL:** ${pageUrl}`,
  '',
  '<img src="./docs/qr.png" alt="ONE TAP BEAT QR Code" width="220" />',
  endMarker,
].join('\n');

let content = fs.existsSync(readmePath) ? fs.readFileSync(readmePath, 'utf8') : '# ONE TAP BEAT\n';

const startIdx = content.indexOf(startMarker);
const endIdx = content.indexOf(endMarker);

if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
  content =
    content.slice(0, startIdx) + replacement + content.slice(endIdx + endMarker.length);
} else {
  content = `${content.trimEnd()}\n\n## Play / QR Code\n\n${replacement}\n`;
}

fs.writeFileSync(readmePath, content, 'utf8');
console.log(`Updated README.md with ${pageUrl}`);
