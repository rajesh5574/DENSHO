const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');

// Keep reference to window
let mainWindow;

// Detect if running in dev or production
const isDev = !app.isPackaged;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        title: 'Densho Builder',
        icon: path.join(__dirname, '../src/assets/images/logo-icon.ico'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js'),
        },
        backgroundColor: '#0F1923',
        show: false,
        titleBarStyle: 'default',
    });
    // shell already imported at top of file — no need to re-import

    // Handle external links — open in browser not inside app
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        return { action: 'deny' };
    });

    if (isDev) {
        mainWindow.loadURL('http://localhost:4200/builder');
    } else {
        const fs = require('fs');

        const possiblePaths = [
            path.join(process.resourcesPath, 'app', 'dist', 'densho', 'browser', 'index.html'),
            path.join(process.resourcesPath, 'dist', 'densho', 'browser', 'index.html'),
            path.join(__dirname, '..', 'dist', 'densho', 'browser', 'index.html'),
        ];

        let indexPath = null;
        for (const p of possiblePaths) {
            if (fs.existsSync(p)) {
                indexPath = p;
                break;
            }
        }

        if (indexPath) {
            mainWindow.loadFile(indexPath, { hash: '/builder' });
        } else {
            mainWindow.loadURL(`data:text/html,<h2>Not found</h2><p>${process.resourcesPath}</p>`);
        }
    }

    // Show when ready
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    // Open devtools in dev only
    if (isDev) {
        mainWindow.webContents.openDevTools();
    }

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

// App ready
app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

// ── IPC HANDLERS ──

// Select output folder dialog
ipcMain.handle('select-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory'],
        title: 'Select Output Folder',
    });
    if (!result.canceled && result.filePaths.length > 0) {
        return result.filePaths[0];
    }
    return null;
});

// Select project folder dialog
ipcMain.handle('select-project-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory'],
        title: 'Select Project Folder',
    });
    if (!result.canceled && result.filePaths.length > 0) {
        return result.filePaths[0];
    }
    return null;
});

// Select icon file dialog
ipcMain.handle('select-icon', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openFile'],
        title: 'Select App Icon',
        filters: [{ name: 'Images', extensions: ['png', 'ico'] }],
    });
    if (!result.canceled && result.filePaths.length > 0) {
        return result.filePaths[0];
    }
    return null;
});

// Open folder in explorer
ipcMain.handle('open-folder', async (event, folderPath) => {
    shell.openPath(folderPath);
});

// ── MAIN BUILD ENGINE ──
ipcMain.handle('start-build', async (event, config) => {
    const {
        mode,        // 'url' | 'folder'
        appName,
        url,
        folderPath,
        iconPath,
        outputPath,
        windowWidth,
        windowHeight,
    } = config;

    const sendLog = (msg) => {
        mainWindow.webContents.send('build-log', msg);
    };

    try {
        sendLog('> Initializing Densho build engine...');

        // Create temp build directory
        const tmpDir = path.join(app.getPath('temp'), `densho-build-${Date.now()}`);
        fs.mkdirSync(tmpDir, { recursive: true });

        sendLog('> Creating temporary Electron project...');

        // Generate package.json
        const pkg = {
            name: appName.toLowerCase().replace(/\s+/g, '-'),
            version: '1.0.0',
            description: `${appName} — built with Densho`,
            main: 'main.js',
            devDependencies: {
                electron: '^28.0.0',
                'electron-builder': '^24.0.0',
            },
            build: {
                appId: `com.densho.${appName.toLowerCase().replace(/\s+/g, '')}`,
                productName: appName,
                directories: { output: outputPath },
                win: {
                    target: 'nsis',
                    icon: iconPath || undefined,
                },
                nsis: {
                    oneClick: false,
                    allowToChangeInstallationDirectory: true,
                },
            },
        };

        fs.writeFileSync(
            path.join(tmpDir, 'package.json'),
            JSON.stringify(pkg, null, 2)
        );

        sendLog(`> Configuring app: "${appName}"`);

        // Generate main.js
        let mainJs = '';

        if (mode === 'url') {
            sendLog(`> Setting target URL: ${url}`);
            mainJs = `
const { app, BrowserWindow } = require('electron');

function createWindow() {
  const win = new BrowserWindow({
    width: ${windowWidth || 1280},
    height: ${windowHeight || 800},
    title: '${appName}',
    webPreferences: { nodeIntegration: false, contextIsolation: true }
  });
  win.loadURL('${url}');
  win.setMenuBarVisibility(false);
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
      `.trim();
        }

        if (mode === 'folder') {
            sendLog(`> Copying project files from: ${folderPath}`);

            // Copy user's project into temp dir
            const appDir = path.join(tmpDir, 'app');
            fs.mkdirSync(appDir, { recursive: true });
            copyDirSync(folderPath, appDir);
            sendLog('> ✓ Project files copied successfully');

            mainJs = `
const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: ${windowWidth || 1280},
    height: ${windowHeight || 800},
    title: '${appName}',
    webPreferences: { nodeIntegration: false, contextIsolation: true }
  });
  win.loadFile(path.join(__dirname, 'app/index.html'));
  win.setMenuBarVisibility(false);
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
      `.trim();
        }

        fs.writeFileSync(path.join(tmpDir, 'main.js'), mainJs);

        sendLog(`> Window size: ${windowWidth}x${windowHeight}`);

        if (iconPath) {
            sendLog(`> Icon: ${path.basename(iconPath)}`);
        } else {
            sendLog('> Using default icon...');
        }

        // npm install
        sendLog('> Installing Electron dependencies...');
        await runCommand('npm', ['install'], tmpDir, sendLog);

        // electron-builder
        sendLog('> Running electron-builder...');
        sendLog('> Packaging for Windows x64...');
        sendLog('> Generating NSIS installer...');

        await runCommand(
            'npx',
            ['electron-builder', '--win', '--x64'],
            tmpDir,
            sendLog
        );

        sendLog(`> Output path: ${outputPath}`);
        sendLog(`> ✓ Build complete — ${appName}.exe is ready!`);

        return { success: true };

    } catch (err) {
        sendLog(`> ✗ Build failed: ${err.message}`);
        return { success: false, error: err.message };
    }
});

// ── HELPERS ──

function copyDirSync(src, dest) {
    fs.mkdirSync(dest, { recursive: true });
    const entries = fs.readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);
        if (entry.isDirectory()) {
            copyDirSync(srcPath, destPath);
        } else {
            fs.copyFileSync(srcPath, destPath);
        }
    }
}

function runCommand(cmd, args, cwd, sendLog) {
    return new Promise((resolve, reject) => {
        const proc = spawn(cmd, args, {
            cwd,
            shell: true,
            stdio: ['ignore', 'pipe', 'pipe'],
        });

        proc.stdout.on('data', (data) => {
            const lines = data.toString().split('\n').filter(Boolean);
            lines.forEach((line) => sendLog(`  ${line}`));
        });

        proc.stderr.on('data', (data) => {
            const lines = data.toString().split('\n').filter(Boolean);
            lines.forEach((line) => {
                if (!line.includes('warn') && !line.includes('WARN')) {
                    sendLog(`  ${line}`);
                }
            });
        });

        proc.on('close', (code) => {
            if (code === 0) resolve(null);
            else reject(new Error(`Process exited with code ${code}`));
        });

        proc.on('error', reject);
    });
}