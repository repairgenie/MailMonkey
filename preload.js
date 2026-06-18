const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Configuration
  getConfig: () => ipcRenderer.invoke('config:get'),
  saveConfig: (config) => ipcRenderer.invoke('config:save', config),
  testSshConnection: (connection) => ipcRenderer.invoke('ssh:test-connection', connection),

  // IMAP Actions
  testConnection: (profile) => ipcRenderer.invoke('imap:connect-test', profile),
  scanFolders: (profile) => ipcRenderer.invoke('imap:scan-folders', profile),
  getMessages: (profile, folderPath) => ipcRenderer.invoke('imap:get-messages', profile, folderPath),
  getMessageBody: (profile, folderPath, uid) => ipcRenderer.invoke('imap:get-message-body', profile, folderPath, uid),
  deleteAttachments: (profile, folderPath, uids, attachmentIndexes, saveDir) => 
    ipcRenderer.invoke('imap:delete-attachments', profile, folderPath, uids, attachmentIndexes, saveDir),
  deleteMessages: (profile, folderPath, uids) => ipcRenderer.invoke('imap:delete-messages', profile, folderPath, uids),

  // Backups
  runBackup: (profile, folders, backupDir) => ipcRenderer.invoke('backup:run', profile, folders, backupDir),
  runRestore: (profile, targetFolder, sourceDir) => ipcRenderer.invoke('backup:restore', profile, targetFolder, sourceDir),

  // Dialogs
  selectDirectory: (title) => ipcRenderer.invoke('dialog:select-directory', title),
  selectFile: (title, filters) => ipcRenderer.invoke('dialog:select-file', title, filters),

  // Converters
  mboxToEml: (mboxPath, outputDir) => ipcRenderer.invoke('tools:mbox-to-eml', mboxPath, outputDir),
  emlToMbox: (emlDir, mboxOutputPath) => ipcRenderer.invoke('tools:eml-to-mbox', emlDir, mboxOutputPath),

  // Progress Listeners
  onImapScanProgress: (callback) => {
    const listener = (event, data) => callback(data);
    ipcRenderer.on('imap:scan-progress', listener);
    return () => ipcRenderer.removeListener('imap:scan-progress', listener);
  },
  onBackupProgress: (callback) => {
    const listener = (event, data) => callback(data);
    ipcRenderer.on('backup:progress', listener);
    return () => ipcRenderer.removeListener('backup:progress', listener);
  },
  onRestoreProgress: (callback) => {
    const listener = (event, data) => callback(data);
    ipcRenderer.on('restore:progress', listener);
    return () => ipcRenderer.removeListener('restore:progress', listener);
  },
  onConverterProgress: (callback) => {
    const listener = (event, data) => callback(data);
    ipcRenderer.on('converter:progress', listener);
    return () => ipcRenderer.removeListener('converter:progress', listener);
  }
});
