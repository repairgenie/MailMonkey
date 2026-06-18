const fs = require('fs');
const path = require('path');
const { ImapFlow } = require('imapflow');

function getClientOptions(profile) {
  const port = parseInt(profile.port, 10);
  const options = {
    host: profile.host,
    port: port,
    secure: profile.security === 'ssl',
    auth: {
      user: profile.user,
      pass: profile.password
    },
    logger: false
  };

  if (profile.security === 'starttls') {
    options.secure = false;
    options.requireTLS = true;
  } else if (profile.security === 'none') {
    options.secure = false;
    options.requireTLS = false;
    options.disableStarttls = true;
  }

  return options;
}

/**
 * Runs incremental backup for selected folders
 */
async function runBackup(profile, folders, backupDir, progressCallback) {
  const client = new ImapFlow(getClientOptions(profile));
  
  try {
    await client.connect();
    
    // Ensure base backup folder exists
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    for (const folder of folders) {
      const folderPath = folder.path;
      const delimiter = folder.delimiter || '/';
      
      // Mirror IMAP folder structure locally
      const pathParts = folderPath.split(delimiter);
      const localFolderDir = path.join(backupDir, ...pathParts);
      
      if (!fs.existsSync(localFolderDir)) {
        fs.mkdirSync(localFolderDir, { recursive: true });
      }

      // Load or initialize local manifest
      const manifestPath = path.join(localFolderDir, 'manifest.json');
      let manifest = { uids: {} };
      if (fs.existsSync(manifestPath)) {
        try {
          manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
        } catch (e) {
          console.warn('Failed to parse local manifest, starting fresh:', e);
        }
      }

      const lock = await client.getMailboxLock(folderPath);
      try {
        const status = client.mailbox;
        const totalMessages = status.exists;
        
        if (totalMessages === 0) {
          if (progressCallback) {
            progressCallback({
              folder: folderPath,
              status: 'syncing',
              current: 0,
              total: 0,
              message: 'Mailbox is empty'
            });
          }
          continue;
        }

        // Fetch all message UIDs from server
        const serverUids = [];
        for await (let msg of client.fetch('1:*', { size: true })) {
          serverUids.push({ uid: msg.uid, size: msg.size });
        }

        // Determine UIDs that need downloading
        const uidsToDownload = serverUids.filter(item => !manifest.uids[item.uid.toString()]);
        const totalToDownload = uidsToDownload.length;

        if (progressCallback) {
          progressCallback({
            folder: folderPath,
            status: 'syncing',
            current: 0,
            total: totalToDownload,
            message: `Found ${totalToDownload} new messages to download`
          });
        }

        let currentCount = 0;
        for (const item of uidsToDownload) {
          currentCount++;
          const uidStr = item.uid.toString();

          if (progressCallback) {
            progressCallback({
              folder: folderPath,
              status: 'syncing',
              current: currentCount,
              total: totalToDownload,
              message: `Downloading message UID ${uidStr} (${(item.size / 1024).toFixed(1)} KB)`
            });
          }

          // Download raw email content
          const downloadRes = await client.download(uidStr, null, { uid: true });
          if (downloadRes && downloadRes.content) {
            const chunks = [];
            for await (const chunk of downloadRes.content) {
              chunks.push(chunk);
            }
            const buffer = Buffer.concat(chunks);
            
            // Save as eml file
            const emlFileName = `${uidStr}.eml`;
            fs.writeFileSync(path.join(localFolderDir, emlFileName), buffer);

            // Update manifest
            manifest.uids[uidStr] = {
              filename: emlFileName,
              downloadedAt: new Date().toISOString(),
              size: item.size
            };

            // Write manifest incrementally (to avoid data loss on crash)
            if (currentCount % 10 === 0 || currentCount === totalToDownload) {
              fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
            }
          }
        }

        // Final save of manifest
        fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');

      } finally {
        lock.release();
      }
    }

    await client.logout();
    return { success: true };
  } catch (error) {
    try { await client.logout(); } catch (e) {}
    return { success: false, error: error.message };
  }
}

/**
 * Restores `.eml` files from local folder back to IMAP server
 */
async function runRestore(profile, targetFolder, sourceDir, progressCallback) {
  const client = new ImapFlow(getClientOptions(profile));
  
  try {
    if (!fs.existsSync(sourceDir)) {
      throw new Error(`Local source directory does not exist: ${sourceDir}`);
    }

    // Get list of .eml files in directory
    const files = fs.readdirSync(sourceDir).filter(f => f.toLowerCase().endsWith('.eml'));
    const totalFiles = files.length;

    if (totalFiles === 0) {
      return { success: true, message: 'No EML files found to restore' };
    }

    await client.connect();

    if (progressCallback) {
      progressCallback({
        status: 'restoring',
        current: 0,
        total: totalFiles,
        message: `Found ${totalFiles} EML files to restore`
      });
    }

    let currentCount = 0;
    for (const filename of files) {
      currentCount++;
      const filepath = path.join(sourceDir, filename);

      if (progressCallback) {
        progressCallback({
          status: 'restoring',
          current: currentCount,
          total: totalFiles,
          message: `Uploading ${filename}`
        });
      }

      // Read file buffer
      const buffer = fs.readFileSync(filepath);

      // Append to server (add \Seen flag to mark restored messages as read by default)
      await client.append(targetFolder, buffer, ['\\Seen']);
    }

    await client.logout();
    return { success: true };
  } catch (error) {
    try { await client.logout(); } catch (e) {}
    return { success: false, error: error.message };
  }
}

module.exports = {
  runBackup,
  runRestore
};
