const { app, BrowserWindow, ipcMain, dialog, shell, Menu, nativeImage } = require('electron');
const path = require('path');
const { spawn, execSync } = require('child_process');
const fs = require('fs');

// Keep references to window and active build state
let mainWindow;
let activeBuildProcess = null;
let activeDockerContainer = null;
let buildCancelled = false;

// Official electron-builder Linux image (free, includes fpm, rpmbuild, AppImage tools)
const DOCKER_LINUX_IMAGE = 'electronuserland/builder:base';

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

        const indexPath = possiblePaths.find((p) => fs.existsSync(p)) || null;

        if (indexPath) {
            mainWindow.loadFile(indexPath, { hash: '/builder' });
        } else {
            mainWindow.loadURL(`data:text/html,<h2>Not found</h2><p>${process.resourcesPath}</p>`);
        }
    }

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    if (isDev) {
        mainWindow.webContents.openDevTools();
    }

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

function getNodeStatus() {
    try {
        const version = execSync('node --version', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
        return { installed: true, version };
    } catch {
        return { installed: false, version: null };
    }
}

function getDockerStatus() {
    let version = null;
    try {
        version = execSync('docker --version', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
        return { installed: false, running: false, version: null };
    }

    try {
        execSync('docker info', { stdio: 'ignore', timeout: 8000 });
        return { installed: true, running: true, version };
    } catch {
        return { installed: true, running: false, version };
    }
}

function getWslStatus() {
    if (process.platform !== 'win32') {
        return { installed: false, distros: [] };
    }
    try {
        const raw = execSync('wsl --list --quiet', { stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 })
            .toString('utf16le')
            .replace(/\0/g, '');
        const distros = raw
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);
        return { installed: true, distros };
    } catch {
        return { installed: false, distros: [] };
    }
}

function getBuildEnvStatus() {
    const node = getNodeStatus();
    const docker = getDockerStatus();
    const wsl = getWslStatus();
    const hostPlatform = process.platform;
    let linuxEngine = 'none';
    let linuxReady = false;

    if (hostPlatform === 'linux') {
        linuxEngine = 'native';
        linuxReady = node.installed;
    } else if (docker.running) {
        linuxEngine = 'docker';
        linuxReady = true;
    }

    return {
        platform: hostPlatform,
        node,
        docker,
        wsl,
        linuxEngine,
        linuxReady,
    };
}

async function checkNodeJs() {
    const status = getNodeStatus();
    if (!status.installed) {
        const result = await dialog.showMessageBox({
            type: 'warning',
            title: 'Node.js Required',
            message: 'Node.js is not installed on your machine.',
            detail: 'Densho requires Node.js to build Windows desktop apps.\n\nPlease install Node.js from nodejs.org, then restart Densho.',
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

ipcMain.handle('open-folder', async (_event, folderPath) => {
    shell.openPath(folderPath);
});

ipcMain.handle('open-external', async (_event, url) => {
    shell.openExternal(url);
});

ipcMain.handle('check-node', async () => getNodeStatus());

ipcMain.handle('check-build-env', async () => getBuildEnvStatus());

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
        const found = candidates.find((p) => fs.existsSync(p)) || findIndexHtml(targetFolder);
        return {
            exists: true,
            hasIndexHtml: !!found,
            indexPath: found ? path.relative(targetFolder, found) : null,
        };
    } catch {
        return { exists: false, hasIndexHtml: false, indexPath: null };
    }
});

ipcMain.handle('open-build-log', async () => {
    const logFile = path.join(app.getPath('userData'), 'build-log.txt');
    if (fs.existsSync(logFile)) {
        await shell.openPath(logFile);
        return { opened: true, path: logFile };
    }
    return { opened: false, path: logFile };
});

ipcMain.handle('cancel-build', async () => {
    buildCancelled = true;
    let cancelled = false;

    if (activeDockerContainer) {
        const name = activeDockerContainer;
        activeDockerContainer = null;
        try {
            spawn('docker', ['rm', '-f', name], { stdio: 'ignore', shell: false });
            cancelled = true;
        } catch { }
    }

    if (activeBuildProcess && activeBuildProcess.pid) {
        const pid = activeBuildProcess.pid;
        try {
            if (process.platform === 'win32') {
                spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });
            } else {
                activeBuildProcess.kill('SIGTERM');
            }
            cancelled = true;
        } catch { }
    }

    return { cancelled };
});

// ── MAIN BUILD ENGINE ──

ipcMain.handle('start-build', async (_event, config) => {
    if (activeBuildProcess || activeDockerContainer) {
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

/**
 * Prepare icons for Windows and Linux.
 * Linux packaging (fpm/AppImage) requires a PNG icon (ideally 256x256+), never .ico.
 */
function prepareIcons(iconPath, buildDir, sendLog) {
    let winIcon = undefined;
    let linuxIcon = undefined;

    if (!iconPath || !fs.existsSync(iconPath)) {
        sendLog('> Using default icon');
        return { winIcon, linuxIcon };
    }

    const iconExt = path.extname(iconPath).toLowerCase();
    const originalFile = `icon${iconExt}`;
    fs.copyFileSync(iconPath, path.join(buildDir, originalFile));
    sendLog(`> ✓ Icon: ${path.basename(iconPath)}`);

    if (iconExt === '.png') {
        winIcon = originalFile;
        linuxIcon = originalFile;
        return { winIcon, linuxIcon };
    }

    // .ico selected — keep for Windows and convert to PNG for Linux via Electron nativeImage
    winIcon = originalFile;
    try {
        const img = nativeImage.createFromPath(iconPath);
        if (!img.isEmpty()) {
            const resized = img.resize({ width: 256, height: 256, quality: 'best' });
            const pngBuffer = resized.toPNG();
            if (pngBuffer && pngBuffer.length > 0) {
                fs.writeFileSync(path.join(buildDir, 'icon.png'), pngBuffer);
                linuxIcon = 'icon.png';
                sendLog('> ✓ Converted .ico icon to 256×256 icon.png for Linux');
            }
        }
    } catch (err) {
        sendLog(`> ⚠ Could not convert .ico to PNG for Linux (${err.message}); using default Linux icon.`);
    }

    return { winIcon, linuxIcon };
}

function generatePackageJson({ safeName, appName, outputPath, iconFiles, linuxTargets }) {
    const extraIcons = Array.from(new Set([iconFiles.winIcon, iconFiles.linuxIcon].filter(Boolean)));
    const linuxTargetObjects = linuxTargets.map((t) => ({ target: t, arch: ['x64'] }));

    return {
        name: safeName,
        version: '1.0.0',
        description: `${appName} desktop application built with Densho`,
        main: 'main.js',
        homepage: 'https://densho.app',
        license: 'MIT',
        author: {
            name: 'Densho User',
            email: 'noreply@densho.app',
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
                ...extraIcons,
            ],
            asar: false,

            win: {
                target: 'nsis',
                ...(iconFiles.winIcon ? { icon: iconFiles.winIcon } : {}),
            },
            nsis: {
                oneClick: false,
                allowToChangeInstallationDirectory: true,
                createDesktopShortcut: true,
                createStartMenuShortcut: true,
            },

            linux: {
                target: linuxTargetObjects,
                category: 'Utility',
                ...(iconFiles.linuxIcon ? { icon: iconFiles.linuxIcon } : {}),
                maintainer: 'Densho User <noreply@densho.app>',
                vendor: 'Densho',
                synopsis: `${appName} — desktop application`,
                description: `${appName} desktop application packaged with Densho`,
            },
            rpm: {
                fpm: ['--rpm-compression', 'gzip'],
            },
        },
    };
}

function stageProjectDir(targetDir, { mode, appName, url, folderPath, parsedWidth, parsedHeight, iconPath }, sendLog) {
    fs.mkdirSync(targetDir, { recursive: true });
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
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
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
        copyDirSync(folderPath, targetDir, ['node_modules', '.git', '.angular', 'package.json', 'package-lock.json']);
        sendLog('> ✓ Project files copied');

        let indexHtml = path.join(targetDir, 'index.html');
        if (!fs.existsSync(indexHtml)) {
            const distLocations = [
                path.join(targetDir, 'dist', 'browser', 'index.html'),
                path.join(targetDir, 'dist', 'index.html'),
                path.join(targetDir, 'browser', 'index.html'),
                path.join(targetDir, 'build', 'index.html'),
                path.join(targetDir, 'public', 'index.html'),
                path.join(targetDir, 'out', 'index.html'),
            ];
            for (const loc of distLocations) {
                if (fs.existsSync(loc)) {
                    indexHtml = loc;
                    sendLog(`> ✓ Found index.html at: ${loc}`);
                    break;
                }
            }
            if (!fs.existsSync(indexHtml)) {
                const found = findIndexHtml(targetDir);
                if (found) {
                    indexHtml = found;
                    sendLog(`> ✓ Found index.html at: ${found}`);
                }
            }
        }

        if (!fs.existsSync(indexHtml)) {
            throw new Error('index.html not found in selected folder. Please select your built dist/ folder.');
        }

        const appRootDir = path.dirname(indexHtml);
        patchBaseHref(indexHtml);
        sendLog('> ✓ Patched index.html base href');

        const relativeAppPath = path.relative(targetDir, appRootDir);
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

    fs.writeFileSync(path.join(targetDir, 'main.js'), mainContent);
    sendLog('> ✓ main.js generated');

    const iconFiles = prepareIcons(iconPath, targetDir, sendLog);
    return iconFiles;
}

async function runDockerLinuxBuild({ linuxBuildDir, outputPath, linuxTargets, timestamp, sendLog }) {
    const containerName = `densho-linux-${timestamp}`;
    activeDockerContainer = containerName;

    sendLog(`> Starting Docker Linux builder (${DOCKER_LINUX_IMAGE})...`);
    sendLog(`> Targets: ${linuxTargets.join(', ')} (x64)`);
    sendLog('> Note: First Linux build downloads the builder image (~1.5 GB once); subsequent builds reuse cached layers.');

    const shellCmd = [
        'set -e',
        'cd /project',
        'npm install --prefer-offline --no-audit --no-fund',
        `npx electron-builder --linux ${linuxTargets.join(' ')} --x64 --config.directories.output=/output`,
    ].join(' && ');

    const dockerArgs = [
        'run',
        '--rm',
        '--name', containerName,
        '-v', `${linuxBuildDir}:/project`,
        '-v', `${outputPath}:/output`,
        '-v', 'densho-npm-cache:/root/.npm',
        '-v', 'densho-electron-cache:/root/.cache/electron',
        '-v', 'densho-eb-cache:/root/.cache/electron-builder',
        DOCKER_LINUX_IMAGE,
        'bash',
        '-lc',
        shellCmd,
    ];

    try {
        await runCommand('docker', dockerArgs, linuxBuildDir, sendLog, { shell: false });
    } finally {
        if (activeDockerContainer === containerName) {
            activeDockerContainer = null;
        }
    }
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
    const linuxBuildDir = path.join(app.getPath('temp'), `densho-linux-${timestamp}`);

    try {
        sendLog('> Initializing Densho build engine...');

        if (!outputPath) {
            throw new Error('Output folder is required.');
        }
        fs.mkdirSync(outputPath, { recursive: true });

        const safeName = (appName || 'densho-app')
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '') || 'densho-app';
        sendLog(`> App name: "${appName}"`);

        const parsedWidth = Number(windowWidth) || 1280;
        const parsedHeight = Number(windowHeight) || 800;

        const wantsWindows = platform === 'windows' || platform === 'both';
        const wantsLinux = platform === 'linux' || platform === 'both';

        const effectiveLinuxTargets = Array.isArray(linuxTargets) && linuxTargets.length > 0
            ? linuxTargets
            : [];
        if (wantsLinux && effectiveLinuxTargets.length === 0) {
            throw new Error('Select at least one Linux format (AppImage, deb, or rpm).');
        }

        // Pre-flight Docker check when building Linux targets from non-Linux hosts
        if (wantsLinux && process.platform !== 'linux') {
            const docker = getDockerStatus();
            if (!docker.installed) {
                throw new Error('Docker Desktop is required to build Linux packages (.AppImage, .deb, .rpm) on Windows. Install Docker Desktop from docker.com and retry.');
            }
            if (!docker.running) {
                throw new Error('Docker Desktop is installed but not running. Please start Docker Desktop and retry.');
            }
        }

        const iconFiles = stageProjectDir(
            buildDir,
            { mode, appName, url, folderPath, parsedWidth, parsedHeight, iconPath },
            sendLog
        );

        const pkg = generatePackageJson({
            safeName,
            appName,
            outputPath,
            iconFiles,
            linuxTargets: effectiveLinuxTargets,
        });
        fs.writeFileSync(path.join(buildDir, 'package.json'), JSON.stringify(pkg, null, 2));
        sendLog('> ✓ package.json generated');
        sendLog(`> Window: ${parsedWidth}x${parsedHeight}`);

        // Clone clean staged files (before Windows npm install) if we need a separate Docker Linux build
        if (wantsLinux && process.platform !== 'linux') {
            copyDirSync(buildDir, linuxBuildDir, ['node_modules']);
            const linuxPkg = generatePackageJson({
                safeName,
                appName,
                outputPath: '/output',
                iconFiles,
                linuxTargets: effectiveLinuxTargets,
            });
            fs.writeFileSync(path.join(linuxBuildDir, 'package.json'), JSON.stringify(linuxPkg, null, 2));
        }

        // ── WINDOWS BUILD (or native Linux build when running on Linux) ──
        if (wantsWindows || (wantsLinux && process.platform === 'linux')) {
            sendLog('> Installing Electron dependencies (using local npm cache)...');
            const npmCacheDir = path.join(app.getPath('userData'), 'npm-cache');
            fs.mkdirSync(npmCacheDir, { recursive: true });
            await runCommand(
                'npm',
                ['install', '--prefer-offline', '--no-audit', '--no-fund', '--cache', npmCacheDir],
                buildDir,
                sendLog
            );
            if (buildCancelled) throw new Error('Build cancelled by user.');
            sendLog('> ✓ Dependencies installed');

            if (wantsWindows) {
                sendLog('> Building for Windows x64...');
                await runCommand('npx', ['electron-builder', '--win', '--x64'], buildDir, sendLog);
                if (buildCancelled) throw new Error('Build cancelled by user.');
                sendLog('> ✓ Windows build complete!');
            }

            if (wantsLinux && process.platform === 'linux') {
                sendLog(`> Building natively for Linux (${effectiveLinuxTargets.join(', ')})...`);
                await runCommand('npx', ['electron-builder', '--linux', ...effectiveLinuxTargets, '--x64'], buildDir, sendLog);
                if (buildCancelled) throw new Error('Build cancelled by user.');
                sendLog('> ✓ Linux build complete!');
            }
        }

        // ── DOCKER LINUX BUILD (when running on Windows/macOS) ──
        if (wantsLinux && process.platform !== 'linux') {
            await runDockerLinuxBuild({
                linuxBuildDir,
                outputPath,
                linuxTargets: effectiveLinuxTargets,
                timestamp,
                sendLog,
            });
            if (buildCancelled) throw new Error('Build cancelled by user.');
            sendLog('> ✓ Linux build complete!');
        }

        sendLog('> ✓ Build complete!');
        if (wantsWindows) {
            sendLog(`> Windows app saved to: ${outputPath}`);
        }
        if (wantsLinux) {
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
        activeDockerContainer = null;
        buildCancelled = false;
        try { fs.rmSync(buildDir, { recursive: true, force: true }); } catch { }
        try { fs.rmSync(linuxBuildDir, { recursive: true, force: true }); } catch { }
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

function runCommand(cmd, args, cwd, sendLog, options = {}) {
    const useShell = options.shell !== undefined ? options.shell : true;
    return new Promise((resolve, reject) => {
        const proc = spawn(cmd, args, {
            cwd,
            shell: useShell,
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
