const { app } = require('electron');
const path = require('path');
const fs = require('fs');

let configPath = null;

function getConfigPath() {
  if (!configPath) {
    // Write configuration to Electron's userData folder
    const userData = app.getPath('userData');
    // Ensure the directory exists (though app.getPath('userData') usually exists)
    if (!fs.existsSync(userData)) {
      fs.mkdirSync(userData, { recursive: true });
    }
    configPath = path.join(userData, 'config.json');
  }
  return configPath;
}

const defaultConfig = {
  accounts: [],
  sshConnections: [],
  settings: {
    theme: 'dark',
    defaultBackupDir: path.join(app.getPath('documents'), 'MailMonkeyBackups'),
    sshEnabled: false,
    activeSshConnection: null
  }
};

function get() {
  try {
    const p = getConfigPath();
    if (!fs.existsSync(p)) {
      fs.writeFileSync(p, JSON.stringify(defaultConfig, null, 2), 'utf-8');
      return defaultConfig;
    }
    const data = fs.readFileSync(p, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error loading config, using defaults:', error);
    return defaultConfig;
  }
}

function save(newConfig) {
  try {
    const p = getConfigPath();
    fs.writeFileSync(p, JSON.stringify(newConfig, null, 2), 'utf-8');
    return { success: true };
  } catch (error) {
    console.error('Error saving config:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  get,
  save
};
