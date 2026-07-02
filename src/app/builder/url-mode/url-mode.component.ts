import { Component, AfterViewInit, OnDestroy, inject, NgZone } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ElectronService } from '../../shared/services/electron.service';

@Component({
  selector: 'app-url-mode',
  standalone: true,
  imports: [RouterModule, CommonModule, FormsModule],
  templateUrl: './url-mode.component.html',
  styleUrls: ['./url-mode.component.css']
})
export class UrlModeComponent implements AfterViewInit, OnDestroy {

  private electron: ElectronService = inject(ElectronService);

  constructor(private zone: NgZone) { }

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
      icon: '🪟',
      desc: 'Generates .exe installer',
      tag: '.exe'
    },
    {
      id: 'linux',
      label: 'Linux',
      icon: '🐧',
      desc: 'Generates AppImage, .deb, .rpm',
      tag: 'AppImage · deb · rpm'
    },
    {
      id: 'both',
      label: 'Both',
      icon: '💻',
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

  get isFormValid(): boolean {
    return !!(
      this.form.appName.trim() &&
      this.form.url.trim() &&
      this.form.outputPath.trim()
    );
  }

  get isValidUrl(): boolean {
    try { new URL(this.form.url); return true; }
    catch { return false; }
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
    if (path) this.form.outputPath = path;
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

      // Step 1 — Setup listener FIRST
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

      // Step 2 — Then trigger build after short delay
      await new Promise(resolve => setTimeout(resolve, 1000));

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

  resetBuild() {
    this.buildState = 'idle';
    this.buildLogs = [];
    this.electron.offBuildLog();
  }

  ngAfterViewInit(): void { }
  ngOnDestroy(): void { this.electron.offBuildLog(); }
}