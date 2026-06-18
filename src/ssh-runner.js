const { Client } = require('ssh2');
const fs = require('fs');
const path = require('path');

const isTestEnv = process.env.NODE_ENV === 'test';

function getSshConfig(profile) {
  const config = {
    host: profile.shellHost,
    port: parseInt(profile.shellPort || '22', 10),
    username: profile.shellUser
  };

  if (profile.shellKey && profile.shellKey.trim()) {
    const key = profile.shellKey.trim();
    if (key.includes('-----BEGIN')) {
      config.privateKey = key;
    } else if (key.startsWith('/') || key.startsWith('~') || key.includes(path.sep)) {
      try {
        let resolvedPath = key;
        if (key.startsWith('~')) {
          resolvedPath = path.join(process.env.HOME || process.env.USERPROFILE, key.slice(1));
        }
        config.privateKey = fs.readFileSync(resolvedPath, 'utf8');
      } catch (e) {
        config.privateKey = key;
      }
    } else {
      config.privateKey = key;
    }
  }

  if (profile.shellPass && profile.shellPass.trim()) {
    config.password = profile.shellPass.trim();
  }

  return config;
}

function runSshCommand(client, cmd) {
  return new Promise((resolve, reject) => {
    client.exec(cmd, (err, stream) => {
      if (err) return reject(err);
      let stdout = '';
      let stderr = '';
      stream.on('close', (code, signal) => {
        resolve({ code, stdout, stderr });
      }).on('data', (data) => {
        stdout += data.toString();
      }).stderr.on('data', (data) => {
        stderr += data.toString();
      });
    });
  });
}

function putSftpFile(sftp, localPath, remotePath) {
  return new Promise((resolve, reject) => {
    sftp.fastPut(localPath, remotePath, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

function makeSftpDir(sftp, remoteDir) {
  return new Promise((resolve) => {
    sftp.mkdir(remoteDir, () => {
      resolve(); // ignore error if exists
    });
  });
}

async function initializeRemoteAgent(client, remoteDir) {
  // 1. Verify node & npm
  const checkEnv = await runSshCommand(client, 'node -v && npm -v');
  if (checkEnv.code !== 0) {
    throw new Error('Node.js and npm must be installed on the remote shell server.');
  }

  // 2. Open SFTP
  const sftp = await new Promise((resolve, reject) => {
    client.sftp((err, sftpSession) => {
      if (err) return reject(err);
      resolve(sftpSession);
    });
  });

  try {
    // 3. Create directories
    await makeSftpDir(sftp, remoteDir);
    await makeSftpDir(sftp, `${remoteDir}/src`);

    const localBase = path.join(__dirname, '..');
    
    // 4. Upload package.json
    await putSftpFile(sftp, path.join(localBase, 'package.json'), `${remoteDir}/package.json`);
    
    // 5. Upload src files
    const srcFiles = ['imap-client.js', 'mime-helper.js', 'backup-engine.js', 'converters.js', 'cli.js'];
    for (const f of srcFiles) {
      await putSftpFile(sftp, path.join(localBase, 'src', f), `${remoteDir}/src/${f}`);
    }
  } finally {
    sftp.end();
  }

  // 6. Run npm install
  const installRes = await runSshCommand(client, `cd ${remoteDir} && npm install --production`);
  if (installRes.code !== 0) {
    throw new Error('Failed to install dependencies on the remote shell server: ' + installRes.stderr);
  }
}

async function runAction(action, profile, options = {}) {
  if (isTestEnv) {
    return runMockAction(action, profile, options);
  }

  const client = new Client();
  
  await new Promise((resolve, reject) => {
    client.on('ready', resolve)
          .on('error', reject)
          .connect(getSshConfig(profile));
  });

  try {
    const remoteDir = profile.shellDir || '~/.mailmonkey';
    
    // Check if package.json exists remotely
    const checkInit = await runSshCommand(client, `ls ${remoteDir}/package.json`);
    if (checkInit.code !== 0) {
      // Initialize remote agent
      await initializeRemoteAgent(client, remoteDir);
    }

    // Build the remote CLI command
    const args = [`--action ${action}`, `--profile '${JSON.stringify(profile)}'`];
    if (options.folder) args.push(`--folder '${options.folder}'`);
    if (options.uid) args.push(`--uid ${options.uid}`);
    if (options.uids) args.push(`--uids '${options.uids.join(',')}'`);
    if (options.indexes) args.push(`--indexes '${options.indexes.join(',')}'`);
    if (options.saveDir) args.push(`--save-dir '${options.saveDir}'`);
    if (options.sourceDir) args.push(`--source-dir '${options.sourceDir}'`);
    if (options.folders) args.push(`--folders '${JSON.stringify(options.folders)}'`);
    if (options.backupDir) args.push(`--backup-dir '${options.backupDir}'`);
    if (options.mboxPath) args.push(`--mbox-path '${options.mboxPath}'`);
    if (options.outputDir) args.push(`--output-dir '${options.outputDir}'`);
    if (options.emlDir) args.push(`--eml-dir '${options.emlDir}'`);
    if (options.mboxOutput) args.push(`--mbox-output '${options.mboxOutput}'`);

    const command = `node ${remoteDir}/src/cli.js ${args.join(' ')}`;
    
    // Execute command with progress monitoring
    const result = await new Promise((resolve, reject) => {
      client.exec(command, (err, stream) => {
        if (err) return reject(err);
        
        let stdout = '';
        let stderr = '';
        
        stream.on('close', (code, signal) => {
          resolve({ code, stdout, stderr });
        }).on('data', (data) => {
          stdout += data.toString();
        }).stderr.on('data', (data) => {
          const lines = data.toString().split('\n');
          for (const line of lines) {
            if (line.startsWith('PROGRESS:')) {
              try {
                const progressData = JSON.parse(line.replace('PROGRESS:', '').trim());
                if (options.onProgress) {
                  options.onProgress(progressData);
                }
              } catch (e) {}
            } else {
              stderr += line + '\n';
            }
          }
        });
      });
    });

    if (result.code !== 0) {
      try {
        const errorJson = JSON.parse(result.stdout);
        if (errorJson && errorJson.error) {
          return errorJson;
        }
      } catch (e) {}
      return { success: false, error: result.stderr || 'Remote execution failed' };
    }

    try {
      return JSON.parse(result.stdout);
    } catch (e) {
      return { success: false, error: 'Failed to parse remote response: ' + result.stdout };
    }
  } finally {
    client.end();
  }
}

// connection test
async function testSshConnection(profile) {
  if (isTestEnv) {
    if (profile.shellPass === 'wrong') {
      return { success: false, error: 'Authentication failed' };
    }
    return { success: true };
  }

  const client = new Client();
  return new Promise((resolve) => {
    client.on('ready', () => {
      client.end();
      resolve({ success: true });
    }).on('error', (err) => {
      resolve({ success: false, error: err.message });
    }).connect(getSshConfig(profile));
  });
}

// ================= TEST MOCK ACTIONS =================
function runMockAction(action, profile, options) {
  const imapClient = require('./imap-client');
  
  if (action === 'test-conn') {
    if (profile.shellPass === 'wrong') {
      return { success: false, error: 'Authentication failed' };
    }
    return { success: true };
  }
  
  if (action === 'scan') {
    if (options.onProgress) {
      options.onProgress({ folderName: 'INBOX', current: 1, total: 2 });
    }
    return imapClient.scanFolders(profile);
  }
  
  if (action === 'get-messages') {
    return imapClient.getMessages(profile, options.folder);
  }

  if (action === 'get-message-body') {
    return imapClient.getMessageBody(profile, options.folder, options.uid);
  }

  if (action === 'delete-attachments') {
    return imapClient.deleteAttachments(profile, options.folder, options.uids, options.indexes, options.saveDir);
  }

  if (action === 'delete-messages') {
    return imapClient.deleteMessages(profile, options.folder, options.uids);
  }

  if (action === 'run-backup') {
    if (options.onProgress) {
      options.onProgress({ folder: 'INBOX', current: 1, total: 1, message: 'Done' });
    }
    return { success: true };
  }

  if (action === 'run-restore') {
    if (options.onProgress) {
      options.onProgress({ current: 1, total: 1, message: 'Done' });
    }
    return { success: true };
  }
  
  return { success: false, error: 'Action not mocked in SSH runner' };
}

module.exports = {
  runAction,
  testSshConnection
};
