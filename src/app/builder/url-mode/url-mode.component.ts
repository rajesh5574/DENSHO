import { Component, AfterViewInit, OnDestroy, OnInit, inject, NgZone } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ElectronService, BuildEnvStatus, NodeCheckResult } from '../../shared/services/electron.service';

const LAST_OUTPUT_KEY = 'densho_last_output_path';

@Component({
  selector: 'app-url-mode',
  standalone: true,
  imports: [RouterModule, CommonModule, FormsModule],
  templateUrl: './url-mode.component.html',
  styleUrls: ['./url-mode.component.css']
})
export class UrlModeComponent implements OnInit, AfterViewInit, OnDestroy {

  private electron: ElectronService = inject(ElectronService);
  nodeStatus: NodeCheckResult | null = null;
  buildEnv: BuildEnvStatus | null = null;
  checkingEnv = false;
  logsCopied = false;

  constructor(private zone: NgZone) { }

  async ngOnInit(): Promise<void> {
    const savedOutput = localStorage.getItem(LAST_OUTPUT_KEY);
    if (savedOutput) {
      this.form.outputPath = savedOutput;
    }
    await this.refreshBuildEnv();
  }

  async refreshBuildEnv(): Promise<void> {
    this.checkingEnv = true;
    try {
      this.buildEnv = await this.electron.checkBuildEnv();
      this.nodeStatus = this.buildEnv.node;
    } finally {
      this.checkingEnv = false;
    }
  }

  openDockerDownload(): void {
    this.electron.openExternal('https://www.docker.com/products/docker-desktop/');
  }

  form = {
    appName: '',
    url: '',
    iconPath: '',
    outputPath: '',
    windowWidth: 1280,
    windowHeight: 800,
    platform: 'windows',
    linuxTargets: ['AppImage', 'deb', 'rpm'],
  };

  platforms = [
    {
      id: 'windows',
      label: 'Windows',
      icon: 'fa-brands fa-windows',
      desc: 'Generates .exe installer',
      tag: '.exe'
    },
    {
      id: 'linux',
      label: 'Linux',
      icon: 'fa-brands fa-linux',
      desc: 'Generates AppImage, .deb, .rpm',
      tag: 'AppImage · deb · rpm'
    },
    {
      id: 'both',
      label: 'Both',
      icon: 'fa-solid fa-laptop-code',
      desc: 'Windows + Linux in one build',
      tag: 'All platforms'
    },
  ];

  linuxFormats = [
    { id: 'AppImage', label: 'AppImage', desc: 'Universal — works on all distros' },
    { id: 'deb', label: '.deb', desc: 'Ubuntu / Debian' },
    { id: 'rpm', label: '.rpm', desc: 'Fedora / RedHat' },
  ];

  setPlatform(id: string) {
    this.form.platform = id;
  }

  toggleLinuxTarget(target: string) {
    const idx = this.form.linuxTargets.indexOf(target);
    if (idx > -1) {
      this.form.linuxTargets = this.form.linuxTargets.filter(t => t !== target);
    } else {
      this.form.linuxTargets = [...this.form.linuxTargets, target];
    }
  }

  buildState: 'idle' | 'building' | 'success' | 'error' = 'idle';
  buildLogs: string[] = [];
  iconPreview: string | null = null;

  get requiresLinuxEngine(): boolean {
    return this.form.platform === 'linux' || this.form.platform === 'both';
  }

  get isFormValid(): boolean {
    const hasValidLinuxTargets =
      this.form.platform === 'windows' || this.form.linuxTargets.length > 0;
    const nodeOk = !this.electron.isElectron || this.form.platform === 'linux' || this.nodeStatus?.installed !== false;
    const linuxOk = !this.electron.isElectron || !this.requiresLinuxEngine || this.buildEnv?.linuxReady === true;
    return !!(
      this.form.appName.trim() &&
      this.form.url.trim() &&
      this.form.outputPath.trim() &&
      hasValidLinuxTargets &&
      nodeOk &&
      linuxOk
    );
  }

  get isValidUrl(): boolean {
    try {
      const parsed = new URL(this.form.url);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  onIconSelect(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      // Store full path for Electron — use webkitRelativePath or path property
      this.form.iconPath = (file as any).path || file.name;
      const reader = new FileReader();
      reader.onload = (e) => {
        this.iconPreview = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  clearIcon() {
    this.form.iconPath = '';
    this.iconPreview = null;
  }

  async browseOutputFolder() {
    const path = await this.electron.selectFolder();
    if (path) {
      this.form.outputPath = path;
      localStorage.setItem(LAST_OUTPUT_KEY, path);
    }
  }

  async browseIcon() {
    const path = await this.electron.selectIcon();
    if (path) {
      this.form.iconPath = path;
      // Show preview using file:// protocol
      this.iconPreview = `file:///${path.replace(/\\/g, '/')}`;
    }
  }

  addLog(msg: string) {
    this.buildLogs.push(msg);
    setTimeout(() => {
      const el = document.querySelector('.build-console-body');
      if (el) el.scrollTop = el.scrollHeight;
    }, 50);
  }

  async startBuild() {
    if (!this.isFormValid) return;
    this.buildState = 'building';
    this.buildLogs = [];

    if (this.electron.isElectron) {

      // Step 1 — Reset any stale listener and register FIRST
      window.densho.offBuildLog();
      window.densho.onBuildLog((msg: string) => {
        this.zone.run(() => {  // ← forces Angular to detect changes
          this.buildLogs = [...this.buildLogs, msg];
          setTimeout(() => {
            const el = document.querySelector('.build-console-body');
            if (el) el.scrollTop = el.scrollHeight;
          }, 30);
          if (msg.includes('Build complete')) {
            this.buildState = 'success';
            window.densho.offBuildLog();
          }
          if (msg.includes('Build failed')) {
            this.buildState = 'error';
            window.densho.offBuildLog();
          }
        });
      });

      // Step 2 — Trigger build
      window.densho.startBuild({
        mode: 'url',
        platform: this.form.platform as any,
        linuxTargets: this.form.linuxTargets,
        appName: this.form.appName,
        url: this.form.url,
        iconPath: this.form.iconPath,
        outputPath: this.form.outputPath,
        windowWidth: this.form.windowWidth,
        windowHeight: this.form.windowHeight,
      });

    } else {
      const logs = [
        '> Initializing Densho build engine...',
        `> App name: "${this.form.appName}"`,
        `> Mode: URL → ${this.form.url}`,  // ← was 'Folder'
        '> Creating Electron project...',
        '> Installing dependencies...',
        '> Running electron-builder...',
        '> Packaging for Windows x64...',
        `> ✓ Build complete — ${this.form.appName}.exe is ready!`,
      ];

      let i = 0;
      const interval = setInterval(() => {
        if (i < logs.length) {
          this.buildLogs = [...this.buildLogs, logs[i++]];
          const el = document.querySelector('.build-console-body');
          if (el) el.scrollTop = el.scrollHeight;
        } else {
          clearInterval(interval);
          this.buildState = 'success';
        }
      }, 600);
    }
  }

  openOutputFolder() {
    if (this.form.outputPath) {
      this.electron.openFolder(this.form.outputPath);
    }
  }

  async cancelBuild() {
    await this.electron.cancelBuild();
  }

  async copyLogs() {
    try {
      await navigator.clipboard.writeText(this.buildLogs.join('\n'));
      this.logsCopied = true;
      setTimeout(() => (this.logsCopied = false), 2000);
    } catch { }
  }

  async openLogFile() {
    await this.electron.openBuildLog();
  }

  resetBuild() {
    this.buildState = 'idle';
    this.buildLogs = [];
    this.logsCopied = false;
    this.electron.offBuildLog();
  }

  ngAfterViewInit(): void { }
  ngOnDestroy(): void { this.electron.offBuildLog(); }
}