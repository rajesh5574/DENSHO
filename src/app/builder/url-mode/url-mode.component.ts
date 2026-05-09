import { Component, AfterViewInit, OnDestroy, inject } from '@angular/core';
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

  constructor() { }

  form = {
    appName: '',
    url: '',
    iconPath: '',
    outputPath: '',
    windowWidth: 1280,
    windowHeight: 800,
  };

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
      this.form.iconPath = file.name;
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
    if (!this.isFormValid || !this.isValidUrl) return;
    this.buildState = 'building';
    this.buildLogs = [];

    if (this.electron.isElectron) {
      // Real build via Electron IPC
      this.electron.onBuildLog((msg) => {
        this.addLog(msg);
        if (msg.includes('Build complete')) {
          this.buildState = 'success';
          this.electron.offBuildLog();
        }
        if (msg.includes('Build failed')) {
          this.buildState = 'error';
          this.electron.offBuildLog();
        }
      });

      await this.electron.startBuild({
        mode: 'url',
        appName: this.form.appName,
        url: this.form.url,
        iconPath: this.form.iconPath,
        outputPath: this.form.outputPath,
        windowWidth: this.form.windowWidth,
        windowHeight: this.form.windowHeight,
      });

    } else {
      // Simulate for browser dev
      const logs = [
        '> Initializing Densho build engine...',
        '> Creating temporary Electron project...',
        `> Configuring app: "${this.form.appName}"`,
        `> Setting target URL: ${this.form.url}`,
        `> Window size: ${this.form.windowWidth}x${this.form.windowHeight}`,
        this.form.iconPath ? `> Icon: ${this.form.iconPath}` : '> Using default icon...',
        '> Installing Electron dependencies...',
        '> Running electron-builder...',
        '> Packaging for Windows x64...',
        '> Generating NSIS installer...',
        `> Output path: ${this.form.outputPath}`,
        `> ✓ Build complete — ${this.form.appName}.exe is ready!`,
      ];

      let i = 0;
      const interval = setInterval(() => {
        if (i < logs.length) {
          this.addLog(logs[i]);
          i++;
        } else {
          clearInterval(interval);
          this.buildState = 'success';
        }
      }, 600);
    }
  }

  openOutputFolder() {
    this.electron.openFolder(this.form.outputPath);
  }

  resetBuild() {
    this.buildState = 'idle';
    this.buildLogs = [];
    this.electron.offBuildLog();
  }

  ngAfterViewInit(): void { }
  ngOnDestroy(): void { this.electron.offBuildLog(); }
}