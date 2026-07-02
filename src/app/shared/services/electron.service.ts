import { Injectable } from '@angular/core';

declare global {
  interface Window {
    densho: {
      selectFolder: () => Promise<string | null>;
      selectProjectFolder: () => Promise<string | null>;
      selectIcon: () => Promise<string | null>;
      openFolder: (path: string) => Promise<void>;
      startBuild: (config: BuildConfig) => Promise<BuildResult>;
      onBuildLog: (callback: (msg: string) => void) => void;
      offBuildLog: () => void;
      isElectron: boolean;
      openExternal: (url: string) => void;
    };
  }
}

export interface BuildConfig {
  mode: 'url' | 'folder';
  platform: 'windows' | 'linux' | 'both';
  linuxTargets: string[];
  appName: string;
  url?: string;
  folderPath?: string;
  iconPath?: string;
  outputPath: string;
  windowWidth: number;
  windowHeight: number;
}

export interface BuildResult {
  success: boolean;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class ElectronService {

  get isElectron(): boolean {
    return !!(window.densho && window.densho.isElectron);
  }

  async selectFolder(): Promise<string | null> {
    if (!this.isElectron) return this.mockPath('C:\\Users\\You\\Desktop\\Output');
    return window.densho.selectFolder();
  }

  async selectProjectFolder(): Promise<string | null> {
    if (!this.isElectron) return this.mockPath('C:\\Users\\You\\Projects\\my-app\\dist');
    return window.densho.selectProjectFolder();
  }

  async selectIcon(): Promise<string | null> {
    if (!this.isElectron) return null;
    return window.densho.selectIcon();
  }

  async openFolder(path: string): Promise<void> {
    if (!this.isElectron) {
      console.log('Open folder:', path);
      return;
    }
    return window.densho.openFolder(path);
  }

  async startBuild(config: BuildConfig): Promise<BuildResult> {
    if (!this.isElectron) {
      // Simulate build in browser for dev
      return { success: true };
    }
    return window.densho.startBuild(config);
  }

  onBuildLog(callback: (msg: string) => void): void {
    if (!this.isElectron) return;
    window.densho.onBuildLog(callback);
  }

  offBuildLog(): void {
    if (!this.isElectron) return;
    window.densho.offBuildLog();
  }

  openExternal(url: string): void {
    if (this.isElectron) {
      window.densho.openExternal(url);
    } else {
      window.open(url, '_blank');
    }
  }

  private mockPath(p: string): Promise<string> {
    return Promise.resolve(p);
  }
}