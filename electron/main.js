const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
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
    Menu.setApplicationMenu(null);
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

async function checkNodeJs() {
    const { execSync } = require('child_process');
    try {
        execSync('node --version', { stdio: 'ignore' });
    } catch {
        const result = await dialog.showMessageBox({
            type: 'warning',
            title: 'Node.js Required',
            message: 'Node.js is not installed on your machine.',
            detail: 'Densho requires Node.js to build desktop apps.\n\nPlease install Node.js from nodejs.org, then restart Densho.',
            buttons: ['Download Node.js', 'Continue Anyway'],
            defaultId: 0,
        });

        if (result.response === 0) {
            shell.openExternal('https://nodejs.org');
        }
    }
}

// App ready
app.whenReady().then(async () => {
    createWindow();
    await checkNodeJs();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

// ── IPC HANDLERS ──
// ── IPC HANDLERS ──

// Select output folder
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

// Select project folder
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

// Select icon file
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

// Open external URL in browser
ipcMain.handle('open-external', async (event, url) => {
    shell.openExternal(url);
});

// Check Node.js installed
ipcMain.handle('check-node', async () => {
    const { execSync } = require('child_process');
    try {
        const version = execSync('node --version').toString().trim();
        return { installed: true, version };
    } catch {
        return { installed: false, version: null };
    }
});

// ── MAIN BUILD ENGINE ──
ipcMain.handle('start-build', async (event, config) => {
    // Small delay gives Angular time to set up log listener
    setTimeout(() => runBuild(config), 1000);
    return { started: true };
});

async function runBuild(config) {
    const {
        mode, appName, url, folderPath,
        iconPath, outputPath, windowWidth, windowHeight,
        platform = 'windows',
        linuxTargets = ['AppImage', 'deb', 'rpm'],
    } = config;

    const logFile = path.join(app.getPath('userData'), 'build-log.txt');
    fs.writeFileSync(logFile, '');

    const sendLog = (msg) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('build-log', msg); // must match
        }
        fs.appendFileSync(logFile, msg + '\n');
    };

    // Create two separate directories
    // buildDir  → electron project (main.js, package.json)
    // appDir    → user's project files (copied here, clean)
    const timestamp = Date.now();
    const buildDir = path.join(app.getPath('temp'), `densho-build-${timestamp}`);
    const appDir = path.join(buildDir, 'app');

    try {
        sendLog('> Initializing Densho build engine...');
        fs.mkdirSync(buildDir, { recursive: true });
        fs.mkdirSync(appDir, { recursive: true });

        const safeName = appName.toLowerCase().replace(/[^a-z0-9-]/g, '-');
        sendLog(`> App name: "${appName}"`);

        // ── Generate main.js ──
        let mainContent = '';

        if (mode === 'url') {
            sendLog(`> Mode: URL → ${url}`);
            mainContent = `
const { app, BrowserWindow } = require('electron');

function createWindow() {
  const win = new BrowserWindow({
    width: ${windowWidth || 1280},
    height: ${windowHeight || 800},
    title: '${appName}',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false
    }
  });

  win.webContents.setUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  );

  win.loadURL('${url}');
  win.setMenuBarVisibility(false);
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});`.trim();

        }

        if (mode === 'folder') {
            sendLog(`> Mode: Folder → ${folderPath}`);
            sendLog('> Copying project files (excluding node_modules)...');

            // Copy only necessary files — skip node_modules
            copyDirSync(folderPath, buildDir, ['node_modules', '.git', '.angular', 'package.json', 'package-lock.json']);
            sendLog('> ✓ Project files copied');

            // Auto detect index.html — search common dist locations
            let indexHtml = path.join(buildDir, 'index.html');

            if (!fs.existsSync(indexHtml)) {
                const distLocations = [
                    path.join(buildDir, 'dist', 'browser', 'index.html'),
                    path.join(buildDir, 'dist', 'index.html'),
                    path.join(buildDir, 'browser', 'index.html'),
                    path.join(buildDir, 'build', 'index.html'),
                    path.join(buildDir, 'public', 'index.html'),
                    path.join(buildDir, 'out', 'index.html'),
                ];

                // Search recursively for index.html
                for (const loc of distLocations) {
                    if (fs.existsSync(loc)) {
                        indexHtml = loc;
                        sendLog(`> ✓ Found index.html at: ${loc}`);
                        break;
                    }
                }

                // If still not found — search recursively
                if (!fs.existsSync(indexHtml)) {
                    const found = findIndexHtml(buildDir);
                    if (found) {
                        indexHtml = found;
                        sendLog(`> ✓ Found index.html at: ${found}`);
                    }
                }
            }

            if (!fs.existsSync(indexHtml)) {
                sendLog('> ✗ Build failed: index.html not found in selected folder');
                sendLog('> Please select your built dist/ folder, not the project root');
                return;
            }

            // Get the folder containing index.html
            const appRootDir = path.dirname(indexHtml);
            sendLog(`> App root: ${appRootDir}`);

            // Patch base href
            let html = fs.readFileSync(indexHtml, 'utf8');
            html = html.replace(/<base href="[^"]*">/g, '<base href="./">');
            if (!html.includes('<base href')) {
                html = html.replace('<head>', '<head>\n  <base href="./">');
            }
            fs.writeFileSync(indexHtml, html);
            sendLog('> ✓ Patched index.html base href');

            // Generate relative path from buildDir to appRootDir
            const relativeAppPath = path.relative(buildDir, appRootDir);
            sendLog(`> Relative app path: ${relativeAppPath}`);

            // Patch index.html base href
            const indexPath = path.join(buildDir, 'index.html');
            if (fs.existsSync(indexPath)) {
                let html = fs.readFileSync(indexPath, 'utf8');
                html = html.replace(/<base href="[^"]*">/g, '<base href="./">');
                if (!html.includes('<base href')) {
                    html = html.replace('<head>', '<head>\n  <base href="./">');
                }
                fs.writeFileSync(indexPath, html);
                sendLog('> ✓ Patched index.html base href');
            }

            // Remove user's package.json to prevent electron-builder confusion
            const userPkg = path.join(appDir, 'package.json');
            if (fs.existsSync(userPkg)) {
                fs.unlinkSync(userPkg);
                sendLog('> ✓ Cleaned user package.json');
            }

            // Also remove user's node_modules if exists
            const userModules = path.join(appDir, 'node_modules');
            if (fs.existsSync(userModules)) {
                fs.rmSync(userModules, { recursive: true, force: true });
                sendLog('> ✓ Cleaned user node_modules');
            }

            mainContent = `
const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: ${windowWidth || 1280},
    height: ${windowHeight || 800},
    title: '${appName}',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false
    }
  });

  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, '${relativeAppPath.replace(/\\/g, '\\\\')}', 'index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});`.trim();

        }

        fs.writeFileSync(path.join(buildDir, 'main.js'), mainContent);
        sendLog('> ✓ main.js generated');

        // ── Handle icon ──
        let iconDest = undefined;
        if (iconPath && fs.existsSync(iconPath)) {
            const iconExt = path.extname(iconPath).toLowerCase();
            iconDest = path.join(buildDir, `icon${iconExt}`);
            fs.copyFileSync(iconPath, iconDest);
            sendLog(`> ✓ Icon: ${path.basename(iconPath)}`);
        } else {
            sendLog('> Using default icon');
        }

        // ── Generate package.json ──
        const pkg = {
            name: safeName,
            version: '1.0.0',
            description: `${appName} built with Densho`,
            main: 'main.js',
            homepage: 'https://densho.app',
            author: {
                name: 'Densho User',
                email: 'user@densho.app',
            },
            devDependencies: {
                electron: '28.3.3',
                'electron-builder': '24.13.3',
            },
            build: {
                appId: `com.denshoapp.${safeName}`,
                productName: appName,
                directories: { output: outputPath },
                files: [
                    'main.js',
                    '**/*',
                    '!node_modules/**',
                    '!package.json',
                    '!package-lock.json',
                    iconDest ? path.basename(iconDest) : null,
                ].filter(Boolean),
                asar: false,

                // Windows config
                win: {
                    target: 'nsis',
                    icon: iconDest || undefined,
                },
                nsis: {
                    oneClick: false,
                    allowToChangeInstallationDirectory: true,
                    createDesktopShortcut: true,
                    createStartMenuShortcut: true,
                },

                // Linux config

                linux: {
                    target: linuxTargets
                        .filter(t => t !== 'AppImage')
                        .map(t => ({ target: t, arch: ['x64'] })),
                    category: 'Utility',
                    icon: iconDest || undefined,
                    maintainer: 'Densho User <user@densho.app>',
                    vendor: 'Densho',
                    synopsis: `${appName} — built with Densho`,
                    description: `${appName} desktop application built with Densho`,
                },
            },
        };

        fs.writeFileSync(
            path.join(buildDir, 'package.json'),
            JSON.stringify(pkg, null, 2)
        );
        sendLog('> ✓ package.json generated');

        sendLog(`> Window: ${windowWidth}x${windowHeight}`);
        sendLog('> Installing Electron dependencies...');

        await runCommand('npm', ['install'], buildDir, sendLog);
        sendLog('> ✓ Dependencies installed');

        sendLog('> Running electron-builder...');
        sendLog('> Packaging for Windows x64...');

        // Build command based on platform
        const buildArgs = ['electron-builder'];

        if (platform === 'windows') {
            buildArgs.push('--win', '--x64');
            sendLog('> Building for Windows x64...');
        } else if (platform === 'linux') {
            buildArgs.push('--linux', '--x64');
            sendLog(`> Building for Linux (${linuxTargets.join(', ')})...`);
        } else if (platform === 'both') {
            buildArgs.push('--win', '--linux', '--x64');
            sendLog('> Building for Windows + Linux...');
        }

        await runCommand('npx', buildArgs, buildDir, sendLog);

        sendLog('> ✓ Build complete!');

        if (platform === 'windows' || platform === 'both') {
            sendLog(`> Windows app saved to: ${outputPath}`);
        }
        if (platform === 'linux' || platform === 'both') {
            sendLog(`> Linux packages saved to: ${outputPath}`);
            sendLog(`> Formats: ${linuxTargets.join(', ')}`);
        }

        // Cleanup
        try { fs.rmSync(buildDir, { recursive: true, force: true }); } catch { }

    } catch (err) {
        sendLog(`> ✗ Build failed: ${err.message}`);
        sendLog(`> Log: ${logFile}`);
    }
}

// ── HELPERS ──

function findIndexHtml(dir, depth = 0) {
    if (depth > 4) return null;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
        if (entry.name === 'node_modules' || entry.name === '.git') continue;
        if (!entry.isDirectory()) {
            if (entry.name === 'index.html') {
                return path.join(dir, entry.name);
            }
        } else {
            const found = findIndexHtml(path.join(dir, entry.name), depth + 1);
            if (found) return found;
        }
    }
    return null;
}

function copyDirSync(src, dest, exclude = []) {
    fs.mkdirSync(dest, { recursive: true });
    const entries = fs.readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
        // Skip excluded folders
        if (exclude.includes(entry.name)) continue;
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);
        if (entry.isDirectory()) {
            copyDirSync(srcPath, destPath, exclude);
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
            lines.forEach((line) => sendLog(`  ${line.trim()}`));
        });

        proc.stderr.on('data', (data) => {
            const lines = data.toString().split('\n').filter(Boolean);
            lines.forEach((line) => {
                if (
                    !line.includes('npm warn') &&
                    !line.includes('WARN') &&
                    line.trim()
                ) {
                    sendLog(`  ${line.trim()}`);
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