const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');

// Keep reference to window and active build process
let mainWindow;
let activeBuildProcess = null;
let buildCancelled = false;

// Detect if running in dev or production
const isDev = !app.isPackaged;

function resolveAppIcon() {
    const candidates = [
        path.join(__dirname, '../src/assets/images/logo-icon.ico'),
        path.join(process.resourcesPath, 'app', 'dist', 'densho', 'browser', 'assets', 'images', 'logo-icon.ico'),
        path.join(process.resourcesPath, 'dist', 'densho', 'browser', 'assets', 'images', 'logo-icon.ico'),
        path.join(__dirname, '..', 'dist', 'densho', 'browser', 'assets', 'images', 'logo-icon.ico'),
    ];
    return candidates.find((p) => fs.existsSync(p));
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        title: 'Densho Builder',
        icon: resolveAppIcon(),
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

// Pre-flight check for index.html inside selected project folder
ipcMain.handle('inspect-folder', async (_event, targetFolder) => {
    try {
        if (!targetFolder || !fs.existsSync(targetFolder)) {
            return { exists: false, hasIndexHtml: false, indexPath: null };
        }
        const candidates = [
            path.join(targetFolder, 'index.html'),
            path.join(targetFolder, 'dist', 'browser', 'index.html'),
            path.join(targetFolder, 'dist', 'index.html'),
            path.join(targetFolder, 'browser', 'index.html'),
            path.join(targetFolder, 'build', 'index.html'),
            path.join(targetFolder, 'public', 'index.html'),
            path.join(targetFolder, 'out', 'index.html'),
        ];
        let found = candidates.find((p) => fs.existsSync(p)) || findIndexHtml(targetFolder);
        return {
            exists: true,
            hasIndexHtml: !!found,
            indexPath: found ? path.relative(targetFolder, found) : null,
        };
    } catch {
        return { exists: false, hasIndexHtml: false, indexPath: null };
    }
});

// Open build log file
ipcMain.handle('open-build-log', async () => {
    const logFile = path.join(app.getPath('userData'), 'build-log.txt');
    if (fs.existsSync(logFile)) {
        await shell.openPath(logFile);
        return { opened: true, path: logFile };
    }
    return { opened: false, path: logFile };
});

// Cancel active build process
ipcMain.handle('cancel-build', async () => {
    buildCancelled = true;
    if (activeBuildProcess && activeBuildProcess.pid) {
        const pid = activeBuildProcess.pid;
        try {
            if (process.platform === 'win32') {
                spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });
            } else {
                activeBuildProcess.kill('SIGTERM');
            }
        } catch { }
        return { cancelled: true };
    }
    return { cancelled: false };
});

// ── MAIN BUILD ENGINE ──
ipcMain.handle('start-build', async (event, config) => {
    if (activeBuildProcess) {
        return { started: false, error: 'A build is already running.' };
    }
    buildCancelled = false;
    setImmediate(() => runBuild(config));
    return { started: true };
});

function patchBaseHref(htmlFile) {
    let html = fs.readFileSync(htmlFile, 'utf8');
    if (/<base\s+href=(["'])[^"']*\1\s*\/?>/i.test(html)) {
        html = html.replace(/<base\s+href=(["'])[^"']*\1\s*\/?>/i, '<base href="./">');
    } else if (/<head(\s[^>]*)?>/i.test(html)) {
        html = html.replace(/<head(\s[^>]*)?>/i, (match) => `${match}\n  <base href="./">`);
    }
    fs.writeFileSync(htmlFile, html);
}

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
            mainWindow.webContents.send('build-log', msg);
        }
        fs.appendFileSync(logFile, msg + '\n');
    };

    const timestamp = Date.now();
    const buildDir = path.join(app.getPath('temp'), `densho-build-${timestamp}`);

    try {
        sendLog('> Initializing Densho build engine...');
        fs.mkdirSync(buildDir, { recursive: true });

        const safeName = (appName || 'densho-app')
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '') || 'densho-app';
        sendLog(`> App name: "${appName}"`);

        const parsedWidth = Number(windowWidth) || 1280;
        const parsedHeight = Number(windowHeight) || 800;

        // Validate Linux targets when Linux build is requested
        const effectiveLinuxTargets = Array.isArray(linuxTargets) && linuxTargets.length > 0
            ? linuxTargets
            : [];
        if ((platform === 'linux' || platform === 'both') && effectiveLinuxTargets.length === 0) {
            throw new Error('Select at least one Linux format (AppImage, deb, or rpm).');
        }

        // ── Generate main.js ──
        let mainContent = '';

        if (mode === 'url') {
            if (!/^https?:\/\//i.test(url || '')) {
                throw new Error('Invalid URL — must start with http:// or https://');
            }
            sendLog(`> Mode: URL → ${url}`);
            mainContent = `
const { app, BrowserWindow } = require('electron');

function createWindow() {
  const win = new BrowserWindow({
    width: ${parsedWidth},
    height: ${parsedHeight},
    title: ${JSON.stringify(appName)},
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true
    }
  });

  win.webContents.setUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  );

  win.loadURL(${JSON.stringify(url)});
  win.setMenuBarVisibility(false);
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});`.trim();
        }

        if (mode === 'folder') {
            if (!folderPath || !fs.existsSync(folderPath)) {
                throw new Error('Selected project folder does not exist.');
            }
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

            // Patch base href once on the detected index.html
            patchBaseHref(indexHtml);
            sendLog('> ✓ Patched index.html base href');

            // Generate relative path segments from buildDir to index.html
            const relativeAppPath = path.relative(buildDir, appRootDir);
            sendLog(`> Relative app path: ${relativeAppPath || '.'}`);

            const loadFileArgs = relativeAppPath
                ? `path.join(__dirname, ${JSON.stringify(relativeAppPath)}, 'index.html')`
                : `path.join(__dirname, 'index.html')`;

            mainContent = `
const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: ${parsedWidth},
    height: ${parsedHeight},
    title: ${JSON.stringify(appName)},
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false
    }
  });

  win.setMenuBarVisibility(false);
  win.loadFile(${loadFileArgs});
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});`.trim();
        }

        if (!mainContent) {
            throw new Error(`Unsupported build mode: ${mode}`);
        }

        fs.writeFileSync(path.join(buildDir, 'main.js'), mainContent);
        sendLog('> ✓ main.js generated');

        // ── Handle icon ──
        let iconFileName = undefined;
        if (iconPath && fs.existsSync(iconPath)) {
            const iconExt = path.extname(iconPath).toLowerCase();
            iconFileName = `icon${iconExt}`;
            fs.copyFileSync(iconPath, path.join(buildDir, iconFileName));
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
                    iconFileName || null,
                ].filter(Boolean),
                asar: false,

                // Windows config
                win: {
                    target: 'nsis',
                    ...(iconFileName ? { icon: iconFileName } : {}),
                },
                nsis: {
                    oneClick: false,
                    allowToChangeInstallationDirectory: true,
                    createDesktopShortcut: true,
                    createStartMenuShortcut: true,
                },

                // Linux config
<<<<<<< HEAD
                linux: {
                    target: effectiveLinuxTargets.map((t) => ({ target: t, arch: ['x64'] })),
                    category: 'Utility',
                    ...(iconFileName ? { icon: iconFileName } : {}),
=======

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
>>>>>>> 5e081c04666961f9419116c2343aa437e2dfc487
                },
            },
        };

        fs.writeFileSync(
            path.join(buildDir, 'package.json'),
            JSON.stringify(pkg, null, 2)
        );
        sendLog('> ✓ package.json generated');

        sendLog(`> Window: ${parsedWidth}x${parsedHeight}`);
        sendLog('> Installing Electron dependencies (using local npm cache)...');

        const npmCacheDir = path.join(app.getPath('userData'), 'npm-cache');
        fs.mkdirSync(npmCacheDir, { recursive: true });
        await runCommand(
            'npm',
            ['install', '--prefer-offline', '--no-audit', '--no-fund', '--cache', npmCacheDir],
            buildDir,
            sendLog
        );
        if (buildCancelled) {
            throw new Error('Build cancelled by user.');
        }
        sendLog('> ✓ Dependencies installed');

        sendLog('> Running electron-builder...');

        // Build command based on platform
        const buildArgs = ['electron-builder'];

        if (platform === 'windows') {
            buildArgs.push('--win', '--x64');
            sendLog('> Building for Windows x64...');
        } else if (platform === 'linux') {
            buildArgs.push('--linux', '--x64');
<<<<<<< HEAD
            sendLog(`> Building for Linux (${effectiveLinuxTargets.join(', ')})...`);
=======
            sendLog(`> Building for Linux (${linuxTargets.join(', ')})...`);
>>>>>>> 5e081c04666961f9419116c2343aa437e2dfc487
        } else if (platform === 'both') {
            buildArgs.push('--win', '--linux', '--x64');
            sendLog('> Building for Windows + Linux...');
        }

        await runCommand('npx', buildArgs, buildDir, sendLog);
<<<<<<< HEAD
        if (buildCancelled) {
            throw new Error('Build cancelled by user.');
        }

        sendLog('> ✓ Build complete!');
=======

        sendLog('> ✓ Build complete!');

        if (platform === 'windows' || platform === 'both') {
            sendLog(`> Windows app saved to: ${outputPath}`);
        }
        if (platform === 'linux' || platform === 'both') {
            sendLog(`> Linux packages saved to: ${outputPath}`);
            sendLog(`> Formats: ${linuxTargets.join(', ')}`);
        }
>>>>>>> 5e081c04666961f9419116c2343aa437e2dfc487

        if (platform === 'windows' || platform === 'both') {
            sendLog(`> Windows app saved to: ${outputPath}`);
        }
        if (platform === 'linux' || platform === 'both') {
            sendLog(`> Linux packages saved to: ${outputPath}`);
            sendLog(`> Formats: ${effectiveLinuxTargets.join(', ')}`);
        }

    } catch (err) {
        if (buildCancelled) {
            sendLog('> ✗ Build failed: Cancelled by user.');
        } else {
            sendLog(`> ✗ Build failed: ${err.message}`);
            sendLog(`> Log: ${logFile}`);
        }
    } finally {
        activeBuildProcess = null;
        buildCancelled = false;
        try { fs.rmSync(buildDir, { recursive: true, force: true }); } catch { }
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
        activeBuildProcess = proc;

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
            if (activeBuildProcess === proc) activeBuildProcess = null;
            if (buildCancelled) reject(new Error('Cancelled by user'));
            else if (code === 0) resolve(null);
            else reject(new Error(`Process exited with code ${code}`));
        });

        proc.on('error', (err) => {
            if (activeBuildProcess === proc) activeBuildProcess = null;
            reject(err);
        });
    });
}