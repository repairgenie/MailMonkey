// MailMonkey App Controller

let appState = {
  config: null,
  activeProfile: null,
  activeFolder: null,
  activeMessage: null,
  folders: [],
  messages: [],
  selectedMessages: [],
  selectedAttachments: []
};

// DOM Elements
const accountSelector = document.getElementById('account-selector');
const btnAccounts = document.getElementById('btn-accounts');
const btnSync = document.getElementById('btn-sync');
const btnBackup = document.getElementById('btn-backup');
const btnRestore = document.getElementById('btn-restore');
const btnTools = document.getElementById('btn-tools');
const folderList = document.getElementById('folder-list');
const messageList = document.getElementById('message-list');
const currentFolderTitle = document.getElementById('current-folder-title');
const btnDeleteMessages = document.getElementById('btn-delete-messages');
const checkAllMessages = document.getElementById('check-all-messages');

// Message Viewer Elements
const tabBtns = document.querySelectorAll('.tab-btn');
const tabPanels = document.querySelectorAll('.tab-panel');
const tabAttachmentsBtn = document.getElementById('tab-attachments-btn');
const metaFrom = document.getElementById('meta-from');
const metaSubject = document.getElementById('meta-subject');
const metaDate = document.getElementById('meta-date');
const msgBodyContainer = document.getElementById('msg-body-container');
const msgHeadersContainer = document.getElementById('msg-headers-container');
const attachmentList = document.getElementById('attachment-list');
const btnStripAttachments = document.getElementById('btn-strip-attachments');
const checkAllAttachments = document.getElementById('check-all-attachments');

// Status Bar Elements
const connIndicator = document.getElementById('conn-indicator');
const statusText = document.getElementById('status-text');
const quotaArea = document.getElementById('quota-area');
const quotaProgress = document.getElementById('quota-progress');
const quotaText = document.getElementById('quota-text');
const aggregateInfo = document.getElementById('aggregate-info');

// Modals
const modalBackdrop = document.getElementById('modal-backdrop');
const modalAccounts = document.getElementById('modal-accounts');
const modalBackup = document.getElementById('modal-backup');
const modalRestore = document.getElementById('modal-restore');
const modalTools = document.getElementById('modal-tools');
const modalCloseBtns = document.querySelectorAll('.modal-close-btn');

// Account Form Elements
const profileForm = document.getElementById('profile-form');
const profilesListContainer = document.getElementById('profiles-list-container');
const btnAddProfile = document.getElementById('btn-add-profile');
const profileIdInput = document.getElementById('profile-id');
const profNameInput = document.getElementById('prof-name');
const profHostInput = document.getElementById('prof-host');
const profPortInput = document.getElementById('prof-port');
const profSecuritySelect = document.getElementById('prof-security');
const profBoundaryInput = document.getElementById('prof-boundary');
const profUserInput = document.getElementById('prof-user');
const profPassInput = document.getElementById('prof-pass');
const btnTestConn = document.getElementById('btn-test-conn');
const btnSaveProfile = document.getElementById('btn-save-profile');

// Global SSH Connection Manager Elements
const sshModeCheckbox = document.getElementById('ssh-mode-checkbox');
const sshConnectionSelector = document.getElementById('ssh-connection-selector');
const btnManageSsh = document.getElementById('btn-manage-ssh');
const modalSsh = document.getElementById('modal-ssh');
const sshForm = document.getElementById('ssh-form');
const sshListContainer = document.getElementById('ssh-list-container');
const btnAddSsh = document.getElementById('btn-add-ssh');
const sshIdInput = document.getElementById('ssh-id');
const sshNicknameInput = document.getElementById('ssh-nickname');
const sshHostInput = document.getElementById('ssh-host');
const sshPortInput = document.getElementById('ssh-port');
const sshUserInput = document.getElementById('ssh-user');
const sshPassInput = document.getElementById('ssh-pass');
const sshKeyInput = document.getElementById('ssh-key');
const sshDirInput = document.getElementById('ssh-dir');
const btnTestSsh = document.getElementById('btn-test-ssh');
const btnSaveSsh = document.getElementById('btn-save-ssh');

// Backup Form Elements
const backupFoldersCheckboxes = document.getElementById('backup-folders-checkboxes');
const backupDirInput = document.getElementById('backup-dir-input');
const btnBrowseBackup = document.getElementById('btn-browse-backup');
const btnRunBackupExecute = document.getElementById('btn-run-backup-execute');
const backupProgressSection = document.getElementById('backup-progress-section');
const backupProgressLabel = document.getElementById('backup-progress-label');
const backupProgressBar = document.getElementById('backup-progress-bar');

// Restore Form Elements
const restoreTargetFolder = document.getElementById('restore-target-folder');
const restoreSourceDir = document.getElementById('restore-source-dir');
const btnBrowseRestore = document.getElementById('btn-browse-restore');
const btnRunRestoreExecute = document.getElementById('btn-run-restore-execute');
const restoreProgressSection = document.getElementById('restore-progress-section');
const restoreProgressLabel = document.getElementById('restore-progress-label');
const restoreProgressBar = document.getElementById('restore-progress-bar');

// Tools Elements
const subtabBtns = document.querySelectorAll('.tab-sub-btn');
const subtabPanels = document.querySelectorAll('.subtab-panel');
const toolMboxSource = document.getElementById('tool-mbox-source');
const btnBrowseMbox = document.getElementById('btn-browse-mbox');
const toolEmlOutput = document.getElementById('tool-eml-output');
const btnBrowseEmlOut = document.getElementById('btn-browse-eml-out');
const btnRunMboxConvert = document.getElementById('btn-run-mbox-convert');

const toolEmlSource = document.getElementById('tool-eml-source');
const btnBrowseEmlSrc = document.getElementById('btn-browse-eml-src');
const toolMboxOutput = document.getElementById('tool-mbox-output');
const btnBrowseMboxOut = document.getElementById('btn-browse-mbox-out');
const btnRunEmlConvert = document.getElementById('btn-run-eml-convert');
const converterProgressSection = document.getElementById('converter-progress-section');
const converterProgressLabel = document.getElementById('converter-progress-label');

// Initialize App
async function init() {
  setupEventListeners();
  setupProgressListeners();
  
  // Load configuration
  appState.config = await window.api.getConfig();
  
  if (!appState.config.settings) {
    appState.config.settings = { theme: 'dark', defaultBackupDir: '' };
  }
  if (!appState.config.sshConnections) {
    appState.config.sshConnections = [];
  }
  
  sshModeCheckbox.checked = !!appState.config.settings.sshEnabled;
  
  updateAccountSelector();
  updateSshConnectionSelector();
  
  if (appState.config.settings.activeSshConnection) {
    sshConnectionSelector.value = appState.config.settings.activeSshConnection;
  }
  
  syncSshControlsState();
}

// Update SSH Connection Selector Dropdown
function updateSshConnectionSelector() {
  sshConnectionSelector.innerHTML = '<option value="">-- Select SSH Connection --</option>';
  if (appState.config && appState.config.sshConnections) {
    appState.config.sshConnections.forEach(conn => {
      const option = document.createElement('option');
      option.value = conn.nickname;
      option.textContent = conn.nickname;
      sshConnectionSelector.appendChild(option);
    });
  }
}

// Sync SSH inputs enable/disable state
function syncSshControlsState() {
  const isEnabled = sshModeCheckbox.checked;
  sshConnectionSelector.disabled = !isEnabled;
  btnManageSsh.disabled = !isEnabled;
}

// Formatting helpers
function formatBytes(bytes) {
  if (bytes === 0 || isNaN(bytes)) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Update Account Profile Dropdown
function updateAccountSelector() {
  accountSelector.innerHTML = '<option value="">-- Select Account Profile --</option>';
  if (appState.config && appState.config.accounts) {
    appState.config.accounts.forEach(account => {
      const option = document.createElement('option');
      option.value = account.id;
      option.textContent = account.name;
      accountSelector.appendChild(option);
    });
  }
}

// Connections dot helpers
function setConnIndicator(state, label) {
  connIndicator.className = `dot ${state}`;
  statusText.textContent = label;
}

// Progress Bar Listeners
function setupProgressListeners() {
  // IMAP scanning progress
  window.api.onImapScanProgress(({ folderName, current, total }) => {
    setConnIndicator('syncing', `Scanning folder ${current}/${total}: ${folderName}`);
  });

  // Backup progress
  window.api.onBackupProgress(({ folder, current, total, message }) => {
    backupProgressSection.classList.remove('hidden');
    backupProgressLabel.textContent = `[${folder}] ${message}`;
    if (total > 0) {
      const percentage = (current / total) * 100;
      backupProgressBar.style.width = `${percentage}%`;
    } else {
      backupProgressBar.style.width = '0%';
    }
  });

  // Restore progress
  window.api.onRestoreProgress(({ current, total, message }) => {
    restoreProgressSection.classList.remove('hidden');
    restoreProgressLabel.textContent = message;
    if (total > 0) {
      const percentage = (current / total) * 100;
      restoreProgressBar.style.width = `${percentage}%`;
    } else {
      restoreProgressBar.style.width = '0%';
    }
  });

  // Converter progress
  window.api.onConverterProgress(({ message }) => {
    converterProgressSection.classList.remove('hidden');
    converterProgressLabel.textContent = message;
  });
}

// Setup Event Listeners
function setupEventListeners() {
  // Profile selection
  accountSelector.addEventListener('change', async (e) => {
    const profileId = e.target.value;
    if (!profileId) {
      appState.activeProfile = null;
      resetAppView();
      return;
    }
    appState.activeProfile = appState.config.accounts.find(a => a.id === profileId);
    setConnIndicator('connected', `Loaded profile "${appState.activeProfile.name}"`);
    
    // Clear list but keep layout
    folderList.innerHTML = '<tr><td colspan="4" class="empty-state">Click "Check Size" to fetch folders.</td></tr>';
  });

  // Check Size (Fetch folders sizes)
  btnSync.addEventListener('click', async () => {
    if (!appState.activeProfile) {
      alert('Please select an account profile first.');
      return;
    }
    
    setConnIndicator('syncing', 'Connecting to server...');
    btnSync.disabled = true;
    
    const result = await window.api.scanFolders(appState.activeProfile);
    btnSync.disabled = false;
    
    if (result.success) {
      setConnIndicator('connected', 'Mailbox hierarchy parsed successfully.');
      appState.folders = result.folders;
      renderFoldersTree(result.folders);
      renderQuota(result.quota);
      updateAggregateStatusBar(result.folders);
    } else {
      setConnIndicator('disconnected', 'Failed to connect.');
      alert('Connection failed: ' + result.error);
    }
  });

  // Profile forms and editor dialog
  btnAccounts.addEventListener('click', () => {
    openModal(modalAccounts);
    renderProfilesList();
    resetProfileForm();
  });

  // Modal close trigger bindings
  modalCloseBtns.forEach(btn => {
    btn.addEventListener('click', closeModal);
  });
  modalBackdrop.addEventListener('click', closeModal);

  // Profile Form submissions
  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = profileIdInput.value || 'prof_' + Date.now();
    const newProfile = {
      id,
      name: profNameInput.value,
      host: profHostInput.value,
      port: profPortInput.value,
      security: profSecuritySelect.value,
      boundary: profBoundaryInput.value ? parseInt(profBoundaryInput.value, 10) : null,
      user: profUserInput.value,
      password: profPassInput.value
    };

    if (!appState.config.accounts) appState.config.accounts = [];
    
    const index = appState.config.accounts.findIndex(a => a.id === id);
    if (index >= 0) {
      appState.config.accounts[index] = newProfile;
    } else {
      appState.config.accounts.push(newProfile);
    }

    const saveRes = await window.api.saveConfig(appState.config);
    if (saveRes.success) {
      updateAccountSelector();
      renderProfilesList();
      resetProfileForm();
      alert('Profile saved.');
    } else {
      alert('Error saving profile: ' + saveRes.error);
    }
  });

  // Profile test connection button
  btnTestConn.addEventListener('click', async () => {
    const testProfile = {
      host: profHostInput.value,
      port: profPortInput.value,
      security: profSecuritySelect.value,
      user: profUserInput.value,
      password: profPassInput.value
    };
    
    btnTestConn.disabled = true;
    btnTestConn.textContent = 'Testing...';
    
    const result = await window.api.testConnection(testProfile);
    
    btnTestConn.disabled = false;
    btnTestConn.textContent = 'Test Connection';

    if (result.success) {
      alert('Connection test successful!');
      btnSaveProfile.disabled = false;
    } else {
      alert('Connection test failed:\n' + result.error);
    }
  });

  // Form input changes require re-testing connection before saving
  const inputsToValidate = [
    profHostInput, profPortInput, profSecuritySelect, profUserInput, profPassInput
  ];
  inputsToValidate.forEach(input => {
    input.addEventListener('input', () => {
      btnSaveProfile.disabled = true;
    });
  });

  // Handle SSH Mode Toggle
  sshModeCheckbox.addEventListener('change', async () => {
    syncSshControlsState();
    appState.config.settings.sshEnabled = sshModeCheckbox.checked;
    await window.api.saveConfig(appState.config);
  });

  // Handle SSH Connection Selection
  sshConnectionSelector.addEventListener('change', async (e) => {
    appState.config.settings.activeSshConnection = e.target.value;
    await window.api.saveConfig(appState.config);
  });

  // Open SSH Modal
  btnManageSsh.addEventListener('click', () => {
    openModal(modalSsh);
    renderSshList();
    resetSshForm();
  });

  // Add SSH Connection button
  btnAddSsh.addEventListener('click', () => {
    resetSshForm();
  });

  // SSH Form submission
  sshForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = sshIdInput.value || 'ssh_' + Date.now();
    const nickname = sshNicknameInput.value.trim();

    // Check if nickname already exists (excluding the current one being edited)
    const existingIndex = appState.config.sshConnections.findIndex(c => c.nickname.toLowerCase() === nickname.toLowerCase() && c.id !== id);
    if (existingIndex >= 0) {
      alert(`An SSH connection with nickname "${nickname}" already exists.`);
      return;
    }

    const newConnection = {
      id,
      nickname,
      host: sshHostInput.value.trim(),
      port: parseInt(sshPortInput.value, 10) || 22,
      user: sshUserInput.value.trim(),
      pass: sshPassInput.value,
      sshKey: sshKeyInput.value,
      workingDirectory: sshDirInput.value.trim()
    };

    const index = appState.config.sshConnections.findIndex(c => c.id === id);
    if (index >= 0) {
      appState.config.sshConnections[index] = newConnection;
    } else {
      appState.config.sshConnections.push(newConnection);
    }

    const saveRes = await window.api.saveConfig(appState.config);
    if (saveRes.success) {
      updateSshConnectionSelector();
      renderSshList();
      resetSshForm();
      alert('SSH Connection saved.');
    } else {
      alert('Error saving SSH connection: ' + saveRes.error);
    }
  });

  // SSH test connection button
  btnTestSsh.addEventListener('click', async () => {
    const testConnection = {
      host: sshHostInput.value.trim(),
      port: parseInt(sshPortInput.value, 10) || 22,
      user: sshUserInput.value.trim(),
      shellPass: sshPassInput.value,
      shellKey: sshKeyInput.value,
      workingDirectory: sshDirInput.value.trim()
    };

    btnTestSsh.disabled = true;
    btnTestSsh.textContent = 'Testing...';

    const result = await window.api.testSshConnection(testConnection);

    btnTestSsh.disabled = false;
    btnTestSsh.textContent = 'Test Connection';

    if (result.success) {
      alert('SSH connection test successful!');
      btnSaveSsh.disabled = false;
    } else {
      alert('SSH connection test failed:\n' + result.error);
    }
  });

  // SSH inputs require retesting before save
  const sshInputsToValidate = [
    sshNicknameInput, sshHostInput, sshPortInput, sshUserInput, sshPassInput, sshKeyInput, sshDirInput
  ];
  sshInputsToValidate.forEach(input => {
    input.addEventListener('input', () => {
      btnSaveSsh.disabled = true;
    });
  });

  // Backup trigger buttons
  btnBackup.addEventListener('click', () => {
    if (!appState.activeProfile) {
      alert('Select an account profile first.');
      return;
    }
    openModal(modalBackup);
    renderBackupFoldersCheckboxes();
    backupProgressSection.classList.add('hidden');
    backupProgressBar.style.width = '0%';
  });

  btnBrowseBackup.addEventListener('click', async () => {
    const folder = await window.api.selectDirectory('Choose Backup Destination Folder');
    if (folder) {
      backupDirInput.value = folder;
      checkBackupReady();
    }
  });

  btnRunBackupExecute.addEventListener('click', async () => {
    const selectedCheckboxes = document.querySelectorAll('.backup-folder-check:checked');
    const foldersToBackup = Array.from(selectedCheckboxes).map(cb => {
      return appState.folders.find(f => f.path === cb.value);
    });

    if (foldersToBackup.length === 0) {
      alert('Please select at least one folder to backup.');
      return;
    }

    btnRunBackupExecute.disabled = true;
    const backupDir = backupDirInput.value;

    setConnIndicator('syncing', 'Backup running...');
    const result = await window.api.runBackup(appState.activeProfile, foldersToBackup, backupDir);
    btnRunBackupExecute.disabled = false;

    if (result.success) {
      alert('Backup completed successfully.');
      closeModal();
      setConnIndicator('connected', 'Backup complete.');
    } else {
      alert('Backup failed: ' + result.error);
      setConnIndicator('connected', 'Backup failed.');
    }
  });

  // Restore trigger buttons
  btnRestore.addEventListener('click', () => {
    if (!appState.activeProfile) {
      alert('Select an active account profile first.');
      return;
    }
    if (!appState.activeFolder) {
      alert('Please select a target destination folder in the tree first.');
      return;
    }
    openModal(modalRestore);
    restoreTargetFolder.value = appState.activeFolder.path;
    restoreProgressSection.classList.add('hidden');
    restoreProgressBar.style.width = '0%';
    restoreSourceDir.value = '';
    btnRunRestoreExecute.disabled = true;
  });

  btnBrowseRestore.addEventListener('click', async () => {
    const folder = await window.api.selectDirectory('Select Folder containing EMLs to upload');
    if (folder) {
      restoreSourceDir.value = folder;
      btnRunRestoreExecute.disabled = false;
    }
  });

  btnRunRestoreExecute.addEventListener('click', async () => {
    btnRunRestoreExecute.disabled = true;
    setConnIndicator('syncing', 'Uploading EML files...');
    
    const result = await window.api.runRestore(
      appState.activeProfile, 
      appState.activeFolder.path, 
      restoreSourceDir.value
    );
    btnRunRestoreExecute.disabled = false;

    if (result.success) {
      alert('Restoration complete!');
      closeModal();
      setConnIndicator('connected', 'Restoration complete.');
      // Refresh folder message list
      loadFolderMessages(appState.activeFolder.path);
    } else {
      alert('Restore failed: ' + result.error);
      setConnIndicator('connected', 'Restore failed.');
    }
  });

  // Format Tools Modal
  btnTools.addEventListener('click', () => {
    openModal(modalTools);
    converterProgressSection.classList.add('hidden');
  });

  // Tab navigation for Tools
  subtabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      subtabBtns.forEach(b => b.classList.remove('active'));
      subtabPanels.forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.subtab).classList.add('active');
    });
  });

  // Mbox to Eml file selectors
  btnBrowseMbox.addEventListener('click', async () => {
    const file = await window.api.selectFile('Select Unix mbox Archive', [{ name: 'Mailbox Archive', extensions: ['mbox', 'mbx'] }]);
    if (file) {
      toolMboxSource.value = file;
      checkMboxReady();
    }
  });

  btnBrowseEmlOut.addEventListener('click', async () => {
    const folder = await window.api.selectDirectory('Choose Folder to write EML files');
    if (folder) {
      toolEmlOutput.value = folder;
      checkMboxReady();
    }
  });

  btnRunMboxConvert.addEventListener('click', async () => {
    btnRunMboxConvert.disabled = true;
    converterProgressSection.classList.remove('hidden');
    converterProgressLabel.textContent = 'Analyzing mbox...';

    const result = await window.api.mboxToEml(toolMboxSource.value, toolEmlOutput.value);
    btnRunMboxConvert.disabled = false;

    if (result.success) {
      alert(`Extraction complete. Extracted ${result.count} email files.`);
    } else {
      alert('Extraction failed: ' + result.error);
    }
  });

  // Eml to Mbox file selectors
  btnBrowseEmlSrc.addEventListener('click', async () => {
    const folder = await window.api.selectDirectory('Select Folder containing EMLs');
    if (folder) {
      toolEmlSource.value = folder;
      checkEmlReady();
    }
  });

  btnBrowseMboxOut.addEventListener('click', async () => {
    const file = await window.api.selectFile('Choose Target mbox File Destination', []);
    if (file) {
      toolMboxOutput.value = file;
      checkEmlReady();
    }
  });

  btnRunEmlConvert.addEventListener('click', async () => {
    btnRunEmlConvert.disabled = true;
    converterProgressSection.classList.remove('hidden');
    converterProgressLabel.textContent = 'Consolidating EMLs...';

    const result = await window.api.emlToMbox(toolEmlSource.value, toolMboxOutput.value);
    btnRunEmlConvert.disabled = false;

    if (result.success) {
      alert(`Pack complete. Compiled ${result.count} emails into mbox file.`);
    } else {
      alert('Compilation failed: ' + result.error);
    }
  });

  // Message Checkbox Bulk Selection
  checkAllMessages.addEventListener('change', (e) => {
    const checkBoxes = document.querySelectorAll('.msg-check');
    appState.selectedMessages = [];
    checkBoxes.forEach(cb => {
      cb.checked = e.target.checked;
      if (e.target.checked) {
        appState.selectedMessages.push(parseInt(cb.dataset.uid, 10));
      }
    });
    toggleMsgActions();
  });

  // Delete Messages trigger
  btnDeleteMessages.addEventListener('click', async () => {
    if (appState.selectedMessages.length === 0) return;
    const confirmText = `Are you sure you want to permanently delete the ${appState.selectedMessages.length} selected message(s) from the server? This cannot be undone.`;
    if (!confirm(confirmText)) return;

    btnDeleteMessages.disabled = true;
    setConnIndicator('syncing', 'Deleting messages...');
    
    const result = await window.api.deleteMessages(
      appState.activeProfile, 
      appState.activeFolder.path, 
      appState.selectedMessages
    );
    btnDeleteMessages.disabled = false;

    if (result.success) {
      alert('Messages deleted.');
      appState.selectedMessages = [];
      checkAllMessages.checked = false;
      // Refresh
      loadFolderMessages(appState.activeFolder.path);
      // Re-scan folder sizes (Check Size) to keep UI consistent
      btnSync.click();
    } else {
      alert('Delete failed: ' + result.error);
    }
  });

  // Message Viewer Tabs Controller
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      tabPanels.forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });

  // Attachment selective strip checkboxes
  checkAllAttachments.addEventListener('change', (e) => {
    const checkBoxes = document.querySelectorAll('.att-check');
    appState.selectedAttachments = [];
    checkBoxes.forEach(cb => {
      cb.checked = e.target.checked;
      if (e.target.checked) {
        appState.selectedAttachments.push(parseInt(cb.dataset.index, 10));
      }
    });
    btnStripAttachments.disabled = appState.selectedAttachments.length === 0;
  });

  // Strip Selected Attachments
  btnStripAttachments.addEventListener('click', async () => {
    if (appState.selectedAttachments.length === 0 || !appState.activeMessage) return;
    
    const saveConfirm = confirm('Do you want to download and save the stripped attachments locally before deleting them from the server?');
    let saveDir = null;
    if (saveConfirm) {
      saveDir = await window.api.selectDirectory('Choose Folder to Save Stripped Attachments');
      if (!saveDir) return; // Cancelled
    }

    btnStripAttachments.disabled = true;
    setConnIndicator('syncing', 'Stripping attachments on server...');

    const result = await window.api.deleteAttachments(
      appState.activeProfile,
      appState.activeFolder.path,
      [appState.activeMessage.uid],
      appState.selectedAttachments,
      saveDir
    );

    if (result.success) {
      alert('Attachments successfully stripped from the message.');
      appState.selectedAttachments = [];
      checkAllAttachments.checked = false;
      // Refresh current email preview
      loadMessageBody(appState.activeMessage.uid);
      // Refresh message list (to show updated email size)
      loadFolderMessages(appState.activeFolder.path);
      // Refresh folder hierarchy sizes
      btnSync.click();
    } else {
      alert('Stripping failed: ' + result.error);
      btnStripAttachments.disabled = false;
    }
  });
}

// Render Folder Tree
function renderFoldersTree(folders) {
  if (folders.length === 0) {
    folderList.innerHTML = '<tr><td colspan="4" class="empty-state">No folders found on server.</td></tr>';
    return;
  }

  folderList.innerHTML = '';
  folders.forEach(f => {
    // Determine depth
    const depth = f.path.split(f.delimiter).length - 1;
    const tr = document.createElement('tr');
    
    // Check threshold warning (custom warning sizes in profile)
    const boundaryMb = appState.activeProfile.boundary;
    if (boundaryMb) {
      const boundaryBytes = boundaryMb * 1024 * 1024;
      if (f.sizeBytes > boundaryBytes) {
        tr.className = 'threshold-danger';
      } else if (f.sizeBytes > boundaryBytes * 0.7) {
        tr.className = 'threshold-warning';
      }
    }

    tr.dataset.path = f.path;

    // Indented folder naming
    const nameTd = document.createElement('td');
    nameTd.className = `folder-depth-${Math.min(depth, 3)}`;
    nameTd.innerHTML = `📁 ${f.name}`;
    
    const sizeTd = document.createElement('td');
    sizeTd.className = 'col-num';
    sizeTd.textContent = formatBytes(f.sizeBytes);
    
    const msgsTd = document.createElement('td');
    msgsTd.className = 'col-num';
    msgsTd.textContent = f.messageCount;
    
    const unreadTd = document.createElement('td');
    unreadTd.className = 'col-num';
    if (f.unreadCount > 0) {
      unreadTd.innerHTML = `<span class="flag-unread">${f.unreadCount}</span>`;
    } else {
      unreadTd.textContent = '0';
    }

    tr.appendChild(nameTd);
    tr.appendChild(sizeTd);
    tr.appendChild(msgsTd);
    tr.appendChild(unreadTd);

    // Row selection and message list loads
    tr.addEventListener('click', () => {
      document.querySelectorAll('#folder-list tr').forEach(r => r.classList.remove('selected'));
      tr.classList.add('selected');
      appState.activeFolder = f;
      loadFolderMessages(f.path);
    });

    folderList.appendChild(tr);
  });
}

// Render Mail server Quota
function renderQuota(quota) {
  if (quota && quota.limit > 0) {
    quotaArea.classList.remove('hidden');
    const percentage = (quota.used / quota.limit) * 100;
    quotaProgress.style.width = `${percentage}%`;
    
    // Change progress bar color based on usage
    if (percentage > 85) {
      quotaProgress.style.backgroundColor = 'var(--rose-500)';
    } else if (percentage > 70) {
      quotaProgress.style.backgroundColor = 'var(--amber-500)';
    } else {
      quotaProgress.style.backgroundColor = 'var(--cyan-500)';
    }

    quotaText.textContent = `${formatBytes(quota.used)} / ${formatBytes(quota.limit)} (${percentage.toFixed(1)}%)`;
  } else {
    quotaArea.classList.add('hidden');
  }
}

// Update Bottom Status Aggregates
function updateAggregateStatusBar(folders) {
  let totalFolders = folders.length;
  let totalMsgs = 0;
  let totalBytes = 0;

  folders.forEach(f => {
    totalMsgs += f.messageCount;
    totalBytes += f.sizeBytes;
  });

  aggregateInfo.textContent = `${totalFolders} Folders | ${totalMsgs} Messages | ${formatBytes(totalBytes)}`;
}

// Load folder message headers list
async function loadFolderMessages(folderPath) {
  currentFolderTitle.textContent = `Messages in: ${folderPath}`;
  messageList.innerHTML = '<tr><td colspan="6" class="empty-state">Loading messages...</td></tr>';
  
  checkAllMessages.checked = false;
  appState.selectedMessages = [];
  toggleMsgActions();

  setConnIndicator('syncing', `Fetching messages from ${folderPath}...`);
  const result = await window.api.getMessages(appState.activeProfile, folderPath);
  
  if (result.success) {
    setConnIndicator('connected', `Loaded ${result.messages.length} messages`);
    appState.messages = result.messages;
    renderMessagesList(result.messages);
  } else {
    setConnIndicator('disconnected', 'Failed to fetch messages.');
    messageList.innerHTML = `<tr><td colspan="6" class="empty-state error-text">Error: ${result.error}</td></tr>`;
  }
}

// Render folder messages grid
function renderMessagesList(messages) {
  if (messages.length === 0) {
    messageList.innerHTML = '<tr><td colspan="6" class="empty-state">Folder is empty.</td></tr>';
    return;
  }

  // Sort messages descending by UID (newest on top)
  messages.sort((a, b) => b.uid - a.uid);

  messageList.innerHTML = '';
  messages.forEach(msg => {
    const tr = document.createElement('tr');
    tr.dataset.uid = msg.uid;

    const chkTd = document.createElement('td');
    chkTd.className = 'col-check';
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.className = 'msg-check';
    chk.dataset.uid = msg.uid;
    chk.addEventListener('change', (e) => {
      e.stopPropagation(); // avoid row click trigger
      if (chk.checked) {
        appState.selectedMessages.push(msg.uid);
      } else {
        appState.selectedMessages = appState.selectedMessages.filter(uid => uid !== msg.uid);
      }
      toggleMsgActions();
    });
    chkTd.appendChild(chk);

    const subTd = document.createElement('td');
    subTd.textContent = msg.envelope.subject;
    subTd.style.maxWidth = '250px';

    const fromTd = document.createElement('td');
    const sender = msg.envelope.from[0];
    fromTd.textContent = sender ? (sender.name || sender.address) : '(No Sender)';
    fromTd.style.maxWidth = '150px';

    const dateTd = document.createElement('td');
    dateTd.className = 'col-date';
    dateTd.textContent = msg.internalDate ? new Date(msg.internalDate).toLocaleString() : '';

    const sizeTd = document.createElement('td');
    sizeTd.className = 'col-num';
    sizeTd.textContent = formatBytes(msg.size);

    const flagsTd = document.createElement('td');
    flagsTd.className = 'col-flags';
    
    const isUnread = !msg.flags.includes('\\Seen');
    const isFlagged = msg.flags.includes('\\Flagged');
    const isDeleted = msg.flags.includes('\\Deleted');

    if (isUnread) tr.style.fontWeight = 'bold';

    flagsTd.innerHTML = `
      <span class="flag-icon ${isUnread ? 'active' : ''}" title="Unread">✉️</span>
      <span class="flag-icon ${isFlagged ? 'active' : ''}" title="Flagged">⭐</span>
      <span class="flag-icon ${isDeleted ? 'active' : ''}" title="Marked for deletion">🗑️</span>
    `;

    tr.appendChild(chkTd);
    tr.appendChild(subTd);
    tr.appendChild(fromTd);
    tr.appendChild(dateTd);
    tr.appendChild(sizeTd);
    tr.appendChild(flagsTd);

    // Row selection - Single click
    tr.addEventListener('click', () => {
      document.querySelectorAll('#message-list tr').forEach(r => r.classList.remove('selected'));
      tr.classList.add('selected');
    });

    // Message viewer - Double click
    tr.addEventListener('dblclick', () => {
      loadMessageBody(msg.uid);
    });

    messageList.appendChild(tr);
  });
}

function toggleMsgActions() {
  btnDeleteMessages.disabled = appState.selectedMessages.length === 0;
  btnDeleteMessages.textContent = `Delete Messages (${appState.selectedMessages.length})`;
}

// Load message body & attachments info
async function loadMessageBody(uid) {
  msgBodyContainer.innerHTML = '<div class="empty-state">Loading message content...</div>';
  msgHeadersContainer.textContent = 'Loading headers...';
  tabAttachmentsBtn.textContent = 'Attachments (0)';
  attachmentList.innerHTML = '<tr><td colspan="4" class="empty-state">Loading attachments...</td></tr>';
  btnStripAttachments.disabled = true;
  checkAllAttachments.checked = false;
  appState.selectedAttachments = [];

  setConnIndicator('syncing', `Downloading email UID ${uid}...`);
  const result = await window.api.getMessageBody(appState.activeProfile, appState.activeFolder.path, uid);

  if (result.success) {
    setConnIndicator('connected', `Loaded email UID ${uid}`);
    appState.activeMessage = result.message;
    
    // Render details
    metaFrom.textContent = result.message.from;
    metaSubject.textContent = result.message.subject;
    metaDate.textContent = result.message.date ? new Date(result.message.date).toLocaleString() : '';

    // Render body body html or plain text
    if (result.message.html) {
      // Load body securely using iframe sandbox
      const iframe = document.createElement('iframe');
      msgBodyContainer.innerHTML = '';
      msgBodyContainer.appendChild(iframe);
      // Write content directly to iframe document
      iframe.contentWindow.document.open();
      iframe.contentWindow.document.write(result.message.html);
      iframe.contentWindow.document.close();
    } else {
      msgBodyContainer.innerHTML = `<pre style="white-space: pre-wrap; font-family: var(--font-primary); font-size:13px;">${result.message.text || '(No body text)'}</pre>`;
    }

    // Render headers
    msgHeadersContainer.textContent = result.message.headers;

    // Render attachments
    renderAttachmentsList(result.message.attachments);
  } else {
    setConnIndicator('disconnected', 'Failed to download message.');
    msgBodyContainer.innerHTML = `<div class="empty-state error-text">Download failed: ${result.error}</div>`;
  }
}

// Render attachment lists
function renderAttachmentsList(attachments) {
  tabAttachmentsBtn.textContent = `Attachments (${attachments.length})`;
  
  if (attachments.length === 0) {
    attachmentList.innerHTML = '<tr><td colspan="4" class="empty-state">No attachments in this email.</td></tr>';
    return;
  }

  attachmentList.innerHTML = '';
  attachments.forEach(att => {
    const tr = document.createElement('tr');

    const chkTd = document.createElement('td');
    chkTd.className = 'col-check';
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.className = 'att-check';
    chk.dataset.index = att.index;
    chk.addEventListener('change', () => {
      if (chk.checked) {
        appState.selectedAttachments.push(att.index);
      } else {
        appState.selectedAttachments = appState.selectedAttachments.filter(i => i !== att.index);
      }
      btnStripAttachments.disabled = appState.selectedAttachments.length === 0;
    });
    chkTd.appendChild(chk);

    const nameTd = document.createElement('td');
    nameTd.textContent = att.filename;
    nameTd.style.fontWeight = '500';

    const typeTd = document.createElement('td');
    typeTd.textContent = att.contentType;

    const sizeTd = document.createElement('td');
    sizeTd.className = 'col-num';
    sizeTd.textContent = formatBytes(att.size);

    tr.appendChild(chkTd);
    tr.appendChild(nameTd);
    tr.appendChild(typeTd);
    tr.appendChild(sizeTd);

    attachmentList.appendChild(tr);
  });
}

// Account Manager Profiles Rendering
function renderProfilesList() {
  profilesListContainer.innerHTML = '';
  if (appState.config && appState.config.accounts) {
    appState.config.accounts.forEach(acc => {
      const div = document.createElement('div');
      div.className = 'profile-item';
      if (appState.activeProfile && appState.activeProfile.id === acc.id) {
        div.classList.add('active');
      }
      
      const span = document.createElement('span');
      span.textContent = acc.name;
      
      const delBtn = document.createElement('button');
      delBtn.className = 'del-btn';
      delBtn.innerHTML = '&times;';
      delBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (confirm(`Delete profile "${acc.name}"?`)) {
          appState.config.accounts = appState.config.accounts.filter(a => a.id !== acc.id);
          await window.api.saveConfig(appState.config);
          updateAccountSelector();
          renderProfilesList();
          resetProfileForm();
        }
      });

      div.appendChild(span);
      div.appendChild(delBtn);

      div.addEventListener('click', () => {
        document.querySelectorAll('.profile-item').forEach(el => el.classList.remove('active'));
        div.classList.add('active');
        loadProfileIntoForm(acc);
      });

      profilesListContainer.appendChild(div);
    });
  }
}

function loadProfileIntoForm(acc) {
  profileIdInput.value = acc.id;
  profNameInput.value = acc.name;
  profHostInput.value = acc.host;
  profPortInput.value = acc.port;
  profSecuritySelect.value = acc.security;
  profBoundaryInput.value = acc.boundary || '';
  profUserInput.value = acc.user;
  profPassInput.value = acc.password;
  
  btnSaveProfile.disabled = false;
}

function resetProfileForm() {
  profileIdInput.value = '';
  profileForm.reset();
  btnSaveProfile.disabled = true;
  document.querySelectorAll('.profile-item').forEach(el => el.classList.remove('active'));
}

// SSH Connection list rendering
function renderSshList() {
  sshListContainer.innerHTML = '';
  if (appState.config && appState.config.sshConnections) {
    appState.config.sshConnections.forEach(conn => {
      const div = document.createElement('div');
      div.className = 'profile-item'; // Reuse profile-item styles
      
      const span = document.createElement('span');
      span.textContent = conn.nickname;
      
      const delBtn = document.createElement('button');
      delBtn.className = 'del-btn';
      delBtn.innerHTML = '&times;';
      delBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (confirm(`Delete SSH connection "${conn.nickname}"?`)) {
          appState.config.sshConnections = appState.config.sshConnections.filter(c => c.id !== conn.id);
          
          // Clear activeSshConnection if deleted
          if (appState.config.settings.activeSshConnection === conn.nickname) {
            appState.config.settings.activeSshConnection = '';
            sshConnectionSelector.value = '';
          }
          
          await window.api.saveConfig(appState.config);
          updateSshConnectionSelector();
          renderSshList();
          resetSshForm();
        }
      });

      div.appendChild(span);
      div.appendChild(delBtn);

      div.addEventListener('click', () => {
        document.querySelectorAll('#ssh-list-container .profile-item').forEach(el => el.classList.remove('active'));
        div.classList.add('active');
        loadSshIntoForm(conn);
      });

      sshListContainer.appendChild(div);
    });
  }
}

function loadSshIntoForm(conn) {
  sshIdInput.value = conn.id;
  sshNicknameInput.value = conn.nickname;
  sshHostInput.value = conn.host;
  sshPortInput.value = conn.port || '22';
  sshUserInput.value = conn.user;
  sshPassInput.value = conn.pass || '';
  sshKeyInput.value = conn.sshKey || '';
  sshDirInput.value = conn.workingDirectory || '~/.mailmonkey';

  btnSaveSsh.disabled = false;
}

function resetSshForm() {
  sshIdInput.value = '';
  sshForm.reset();
  sshPortInput.value = '22';
  sshDirInput.value = '~/.mailmonkey';
  btnSaveSsh.disabled = true;
  document.querySelectorAll('#ssh-list-container .profile-item').forEach(el => el.classList.remove('active'));
}

// Backup form helpers
function renderBackupFoldersCheckboxes() {
  if (appState.folders.length === 0) {
    backupFoldersCheckboxes.innerHTML = '<span class="empty-state">No folders scanned yet.</span>';
    return;
  }

  backupFoldersCheckboxes.innerHTML = '';
  appState.folders.forEach(f => {
    const div = document.createElement('div');
    div.className = 'checkbox-item';
    
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.className = 'backup-folder-check';
    chk.value = f.path;
    chk.id = `bk-chk-${f.path}`;
    chk.checked = true; // Default to checked
    chk.addEventListener('change', checkBackupReady);

    const lbl = document.createElement('label');
    lbl.htmlFor = `bk-chk-${f.path}`;
    lbl.textContent = `${f.path} (${formatBytes(f.sizeBytes)})`;

    div.appendChild(chk);
    div.appendChild(lbl);
    backupFoldersCheckboxes.appendChild(div);
  });

  // Load default backup dir from config settings
  if (appState.config && appState.config.settings) {
    backupDirInput.value = appState.config.settings.defaultBackupDir || '';
  }
  checkBackupReady();
}

function checkBackupReady() {
  const selectedCount = document.querySelectorAll('.backup-folder-check:checked').length;
  const hasDir = backupDirInput.value.trim().length > 0;
  btnRunBackupExecute.disabled = !(selectedCount > 0 && hasDir);
}

// Tools tab validation helpers
function checkMboxReady() {
  btnRunMboxConvert.disabled = !(toolMboxSource.value && toolEmlOutput.value);
}

function checkEmlReady() {
  btnRunEmlConvert.disabled = !(toolEmlSource.value && toolMboxOutput.value);
}

// Reset UI state
function resetAppView() {
  folderList.innerHTML = '<tr><td colspan="4" class="empty-state">Select an account profile to view hierarchy.</td></tr>';
  messageList.innerHTML = '<tr><td colspan="6" class="empty-state">Select a folder to view messages.</td></tr>';
  currentFolderTitle.textContent = 'Messages';
  resetMessageViewer();
  quotaArea.classList.add('hidden');
  setConnIndicator('disconnected', 'Disconnected');
  aggregateInfo.textContent = '0 Folders | 0 Messages | 0 B';
}

function resetMessageViewer() {
  metaFrom.textContent = '-';
  metaSubject.textContent = '-';
  metaDate.textContent = '-';
  msgBodyContainer.innerHTML = '<div class="empty-state">Double-click a message to load preview.</div>';
  msgHeadersContainer.textContent = 'Select a message.';
  tabAttachmentsBtn.textContent = 'Attachments (0)';
  attachmentList.innerHTML = '<tr><td colspan="4" class="empty-state">No attachments or no message selected.</td></tr>';
  btnStripAttachments.disabled = true;
  appState.activeMessage = null;
}

// Modals management
function openModal(modalEl) {
  modalBackdrop.classList.remove('hidden');
  modalEl.classList.remove('hidden');
}

function closeModal() {
  modalBackdrop.classList.add('hidden');
  modalAccounts.classList.add('hidden');
  modalSsh.classList.add('hidden');
  modalBackup.classList.add('hidden');
  modalRestore.classList.add('hidden');
  modalTools.classList.add('hidden');
}

// Run app init
init();
