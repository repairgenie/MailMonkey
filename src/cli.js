const imapClient = require('./imap-client');
const backupEngine = require('./backup-engine');
const converters = require('./converters');

function getArgValue(name) {
  const idx = process.argv.indexOf(name);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return null;
}

async function main() {
  const action = getArgValue('--action');
  const profileJson = getArgValue('--profile');
  
  if (!action) {
    console.error('Error: --action argument required');
    process.exit(1);
  }

  let profile = null;
  if (profileJson) {
    try {
      profile = JSON.parse(profileJson);
    } catch (e) {
      console.error('Error parsing --profile JSON:', e.message);
      process.exit(1);
    }
  }

  try {
    switch (action) {
      case 'test-conn': {
        if (!profile) throw new Error('Missing --profile');
        const res = await imapClient.testConnection(profile);
        console.log(JSON.stringify(res));
        break;
      }
      case 'scan': {
        if (!profile) throw new Error('Missing --profile');
        const progressCb = (folderName, current, total) => {
          console.error(`PROGRESS: ${JSON.stringify({ type: 'scan', folderName, current, total })}`);
        };
        const res = await imapClient.scanFolders(profile, progressCb);
        console.log(JSON.stringify(res));
        break;
      }
      case 'get-messages': {
        if (!profile) throw new Error('Missing --profile');
        const folder = getArgValue('--folder');
        if (!folder) throw new Error('Missing --folder');
        const res = await imapClient.getMessages(profile, folder);
        console.log(JSON.stringify(res));
        break;
      }
      case 'get-message-body': {
        if (!profile) throw new Error('Missing --profile');
        const folder = getArgValue('--folder');
        const uid = getArgValue('--uid');
        if (!folder || !uid) throw new Error('Missing --folder or --uid');
        const res = await imapClient.getMessageBody(profile, folder, parseInt(uid, 10));
        console.log(JSON.stringify(res));
        break;
      }
      case 'delete-attachments': {
        if (!profile) throw new Error('Missing --profile');
        const folder = getArgValue('--folder');
        const uidsStr = getArgValue('--uids');
        const indexesStr = getArgValue('--indexes');
        const saveDir = getArgValue('--save-dir');
        
        if (!folder || !uidsStr || !indexesStr) {
          throw new Error('Missing arguments for delete-attachments');
        }
        
        const uids = uidsStr.split(',').map(s => parseInt(s.trim(), 10));
        const attachmentIndexes = indexesStr.split(',').map(s => parseInt(s.trim(), 10));
        
        const res = await imapClient.deleteAttachments(profile, folder, uids, attachmentIndexes, saveDir || null);
        console.log(JSON.stringify(res));
        break;
      }
      case 'delete-messages': {
        if (!profile) throw new Error('Missing --profile');
        const folder = getArgValue('--folder');
        const uidsStr = getArgValue('--uids');
        if (!folder || !uidsStr) throw new Error('Missing arguments for delete-messages');
        
        const uids = uidsStr.split(',').map(s => parseInt(s.trim(), 10));
        const res = await imapClient.deleteMessages(profile, folder, uids);
        console.log(JSON.stringify(res));
        break;
      }
      case 'run-backup': {
        if (!profile) throw new Error('Missing --profile');
        const foldersJson = getArgValue('--folders');
        const backupDir = getArgValue('--backup-dir');
        if (!foldersJson || !backupDir) throw new Error('Missing --folders or --backup-dir');
        
        const folders = JSON.parse(foldersJson);
        const progressCb = (status) => {
          console.error(`PROGRESS: ${JSON.stringify({ type: 'backup', ...status })}`);
        };
        
        const res = await backupEngine.runBackup(profile, folders, backupDir, progressCb);
        console.log(JSON.stringify(res));
        break;
      }
      case 'run-restore': {
        if (!profile) throw new Error('Missing --profile');
        const folder = getArgValue('--folder');
        const sourceDir = getArgValue('--source-dir');
        if (!folder || !sourceDir) throw new Error('Missing --folder or --source-dir');
        
        const progressCb = (status) => {
          console.error(`PROGRESS: ${JSON.stringify({ type: 'restore', ...status })}`);
        };
        
        const res = await backupEngine.runRestore(profile, folder, sourceDir, progressCb);
        console.log(JSON.stringify(res));
        break;
      }
      case 'mbox-to-eml': {
        const mboxPath = getArgValue('--mbox-path');
        const outputDir = getArgValue('--output-dir');
        if (!mboxPath || !outputDir) throw new Error('Missing --mbox-path or --output-dir');
        
        const progressCb = (status) => {
          console.error(`PROGRESS: ${JSON.stringify({ type: 'converter', ...status })}`);
        };
        
        const res = await converters.mboxToEml(mboxPath, outputDir, progressCb);
        console.log(JSON.stringify(res));
        break;
      }
      case 'eml-to-mbox': {
        const emlDir = getArgValue('--eml-dir');
        const mboxOutput = getArgValue('--mbox-output');
        if (!emlDir || !mboxOutput) throw new Error('Missing --eml-dir or --mbox-output');
        
        const progressCb = (status) => {
          console.error(`PROGRESS: ${JSON.stringify({ type: 'converter', ...status })}`);
        };
        
        const res = await converters.emlToMbox(emlDir, mboxOutput, progressCb);
        console.log(JSON.stringify(res));
        break;
      }
      default:
        throw new Error(`Unknown action: ${action}`);
    }
  } catch (error) {
    console.log(JSON.stringify({ success: false, error: error.message }));
    process.exit(1);
  }
}

main();
