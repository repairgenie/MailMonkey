const { _electron: electron } = require('playwright');
const { test, expect } = require('@playwright/test');
const path = require('path');

test.describe('MailMonkey E2E Tests', () => {
  let electronApp;
  let page;

  test.beforeAll(async () => {
    // Launch Electron with test env configuration
    electronApp = await electron.launch({
      args: [path.join(__dirname, '../main.js')],
      env: {
        ...process.env,
        NODE_ENV: 'test'
      }
    });

    // Wait for the first window to load
    page = await electronApp.firstWindow();
    
    // Log console messages and uncaught exceptions from Electron window
    page.on('console', msg => console.log('BROWSER LOG:', msg.text()));
    page.on('pageerror', err => console.error('BROWSER ERROR:', err.message));

    await page.waitForLoadState('domcontentloaded');
  });

  test.afterAll(async () => {
    if (electronApp) {
      await electronApp.close();
    }
  });

  test('app launches and displays home screen', async () => {
    const title = await page.title();
    expect(title).toBe('MailMonkey - IMAP Size Analyzer & Backup Manager');
    
    const logoText = page.locator('.logo-area .title');
    await expect(logoText).toHaveText('MailMonkey');
  });

  test('account profile setup workflow', async () => {
    // Click Profiles button to open Modal
    await page.click('#btn-accounts');
    
    // Expect profiles modal to be visible
    const modal = page.locator('#modal-accounts');
    await expect(modal).not.toHaveClass(/hidden/);
    
    // Fill the profile form
    await page.click('#btn-add-profile');
    await page.fill('#prof-name', 'Test Inbox');
    await page.fill('#prof-host', 'localhost');
    await page.fill('#prof-port', '993');
    await page.selectOption('#prof-security', 'none');
    await page.fill('#prof-boundary', '20'); // 20 MB size warning
    await page.fill('#prof-user', 'test@monkey.com');
    await page.fill('#prof-pass', 'password123');
    
    // Capture and handle connection test dialog
    let connTestDialogMsg = '';
    const handleConnDialog = async dialog => {
      connTestDialogMsg = dialog.message();
      await dialog.accept();
    };
    page.on('dialog', handleConnDialog);

    // Test connection
    await page.click('#btn-test-conn');
    
    // Wait for Save Profile to become enabled after successful test
    await expect(page.locator('#btn-save-profile')).toBeEnabled();
    expect(connTestDialogMsg).toContain('successful');
    
    page.off('dialog', handleConnDialog);
    
    // Capture and handle save profile dialog
    let saveProfileDialogMsg = '';
    const handleSaveDialog = async dialog => {
      saveProfileDialogMsg = dialog.message();
      await dialog.accept();
    };
    page.on('dialog', handleSaveDialog);

    // Save profile
    await page.click('#btn-save-profile');
    expect(saveProfileDialogMsg).toContain('saved');
    
    page.off('dialog', handleSaveDialog);

    // Close modal
    await page.click('#modal-accounts .modal-close-btn');
    await expect(modal).toHaveClass(/hidden/);
    
    // Dropdown should show the saved account
    const selector = page.locator('#account-selector');
    await expect(selector).toContainText('Test Inbox');
  });

  test('check sizes and load folders', async () => {
    // Select the newly created profile
    await page.selectOption('#account-selector', { label: 'Test Inbox' });
    
    // Click Check Size
    await page.click('#btn-sync');
    
    // Verify that the folder list has loaded and contains folders
    const inboxRow = page.locator('#folder-list tr:has-text("INBOX")');
    await expect(inboxRow).toBeVisible();
    
    // Check for size warning boundary highlights
    const largeFolderRow = page.locator('#folder-list tr:has-text("LargeFolder")');
    await expect(largeFolderRow).toHaveClass(/threshold-danger/); // 100MB exceeds 20MB warning boundary
    
    // Verify Quota indicator is populated
    await expect(page.locator('#quota-area')).not.toHaveClass(/hidden/);
    await expect(page.locator('#quota-text')).toContainText('111.5 MB / 1 GB');
  });

  test('load messages and view content', async () => {
    // Click on the INBOX folder row to load messages
    await page.click('#folder-list tr:has-text("INBOX")');
    
    // Verify messages loaded in list
    const msgRow1 = page.locator('#message-list tr:has-text("Attachment Strip Test")');
    await expect(msgRow1).toBeVisible();
    
    // Double click the row to load viewer
    await msgRow1.dblclick();
    
    // Expect meta subject to update
    await expect(page.locator('#meta-subject')).toHaveText('Attachment Strip Test');
    await expect(page.locator('#meta-from')).toHaveText('Coworker <co@company.com>');
    
    // Check viewer body content load inside the iframe
    const bodyFrame = page.frameLocator('#msg-body-container iframe');
    await expect(bodyFrame.locator('body')).toContainText('please find the large test file attached');
    
    // Check attachments tab count
    const attachmentsTabBtn = page.locator('#tab-attachments-btn');
    await expect(attachmentsTabBtn).toHaveText('Attachments (1)');
  });

  test('selective attachment stripping', async () => {
    // Navigate to attachments tab
    await page.click('#tab-attachments-btn');
    
    // Expect attachment file entry
    const attRow = page.locator('#attachment-list tr:has-text("big_report.pdf")');
    await expect(attRow).toBeVisible();
    
    // Check the box
    await page.locator('.att-check').first().check();
    
    // Strip button should enable
    const stripBtn = page.locator('#btn-strip-attachments');
    await expect(stripBtn).toBeEnabled();
    
    // Setup dialog intercepts for confirmation and success alerts
    const dialogMsgs = [];
    const handleStripDialog = async dialog => {
      dialogMsgs.push(dialog.message());
      await dialog.accept();
    };
    page.on('dialog', handleStripDialog);

    // (native selectDirectory dialog returns mock directory in test mode)

    // Click strip
    await page.click('#btn-strip-attachments');
    
    // Wait for the operations and alert Dialog to prompt
    await page.waitForTimeout(500);

    page.off('dialog', handleStripDialog);
    expect(dialogMsgs.length).toBeGreaterThanOrEqual(1);
  });

  test('mbox/eml converters tools tab', async () => {
    // Open tools modal
    await page.click('#btn-tools');
    await expect(page.locator('#modal-tools')).not.toHaveClass(/hidden/);
    
    // (converters and dialog handlers are mocked in main.js in test mode)
    
    await page.click('#btn-browse-mbox');
    await page.click('#btn-browse-eml-out');
    
    const extractBtn = page.locator('#btn-run-mbox-convert');
    await expect(extractBtn).toBeEnabled();
    
    let toolsDialogMsg = '';
    const handleToolsDialog = async dialog => {
      toolsDialogMsg = dialog.message();
      await dialog.accept();
    };
    page.on('dialog', handleToolsDialog);

    await extractBtn.click();
    page.off('dialog', handleToolsDialog);
    expect(toolsDialogMsg).toContain('12 email files');
    
    // Close modal
    await page.click('#modal-tools .modal-close-btn');
  });

  test('global ssh connection configuration workflow', async () => {
    // Enable SSH mode checkbox
    const sshModeCheckbox = page.locator('#ssh-mode-checkbox');
    await sshModeCheckbox.check();

    // Verify selector and Manage SSH button are enabled
    const selector = page.locator('#ssh-connection-selector');
    const manageBtn = page.locator('#btn-manage-ssh');
    await expect(selector).toBeEnabled();
    await expect(manageBtn).toBeEnabled();

    // Click Manage SSH button to open Modal
    await manageBtn.click();
    
    const modal = page.locator('#modal-ssh');
    await expect(modal).not.toHaveClass(/hidden/);

    // Fill form
    await page.click('#btn-add-ssh');
    await page.fill('#ssh-nickname', 'My Test SSH');
    await page.fill('#ssh-host', 'ssh.test-shell.com');
    await page.fill('#ssh-port', '22');
    await page.fill('#ssh-user', 'sshuser');
    await page.fill('#ssh-pass', 'sshpass');
    await page.fill('#ssh-key', 'sshkeycontent');
    await page.fill('#ssh-dir', '~/my-mailmonkey');

    // Test connection
    let connTestDialogMsg = '';
    const handleConnDialog = async dialog => {
      connTestDialogMsg = dialog.message();
      await dialog.accept();
    };
    page.on('dialog', handleConnDialog);

    await page.click('#btn-test-ssh');
    await expect(page.locator('#btn-save-ssh')).toBeEnabled();
    expect(connTestDialogMsg).toContain('successful');
    page.off('dialog', handleConnDialog);

    // Save connection
    let saveDialogMsg = '';
    const handleSaveDialog = async dialog => {
      saveDialogMsg = dialog.message();
      await dialog.accept();
    };
    page.on('dialog', handleSaveDialog);

    await page.click('#btn-save-ssh');
    expect(saveDialogMsg).toContain('saved');
    page.off('dialog', handleSaveDialog);

    // Close SSH modal
    await page.click('#modal-ssh .modal-close-btn');
    await expect(modal).toHaveClass(/hidden/);

    // Dropdown should now contain the saved connection nickname
    await expect(selector).toContainText('My Test SSH');
    await page.selectOption('#ssh-connection-selector', { label: 'My Test SSH' });

    // Select the IMAP profile and run size check
    await page.selectOption('#account-selector', { label: 'Test Inbox' });
    await page.click('#btn-sync');

    // Verify folder list loaded (runs through mock SSH runner because sshEnabled is active)
    const inboxRow = page.locator('#folder-list tr:has-text("INBOX")');
    await expect(inboxRow).toBeVisible();
  });
});
