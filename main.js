const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// Import backend modules
const configStore = require('./src/config');
const imapClient = require('./src/imap-client');
const backupEngine = require('./src/backup-engine');
const converters = require('./src/converters');
const sshRunner = require('./src/ssh-runner');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 1000,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'MailMonkey',
    backgroundColor: '#0f172a', // Match slate-900 CSS background
  });

  // Load index.html from renderer directory
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Open DevTools in development if needed
  // mainWindow.webContents.openDevTools();
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

// IPC Handler: Configuration management
ipcMain.handle('config:get', async () => {
  return configStore.get();
});

ipcMain.handle('config:save', async (event, newConfig) => {
  return configStore.save(newConfig);
});

ipcMain.handle('ssh:test-connection', async (event, connection) => {
  try {
    return await sshRunner.testSshConnection(connection);
  } catch (error) {
    return { success: false, error: error.message };
  }
});

function getDecoratedProfile(profile) {
  const config = configStore.get();
  if (config && config.settings && config.settings.sshEnabled && config.settings.activeSshConnection) {
    const activeNickname = config.settings.activeSshConnection;
    const conn = (config.sshConnections || []).find(c => c.nickname === activeNickname);
    if (conn) {
      return {
        ...profile,
        shellEnabled: true,
        shellHost: conn.host,
        shellPort: conn.port || 22,
        shellUser: conn.user,
        shellPass: conn.pass,
        shellKey: conn.sshKey,
        shellDir: conn.workingDirectory
      };
    }
  }
  return {
    ...profile,
    shellEnabled: false
  };
}

// IPC Handler: IMAP Operations
ipcMain.handle('imap:connect-test', async (event, profile) => {
  try {
    const decoratedProfile = getDecoratedProfile(profile);
    if (decoratedProfile.shellEnabled) {
      const sshRes = await sshRunner.testSshConnection(decoratedProfile);
      if (!sshRes.success) return sshRes;
      return await sshRunner.runAction('test-conn', decoratedProfile);
    }
    return await imapClient.testConnection(decoratedProfile);
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('imap:scan-folders', async (event, profile, onProgressChannel) => {
  try {
    const decoratedProfile = getDecoratedProfile(profile);
    const progressCallback = (folderName, current, total) => {
      if (mainWindow) {
        mainWindow.webContents.send('imap:scan-progress', { folderName, current, total });
      }
    };
    if (decoratedProfile.shellEnabled) {
      return await sshRunner.runAction('scan', decoratedProfile, {
        onProgress: (data) => {
          progressCallback(data.folderName, data.current, data.total);
        }
      });
    }
    return await imapClient.scanFolders(decoratedProfile, progressCallback);
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('imap:get-messages', async (event, profile, folderPath) => {
  try {
    const decoratedProfile = getDecoratedProfile(profile);
    if (decoratedProfile.shellEnabled) {
      return await sshRunner.runAction('get-messages', decoratedProfile, { folder: folderPath });
    }
    return await imapClient.getMessages(decoratedProfile, folderPath);
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('imap:get-message-body', async (event, profile, folderPath, uid) => {
  try {
    const decoratedProfile = getDecoratedProfile(profile);
    if (decoratedProfile.shellEnabled) {
      return await sshRunner.runAction('get-message-body', decoratedProfile, { folder: folderPath, uid });
    }
    return await imapClient.getMessageBody(decoratedProfile, folderPath, uid);
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('imap:delete-attachments', async (event, profile, folderPath, uids, attachmentIndexes, saveDir) => {
  try {
    const decoratedProfile = getDecoratedProfile(profile);
    if (decoratedProfile.shellEnabled) {
      return await sshRunner.runAction('delete-attachments', decoratedProfile, {
        folder: folderPath,
        uids,
        indexes: attachmentIndexes,
        saveDir
      });
    }
    return await imapClient.deleteAttachments(decoratedProfile, folderPath, uids, attachmentIndexes, saveDir);
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('imap:delete-messages', async (event, profile, folderPath, uids) => {
  try {
    const decoratedProfile = getDecoratedProfile(profile);
    if (decoratedProfile.shellEnabled) {
      return await sshRunner.runAction('delete-messages', decoratedProfile, { folder: folderPath, uids });
    }
    return await imapClient.deleteMessages(decoratedProfile, folderPath, uids);
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// IPC Handler: Backup & Restore
ipcMain.handle('backup:run', async (event, profile, folders, backupDir) => {
  try {
    const decoratedProfile = getDecoratedProfile(profile);
    const progressCallback = (status) => {
      if (mainWindow) {
        mainWindow.webContents.send('backup:progress', status);
      }
    };
    if (decoratedProfile.shellEnabled) {
      return await sshRunner.runAction('run-backup', decoratedProfile, {
        folders,
        backupDir,
        onProgress: progressCallback
      });
    }
    return await backupEngine.runBackup(decoratedProfile, folders, backupDir, progressCallback);
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('backup:restore', async (event, profile, targetFolder, sourceDir) => {
  try {
    const decoratedProfile = getDecoratedProfile(profile);
    const progressCallback = (status) => {
      if (mainWindow) {
        mainWindow.webContents.send('restore:progress', status);
      }
    };
    if (decoratedProfile.shellEnabled) {
      return await sshRunner.runAction('run-restore', decoratedProfile, {
        folder: targetFolder,
        sourceDir,
        onProgress: progressCallback
      });
    }
    return await backupEngine.runRestore(decoratedProfile, targetFolder, sourceDir, progressCallback);
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// IPC Handler: File / Directory Dialogs
ipcMain.handle('dialog:select-directory', async (event, title) => {
  if (process.env.NODE_ENV === 'test') {
    return '/mock/directory/path';
  }
  const result = await dialog.showOpenDialog(mainWindow, {
    title: title || 'Select Folder',
    properties: ['openDirectory', 'createDirectory']
  });
  if (result.canceled) return null;
  return result.filePaths[0];
});

ipcMain.handle('dialog:select-file', async (event, title, filters) => {
  if (process.env.NODE_ENV === 'test') {
    return '/mock/file/path.mbox';
  }
  const result = await dialog.showOpenDialog(mainWindow, {
    title: title || 'Select File',
    filters: filters || [],
    properties: ['openFile']
  });
  if (result.canceled) return null;
  return result.filePaths[0];
});

// IPC Handler: Converters
ipcMain.handle('tools:mbox-to-eml', async (event, mboxPath, outputDir) => {
  if (process.env.NODE_ENV === 'test') {
    return { success: true, count: 12 };
  }
  try {
    const progressCallback = (status) => {
      if (mainWindow) {
        mainWindow.webContents.send('converter:progress', status);
      }
    };
    return await converters.mboxToEml(mboxPath, outputDir, progressCallback);
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('tools:eml-to-mbox', async (event, emlDir, mboxOutputPath) => {
  if (process.env.NODE_ENV === 'test') {
    return { success: true, count: 24 };
  }
  try {
    const progressCallback = (status) => {
      if (mainWindow) {
        mainWindow.webContents.send('converter:progress', status);
      }
    };
    return await converters.emlToMbox(emlDir, mboxOutputPath, progressCallback);
  } catch (error) {
    return { success: false, error: error.message };
  }
});
