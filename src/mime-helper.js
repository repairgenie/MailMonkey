const { simpleParser } = require('mailparser');
const MailComposer = require('nodemailer/lib/mail-composer');
const fs = require('fs');
const path = require('path');

/**
 * Strips specific attachments from a raw email buffer and optionally saves them.
 * Reconstructs a clean MIME email containing the original text, html, and kept attachments.
 * 
 * @param {Buffer|string} rawEml - The raw email source
 * @param {number[]} attachmentIndexes - Indices of attachments to strip (0-based)
 * @param {string} [saveDir] - Optional local directory to save stripped attachments to
 * @returns {Promise<{ mime: Buffer, savedAttachments: string[] }>}
 */
async function stripAttachments(rawEml, attachmentIndexes, saveDir) {
  const parsed = await simpleParser(rawEml);
  
  const savedAttachments = [];
  const keptAttachments = [];
  let deletedNotes = [];

  if (parsed.attachments && parsed.attachments.length > 0) {
    for (let i = 0; i < parsed.attachments.length; i++) {
      const att = parsed.attachments[i];
      const sizeStr = (att.size / 1024).toFixed(1) + ' KB';
      
      if (attachmentIndexes.includes(i)) {
        deletedNotes.push(`Attachment "${att.filename || 'unnamed'}" (${sizeStr}) was deleted`);
        
        if (saveDir) {
          if (!fs.existsSync(saveDir)) {
            fs.mkdirSync(saveDir, { recursive: true });
          }
          const filename = att.filename || `attachment_${i}`;
          const filepath = path.join(saveDir, filename);
          fs.writeFileSync(filepath, att.content);
          savedAttachments.push(filepath);
        }
      } else {
        keptAttachments.push({
          filename: att.filename,
          content: att.content,
          contentType: att.contentType,
          cid: att.cid
        });
      }
    }
  }

  let html = parsed.html || '';
  let text = parsed.text || '';

  if (deletedNotes.length > 0) {
    const noteText = '\r\n\r\n--- MailMonkey Attachment Stripper ---\r\n' + deletedNotes.map(n => `[${n}]`).join('\r\n') + '\r\n';
    const noteHtml = '<br><br><div style="border-top: 1px dashed #ccc; padding-top: 10px; font-family: sans-serif; font-size: 12px; color: #555;">' +
      '<strong>MailMonkey Attachment Stripper:</strong><br>' +
      deletedNotes.map(n => `[${n}]`).join('<br>') +
      '</div>';

    if (text) {
      text += noteText;
    }
    if (html) {
      if (html.includes('</body>')) {
        html = html.replace('</body>', noteHtml + '</body>');
      } else {
        html += noteHtml;
      }
    }
  }

  // Build headers to preserve (ignoring MIME structural headers)
  const headers = {};
  if (parsed.headerLines) {
    for (const line of parsed.headerLines) {
      const key = line.key.toLowerCase();
      if (['content-type', 'content-transfer-encoding', 'mime-version', 'bcc'].includes(key)) {
        continue;
      }
      
      const value = line.line.substring(line.line.indexOf(':') + 1).trim();
      
      if (headers[line.key]) {
        if (Array.isArray(headers[line.key])) {
          headers[line.key].push(value);
        } else {
          headers[line.key] = [headers[line.key], value];
        }
      } else {
        headers[line.key] = value;
      }
    }
  }

  const mailOptions = {
    html: html || undefined,
    text: text || undefined,
    attachments: keptAttachments.length > 0 ? keptAttachments : undefined,
    headers: headers
  };

  const composer = new MailComposer(mailOptions);
  const compiled = composer.compile();
  compiled.keepBcc = true;

  const newMimeBuffer = await new Promise((resolve, reject) => {
    compiled.build((err, message) => {
      if (err) return reject(err);
      resolve(message);
    });
  });

  return {
    mime: newMimeBuffer,
    savedAttachments
  };
}

module.exports = {
  stripAttachments
};
