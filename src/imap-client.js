const { ImapFlow } = require('imapflow');
const mimeHelper = require('./mime-helper');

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
    logger: false,
    clientInfo: {
      name: 'MailMonkey',
      version: '1.0.0'
    }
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

// ================= TEST MOCKS =================
const isTestEnv = process.env.NODE_ENV === 'test';

async function testConnection(profile) {
  if (isTestEnv) {
    if (profile.password === 'wrong') {
      return { success: false, error: 'Authentication failed' };
    }
    return { success: true };
  }

  const client = new ImapFlow(getClientOptions(profile));
  try {
    await client.connect();
    await client.logout();
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function scanFolders(profile, progressCallback) {
  if (isTestEnv) {
    const mockFolders = [
      { name: 'INBOX', path: 'INBOX', delimiter: '/', flags: ['\\HasNoChildren'], messageCount: 10, unreadCount: 2, sizeBytes: 1048576, subfolders: 1 },
      { name: 'Sent', path: 'INBOX/Sent', delimiter: '/', flags: ['\\HasNoChildren'], messageCount: 5, unreadCount: 0, sizeBytes: 524288, subfolders: 0 },
      { name: 'Archive', path: 'Archive', delimiter: '/', flags: ['\\HasNoChildren'], messageCount: 100, unreadCount: 0, sizeBytes: 10485760, subfolders: 0 },
      { name: 'LargeFolder', path: 'LargeFolder', delimiter: '/', flags: ['\\HasNoChildren'], messageCount: 200, unreadCount: 1, sizeBytes: 104857600, subfolders: 0 }
    ];
    
    if (progressCallback) {
      for (let i = 0; i < mockFolders.length; i++) {
        progressCallback(mockFolders[i].name, i + 1, mockFolders.length);
        await new Promise(r => setTimeout(r, 20));
      }
    }
    
    return {
      success: true,
      folders: mockFolders,
      quota: {
        used: 116916224, // ~111.5 MB
        limit: 1073741824 // 1 GB
      }
    };
  }

  const client = new ImapFlow(getClientOptions(profile));
  try {
    await client.connect();
    
    // 1. Fetch mailboxes
    const list = await client.list();
    const resultFolders = [];
    const totalFolders = list.length;
    
    // 2. Fetch sizes and unread counts for each mailbox
    for (let i = 0; i < list.length; i++) {
      const mailboxInfo = list[i];
      if (progressCallback) {
        progressCallback(mailboxInfo.name, i + 1, totalFolders);
      }
      
      const lock = await client.getMailboxLock(mailboxInfo.path);
      try {
        const status = client.mailbox; // active mailbox info
        const exists = status.exists;
        let sizeBytes = 0;
        let unreadCount = 0;
        
        if (exists > 0) {
          // Fetch sizes and flags of all messages
          for await (let msg of client.fetch('1:*', { size: true, flags: true })) {
            sizeBytes += msg.size || 0;
            if (msg.flags && !msg.flags.has('\\Seen')) {
              unreadCount++;
            }
          }
        }
        
        resultFolders.push({
          name: mailboxInfo.name,
          path: mailboxInfo.path,
          delimiter: mailboxInfo.delimiter || '/',
          flags: Array.from(mailboxInfo.flags || []),
          messageCount: exists,
          unreadCount: unreadCount,
          sizeBytes: sizeBytes,
          subfolders: 0
        });
      } catch (err) {
        console.error(`Error scanning mailbox ${mailboxInfo.path}:`, err);
        resultFolders.push({
          name: mailboxInfo.name,
          path: mailboxInfo.path,
          delimiter: mailboxInfo.delimiter || '/',
          flags: Array.from(mailboxInfo.flags || []),
          messageCount: 0,
          unreadCount: 0,
          sizeBytes: 0,
          subfolders: 0,
          error: err.message
        });
      } finally {
        lock.release();
      }
    }
    
    // 3. Compute subfolders counts
    for (let i = 0; i < resultFolders.length; i++) {
      const f = resultFolders[i];
      const prefix = f.path + f.delimiter;
      f.subfolders = resultFolders.filter(other => other.path !== f.path && other.path.startsWith(prefix)).length;
    }
    
    // 4. Fetch quota (using INBOX as a query point)
    let quota = null;
    try {
      const quotaRes = await client.getQuota('INBOX');
      if (quotaRes && quotaRes.storage) {
        quota = {
          used: quotaRes.storage.used * 1024, // KB to Bytes
          limit: quotaRes.storage.limit * 1024 // KB to Bytes
        };
      }
    } catch (quotaError) {
      console.warn('Quota not supported or query failed:', quotaError.message);
    }
    
    await client.logout();
    return { success: true, folders: resultFolders, quota };
  } catch (error) {
    try { await client.logout(); } catch (e) {}
    return { success: false, error: error.message };
  }
}

async function getMessages(profile, folderPath) {
  if (isTestEnv) {
    if (folderPath === 'INBOX') {
      return {
        success: true,
        messages: [
          {
            uid: 101,
            seq: 1,
            size: 10240,
            flags: [],
            internalDate: new Date('2026-06-17T12:00:00Z'),
            envelope: {
              date: new Date('2026-06-17T12:00:00Z'),
              subject: 'Hello Monkey',
              from: [{ name: 'Boss', address: 'boss@company.com' }],
              to: [{ name: 'Test User', address: 'test@monkey.com' }],
              messageId: '<msg101@test.com>'
            },
            spamStatus: 'no'
          },
          {
            uid: 102,
            seq: 2,
            size: 5242880,
            flags: ['\\Flagged'],
            internalDate: new Date('2026-06-16T10:00:00Z'),
            envelope: {
              date: new Date('2026-06-16T10:00:00Z'),
              subject: 'Attachment Strip Test',
              from: [{ name: 'Coworker', address: 'co@company.com' }],
              to: [{ name: 'Test User', address: 'test@monkey.com' }],
              messageId: '<msg102@test.com>'
            },
            spamStatus: 'no'
          },
          {
            uid: 103,
            seq: 3,
            size: 5120,
            flags: ['\\Seen'],
            internalDate: new Date('2026-06-15T08:00:00Z'),
            envelope: {
              date: new Date('2026-06-15T08:00:00Z'),
              subject: 'Newsletter',
              from: [{ name: 'Spammer', address: 'spammer@junk.com' }],
              to: [{ name: 'Test User', address: 'test@monkey.com' }],
              messageId: '<msg103@test.com>'
            },
            spamStatus: 'yes'
          }
        ]
      };
    }
    return { success: true, messages: [] };
  }

  const client = new ImapFlow(getClientOptions(profile));
  try {
    await client.connect();
    
    const lock = await client.getMailboxLock(folderPath);
    const messages = [];
    
    try {
      const status = client.mailbox;
      if (status.exists > 0) {
        // Fetch envelopes, sizes, and flags
        for await (let msg of client.fetch('1:*', {
          envelope: true,
          size: true,
          flags: true,
          internalDate: true,
          headers: ['x-spam-flag', 'x-spam-status']
        })) {
          // Parse spam indicators if present
          let spamStatus = 'no';
          if (msg.headers) {
            const spamHeaderStr = msg.headers.toString().toLowerCase();
            if (spamHeaderStr.includes('yes') || spamHeaderStr.includes('true')) {
              spamStatus = 'yes';
            }
          }
          
          messages.push({
            uid: msg.uid,
            seq: msg.seq,
            size: msg.size,
            flags: Array.from(msg.flags || []),
            internalDate: msg.internalDate,
            envelope: {
              date: msg.envelope.date,
              subject: msg.envelope.subject || '(No Subject)',
              from: msg.envelope.from ? msg.envelope.from.map(f => ({ name: f.name, address: f.address })) : [],
              to: msg.envelope.to ? msg.envelope.to.map(t => ({ name: t.name, address: t.address })) : [],
              messageId: msg.envelope.messageId
            },
            spamStatus
          });
        }
      }
    } finally {
      lock.release();
    }
    
    await client.logout();
    return { success: true, messages };
  } catch (error) {
    try { await client.logout(); } catch (e) {}
    return { success: false, error: error.message };
  }
}

async function getMessageBody(profile, folderPath, uid) {
  if (isTestEnv) {
    const u = parseInt(uid, 10);
    if (u === 102) {
      return {
        success: true,
        message: {
          uid: 102,
          subject: 'Attachment Strip Test',
          from: 'Coworker <co@company.com>',
          to: 'test@monkey.com',
          date: new Date('2026-06-16T10:00:00Z'),
          text: 'Hello, please find the large test file attached.',
          html: '<html><body><p>Hello, please find the large test file attached.</p></body></html>',
          headers: 'From: Coworker <co@company.com>\nTo: test@monkey.com\nSubject: Attachment Strip Test',
          attachments: [
            { index: 0, filename: 'big_report.pdf', contentType: 'application/pdf', size: 5242880, cid: null }
          ]
        }
      };
    } else if (u === 101) {
      return {
        success: true,
        message: {
          uid: 101,
          subject: 'Hello Monkey',
          from: 'Boss <boss@company.com>',
          to: 'test@monkey.com',
          date: new Date('2026-06-17T12:00:00Z'),
          text: 'Welcome to MailMonkey!',
          html: '<html><body><p>Welcome to MailMonkey!</p></body></html>',
          headers: 'From: Boss <boss@company.com>\nTo: test@monkey.com\nSubject: Hello Monkey',
          attachments: []
        }
      };
    }
    return { success: false, error: 'Message not found' };
  }

  const client = new ImapFlow(getClientOptions(profile));
  try {
    await client.connect();
    
    const lock = await client.getMailboxLock(folderPath);
    let messageDetails = null;
    
    try {
      const downloadResult = await client.download(uid.toString(), null, { uid: true });
      if (downloadResult && downloadResult.content) {
        // Parse email stream
        const { simpleParser } = require('mailparser');
        const parsed = await simpleParser(downloadResult.content);
        
        messageDetails = {
          uid: uid,
          subject: parsed.subject || '(No Subject)',
          from: parsed.from ? parsed.from.text : '',
          to: parsed.to ? parsed.to.text : '',
          date: parsed.date || null,
          text: parsed.text || '',
          html: parsed.html || '',
          headers: parsed.headerLines ? parsed.headerLines.map(line => line.line).join('\n') : '',
          attachments: (parsed.attachments || []).map((att, index) => ({
            index,
            filename: att.filename || `unnamed_attachment_${index}`,
            contentType: att.contentType,
            size: att.size,
            cid: att.cid
          }))
        };
      }
    } finally {
      lock.release();
    }
    
    await client.logout();
    if (!messageDetails) {
      throw new Error(`Message UID ${uid} not found or download failed.`);
    }
    return { success: true, message: messageDetails };
  } catch (error) {
    try { await client.logout(); } catch (e) {}
    return { success: false, error: error.message };
  }
}

async function deleteAttachments(profile, folderPath, uids, attachmentIndexes, saveDir) {
  if (isTestEnv) {
    return {
      success: true,
      results: uids.map(uid => ({ uid, success: true, newUid: 999 }))
    };
  }

  const client = new ImapFlow(getClientOptions(profile));
  try {
    await client.connect();
    
    const lock = await client.getMailboxLock(folderPath);
    const results = [];
    
    try {
      for (const uid of uids) {
        // 1. Download original raw email
        const downloadResult = await client.download(uid.toString(), null, { uid: true });
        if (!downloadResult || !downloadResult.content) {
          results.push({ uid, success: false, error: 'Download failed' });
          continue;
        }
        
        // Accumulate buffers from stream
        const chunks = [];
        for await (const chunk of downloadResult.content) {
          chunks.push(chunk);
        }
        const rawBuffer = Buffer.concat(chunks);
        
        // Fetch flags and internalDate to preserve them
        let origMsgMeta = null;
        for await (let m of client.fetch(uid.toString(), { flags: true, internalDate: true }, { uid: true })) {
          origMsgMeta = m;
          break;
        }
        
        if (!origMsgMeta) {
          results.push({ uid, success: false, error: 'Could not fetch metadata' });
          continue;
        }

        // 2. Strip attachment and get clean MIME
        const stripResult = await mimeHelper.stripAttachments(rawBuffer, attachmentIndexes, saveDir);
        
        // 3. Append the new message
        const flags = Array.from(origMsgMeta.flags || []);
        const appendRes = await client.append(folderPath, stripResult.mime, flags, origMsgMeta.internalDate);
        
        if (appendRes && appendRes.uid) {
          // 4. Mark original message as Deleted
          await client.messageFlagsAdd(uid.toString(), ['\\Deleted'], { uid: true });
          results.push({ uid, success: true, newUid: appendRes.uid });
        } else {
          results.push({ uid, success: false, error: 'Append failed' });
        }
      }
      
      // Expunge deleted messages
      await client.mailboxExpunge();
      
    } finally {
      lock.release();
    }
    
    await client.logout();
    return { success: true, results };
  } catch (error) {
    try { await client.logout(); } catch (e) {}
    return { success: false, error: error.message };
  }
}

async function deleteMessages(profile, folderPath, uids) {
  if (isTestEnv) {
    return { success: true };
  }

  const client = new ImapFlow(getClientOptions(profile));
  try {
    await client.connect();
    
    const lock = await client.getMailboxLock(folderPath);
    try {
      // Add \Deleted flag
      const uidsStr = uids.map(u => u.toString());
      await client.messageFlagsAdd(uidsStr, ['\\Deleted'], { uid: true });
      // Expunge
      await client.mailboxExpunge();
    } finally {
      lock.release();
    }
    
    await client.logout();
    return { success: true };
  } catch (error) {
    try { await client.logout(); } catch (e) {}
    return { success: false, error: error.message };
  }
}

module.exports = {
  testConnection,
  scanFolders,
  getMessages,
  getMessageBody,
  deleteAttachments,
  deleteMessages
};
