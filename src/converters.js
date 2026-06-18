const fs = require('fs');
const path = require('path');
const readline = require('readline');

/**
 * Splits a Unix mbox file into individual .eml files.
 * Memory efficient streaming design.
 */
async function mboxToEml(mboxPath, outputDir, progressCallback) {
  if (!fs.existsSync(mboxPath)) {
    throw new Error(`Mbox file not found: ${mboxPath}`);
  }
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const fileStream = fs.createReadStream(mboxPath);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  let messageCount = 0;
  let currentFileStream = null;

  for await (const line of rl) {
    // Check for mbox email separator
    if (line.startsWith('From ')) {
      messageCount++;
      if (currentFileStream) {
        currentFileStream.end();
      }
      
      const emlPath = path.join(outputDir, `${messageCount}.eml`);
      currentFileStream = fs.createWriteStream(emlPath);
      
      if (progressCallback && messageCount % 50 === 0) {
        progressCallback({
          status: 'converting',
          message: `Extracted ${messageCount} emails...`
        });
      }
    } else {
      if (currentFileStream) {
        let writeLine = line;
        // Unescape ">From " lines in EML bodies
        if (line.startsWith('>From ')) {
          writeLine = line.substring(1);
        }
        currentFileStream.write(writeLine + '\n');
      }
    }
  }

  if (currentFileStream) {
    currentFileStream.end();
  }

  return { success: true, count: messageCount };
}

/**
 * Combines a folder of .eml files into a single Unix mbox file.
 */
async function emlToMbox(emlDir, mboxOutputPath, progressCallback) {
  if (!fs.existsSync(emlDir)) {
    throw new Error(`EML directory not found: ${emlDir}`);
  }

  // Ensure output dir for the target file exists
  const targetDir = path.dirname(mboxOutputPath);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const files = fs.readdirSync(emlDir).filter(f => f.toLowerCase().endsWith('.eml'));
  const total = files.length;
  
  if (total === 0) {
    return { success: true, count: 0 };
  }

  const mboxStream = fs.createWriteStream(mboxOutputPath);
  let count = 0;

  for (const filename of files) {
    count++;
    const filepath = path.join(emlDir, filename);
    const content = fs.readFileSync(filepath, 'utf-8');

    // Extract sender email for mbox header
    let fromEmail = 'mailmonkey@client.local';
    const fromMatch = content.match(/^From:\s*([^\r\n]+)/im);
    if (fromMatch) {
      const emailMatch = fromMatch[1].match(/<([^>]+)>/);
      if (emailMatch) {
        fromEmail = emailMatch[1];
      } else {
        fromEmail = fromMatch[1].trim();
      }
    }
    
    // Ctime date format approximation: "Wed Jun 17 21:55:43 2026"
    const dateStr = new Date().toString().substring(0, 24);

    // Write mbox header separator
    mboxStream.write(`From ${fromEmail} ${dateStr}\n`);

    // Write contents line-by-line escaping "From "
    const lines = content.split(/\r?\n/);
    for (const line of lines) {
      if (line.startsWith('From ')) {
        mboxStream.write('>' + line + '\n');
      } else {
        mboxStream.write(line + '\n');
      }
    }
    
    // Trailing newline
    mboxStream.write('\n');

    if (progressCallback && count % 50 === 0) {
      progressCallback({
        status: 'converting',
        message: `Consolidated ${count} / ${total} EML files...`
      });
    }
  }

  mboxStream.end();
  return { success: true, count };
}

module.exports = {
  mboxToEml,
  emlToMbox
};
