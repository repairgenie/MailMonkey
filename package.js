const { execSync } = require('child_process');
const os = require('os');
const fs = require('fs');
const path = require('path');

console.log('Starting MailMonkey builder...');

const platform = os.platform();
let targets = '';

if (platform === 'win32') {
  console.log('Detected Windows host OS. Building Windows binaries only (cross-compiling Linux/macOS requires Docker/WSL)...');
  targets = '--win';
} else if (platform === 'darwin') {
  console.log('Detected macOS host OS. Building macOS and Windows binaries...');
  targets = '--mac --win';
} else {
  console.log('Detected Linux host OS. Building Linux, Windows, and macOS binaries...');
  targets = '--linux --win --mac';
}

const cmd = `npx electron-builder ${targets} --config.npmRebuild=false`;
console.log(`Running: ${cmd}`);

try {
  execSync(cmd, { stdio: 'inherit' });
  console.log('electron-builder finished successfully.');
} catch (err) {
  console.error('Warning: electron-builder encountered an error or was partially successful:', err.message);
}

// Always run rename-dist.js if dist-temp exists
const tempPath = path.join(__dirname, 'dist-temp');
if (fs.existsSync(tempPath)) {
  console.log('Running rename-dist.js to organize built packages...');
  try {
    // Execute rename-dist.js directly in a separate process or require it
    // Requiring it is cleaner but let's run it to ensure the process exits cleanly
    execSync('node rename-dist.js', { stdio: 'inherit' });
  } catch (err) {
    console.error('Error during rename-dist.js execution:', err);
  }
} else {
  console.error('Error: dist-temp directory does not exist. Cannot reorganize packages.');
}
