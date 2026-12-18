import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const appUrl = (process.env.NEXO_APP_URL || 'https://nexoerp.asia/?app=1').trim();
const appVersion = (process.env.NEXO_APP_VERSION || '2.6.0').trim();
const appName = (process.env.NEXO_APP_NAME || 'NEXO ERP').trim();
const outPath =
  process.env.NEXO_PROFILE_OUT ||
  path.resolve(__dirname, '..', 'dist-ios', `NEXO-ERP-${appVersion}-iOS-Profile.mobileconfig`);

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const iconCandidates = [
  path.resolve(__dirname, '..', '..', '..', 'public', 'apple-touch-icon.png'),
  path.resolve(__dirname, '..', '..', '..', 'public', 'pwa-192x192.png'),
  path.resolve(__dirname, '..', '..', '..', 'public', 'pwa-512x512.png'),
];

let iconBase64 = '';
for (const candidate of iconCandidates) {
  if (fs.existsSync(candidate)) {
    iconBase64 = fs.readFileSync(candidate).toString('base64');
    break;
  }
}

const rootUuid = crypto.randomUUID().toUpperCase();
const clipUuid = crypto.randomUUID().toUpperCase();
const iconBlock = iconBase64 ? `      <key>Icon</key>\n      <data>${iconBase64}</data>\n` : '';

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
${iconBlock}      <key>IgnoreManifestScope</key>
      <false/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>${escapeXml(appName)}</string>
      <key>PayloadDescription</key>
      <string>Cai dat ung dung ${escapeXml(appName)} v${escapeXml(appVersion)} toan man hinh tren iPhone / iPad</string>
      <key>PayloadDisplayName</key>
      <string>${escapeXml(appName)} Web Clip</string>
      <key>PayloadIdentifier</key>
      <string>asia.nexoerp.app.webclip.${clipUuid}</string>
      <key>PayloadOrganization</key>
      <string>NEXO ERP</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>${clipUuid}</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${escapeXml(appUrl)}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Ho so cai dat ung dung ${escapeXml(appName)} v${escapeXml(appVersion)} cho iOS / iPadOS</string>
  <key>PayloadDisplayName</key>
  <string>${escapeXml(appName)} (iOS)</string>
  <key>PayloadIdentifier</key>
  <string>asia.nexoerp.app.profile.${rootUuid}</string>
  <key>PayloadOrganization</key>
  <string>NEXO ERP</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>${rootUuid}</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, xml, 'utf8');
console.log(`Generated iOS configuration profile: ${outPath} (${xml.length} bytes)`);
