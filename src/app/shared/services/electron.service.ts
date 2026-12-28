import { Injectable } from '@angular/core';

declare global {
  interface Window {
    densho: {
      selectFolder: () => Promise<string | null>;
      selectProjectFolder: () => Promise<string | null>;
      selectIcon: () => Promise<string | null>;
      openFolder: (path: string) => Promise<void>;
      startBuild: (config: BuildConfig) => Promise<BuildResult>;
      cancelBuild: () => Promise<{ cancelled: boolean }>;
      inspectFolder: (folderPath: string) => Promise<FolderInspectionResult>;
      openBuildLog: () => Promise<{ opened: boolean; path: string }>;
      onBuildLog: (callback: (msg: string) => void) => void;
      offBuildLog: () => void;
      checkNode: () => Promise<NodeCheckResult>;
      checkBuildEnv: () => Promise<BuildEnvStatus>;
      isElectron: boolean;
      openExternal: (url: string) => void;
    };
  }
}

export interface NodeCheckResult {
  installed: boolean;
  version: string | null;
}

export interface DockerCheckResult {
  installed: boolean;
  running: boolean;
  version: string | null;
}

export interface WslCheckResult {
  installed: boolean;
  distros: string[];
}

export interface BuildEnvStatus {
  platform: string;
  node: NodeCheckResult;
  docker: DockerCheckResult;
  wsl: WslCheckResult;
  linuxEngine: 'native' | 'docker' | 'none';
  linuxReady: boolean;
}

export interface FolderInspectionResult {
  exists: boolean;
  hasIndexHtml: boolean;
  indexPath: string | null;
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
  started: boolean;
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
      return { started: true };
    }
    return window.densho.startBuild(config);
  }

  async cancelBuild(): Promise<{ cancelled: boolean }> {
    if (!this.isElectron) return { cancelled: true };
    return window.densho.cancelBuild();
  }

  async inspectFolder(folderPath: string): Promise<FolderInspectionResult> {
    if (!this.isElectron) {
      return { exists: true, hasIndexHtml: true, indexPath: 'index.html' };
    }
    return window.densho.inspectFolder(folderPath);
  }

  async openBuildLog(): Promise<{ opened: boolean; path: string }> {
    if (!this.isElectron) return { opened: false, path: '' };
    return window.densho.openBuildLog();
  }

  async checkNode(): Promise<NodeCheckResult> {
    if (!this.isElectron) {
      return { installed: true, version: null };
    }
    return window.densho.checkNode();
  }

  async checkBuildEnv(): Promise<BuildEnvStatus> {
    if (!this.isElectron) {
      return {
        platform: 'browser',
        node: { installed: true, version: null },
        docker: { installed: true, running: true, version: null },
        wsl: { installed: false, distros: [] },
        linuxEngine: 'docker',
        linuxReady: true,
      };
    }
    return window.densho.checkBuildEnv();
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