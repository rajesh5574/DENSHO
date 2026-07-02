import { Component, inject, NgZone, OnDestroy } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ElectronService } from '../../shared/services/electron.service';

@Component({
  selector: 'app-folder-mode',
  standalone: true,
  imports: [RouterModule, CommonModule, FormsModule],
  templateUrl: './folder-mode.component.html',
  styleUrls: ['./folder-mode.component.css']
})
export class FolderModeComponent implements OnDestroy {

  private electron: ElectronService = inject(ElectronService);

  constructor(private zone: NgZone) { }

  form = {
    appName: '',
    folderPath: '',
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
  folderSelected = false;

  get isFormValid(): boolean {
    return !!(
      this.form.appName.trim() &&
      this.form.folderPath.trim() &&
      this.form.outputPath.trim()
    );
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

  async browseProjectFolder() {
    const path = await this.electron.selectProjectFolder();
    if (path) {
      this.form.folderPath = path;
      this.folderSelected = true;
    }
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
        mode: 'folder',
        platform: this.form.platform as any,
        linuxTargets: this.form.linuxTargets,
        appName: this.form.appName,
        folderPath: this.form.folderPath,
        iconPath: this.form.iconPath,
        outputPath: this.form.outputPath,
        windowWidth: this.form.windowWidth,
        windowHeight: this.form.windowHeight,
      });
      
    } else {
      const logs = [
        '> Initializing Densho build engine...',
        `> App name: "${this.form.appName}"`,
        `> Mode: Folder → ${this.form.folderPath}`,
        '> Copying project files...',
        '> ✓ Project files copied',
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
    this.folderSelected = false;
    this.electron.offBuildLog();
  }

  onFolderSelect(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const path = (input.files[0] as any).webkitRelativePath;
      const folderName = path.split('/')[0];
      this.form.folderPath = folderName;
      this.folderSelected = true;
    }
  }

  ngOnDestroy(): void { this.electron.offBuildLog(); }
}