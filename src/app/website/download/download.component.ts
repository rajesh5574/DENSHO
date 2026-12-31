import { Component, AfterViewInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';

export type DownloadOs = 'windows' | 'linux';
export type LinuxFormatId = 'AppImage' | 'deb' | 'rpm';

interface LinuxFormatOption {
  id: LinuxFormatId;
  label: string;
  distro: string;
  size: string;
  fileName: string;
  url: string;
  installHint: string;
}

const RELEASES_PAGE = 'https://github.com/rajesh5574/DENSHO/releases';

const DOWNLOAD_CONFIG = {
  windows: {
    fileName: 'Densho.1.0.0.exe',
    url: 'https://github.com/rajesh5574/DENSHO/releases/download/v1.1.0/Densho.1.0.0.exe',
    size: '~90 MB',
    type: 'Portable x64 Executable',
    badge: 'Windows 10 / 11 · 64-bit',
  },
  linux: {
    badge: 'Linux x64 · AppImage / .deb / .rpm',
    formats: [
      {
        id: 'AppImage' as LinuxFormatId,
        label: 'AppImage',
        distro: 'Universal · Works on all distros',
        size: '~105 MB',
        fileName: 'Densho-1.0.0.AppImage',
        url: 'https://github.com/rajesh5574/DENSHO/releases/download/v1.1.0/Densho-1.0.0.AppImage',
        installHint: 'chmod +x Densho-1.0.0.AppImage && ./Densho-1.0.0.AppImage',
      },
      {
        id: 'deb' as LinuxFormatId,
        label: '.deb',
        distro: 'Ubuntu · Debian · Linux Mint',
        size: '~85 MB',
        fileName: 'densho_1.0.0_amd64.deb',
        url: 'https://github.com/rajesh5574/DENSHO/releases/download/v1.1.0/densho_1.0.0_amd64.deb',
        installHint: 'sudo dpkg -i densho_1.0.0_amd64.deb',
      },
      {
        id: 'rpm' as LinuxFormatId,
        label: '.rpm',
        distro: 'Fedora · RHEL · openSUSE',
        size: '~85 MB',
        fileName: 'densho-1.0.0.x86_64.rpm',
        url: 'https://github.com/rajesh5574/DENSHO/releases/download/v1.1.0/densho-1.0.0.x86_64.rpm',
        installHint: 'sudo rpm -i densho-1.0.0.x86_64.rpm',
      },
    ] as LinuxFormatOption[],
  },
};

@Component({
  selector: 'app-download',
  standalone: true,
  imports: [RouterModule, CommonModule],
  templateUrl: './download.component.html',
  styleUrls: ['./download.component.css']
})
export class DownloadComponent implements AfterViewInit {

  selectedOs: DownloadOs = this.detectOs();
  selectedLinuxFormat: LinuxFormatId = 'AppImage';
  downloading = false;
  downloaded = false;
  copiedCommand = false;
  downloadError: string | null = null;
  readonly releasesPage = RELEASES_PAGE;
  readonly windowsInfo = DOWNLOAD_CONFIG.windows;
  readonly linuxFormats = DOWNLOAD_CONFIG.linux.formats;
  activeSteps: Array<{ num: string; title: string; desc: string }> = [];

  constructor() {
    this.updateActiveSteps();
  }

  private detectOs(): DownloadOs {
    if (typeof navigator !== 'undefined' && /linux/i.test(navigator.userAgent) && !/android/i.test(navigator.userAgent)) {
      return 'linux';
    }
    return 'windows';
  }

  get activeLinuxFormat(): LinuxFormatOption {
    return this.linuxFormats.find((f) => f.id === this.selectedLinuxFormat) || this.linuxFormats[0];
  }

  get activeFileName(): string {
    return this.selectedOs === 'windows' ? this.windowsInfo.fileName : this.activeLinuxFormat.fileName;
  }

  get activeSize(): string {
    return this.selectedOs === 'windows' ? this.windowsInfo.size : this.activeLinuxFormat.size;
  }

  get activeButtonLabel(): string {
    return this.selectedOs === 'windows'
      ? 'Download Densho.1.0.0.exe'
      : `Download ${this.activeLinuxFormat.label}`;
  }

  private updateActiveSteps(): void {
    if (this.selectedOs === 'linux') {
      this.activeSteps = [
        {
          num: '01',
          title: 'Choose package format',
          desc: 'Select AppImage for any distro, .deb for Ubuntu/Debian, or .rpm for Fedora/RHEL.'
        },
        {
          num: '02',
          title: 'Download release asset',
          desc: `Save ${this.activeLinuxFormat.fileName} directly from GitHub Releases—no login needed.`
        },
        {
          num: '03',
          title: 'Install or launch',
          desc: `Run the command below to install or launch your ${this.activeLinuxFormat.label} package.`
        },
        {
          num: '04',
          title: 'Build natively',
          desc: 'On Linux, Densho builds Linux apps directly with zero Docker setup required.'
        },
      ];
      return;
    }

    this.activeSteps = [
      {
        num: '01',
        title: 'Download Densho',
        desc: 'Save Densho.1.0.0.exe directly from GitHub Releases—free for personal and commercial use.'
      },
      {
        num: '02',
        title: 'Launch immediately',
        desc: 'Open the executable directly. If SmartScreen shows an unsigned warning, click "More info" then "Run anyway."'
      },
      {
        num: '03',
        title: 'Package Windows apps',
        desc: 'Choose URL or Folder Mode, pick your app name and icon, and compile native Windows .exe installers.'
      },
      {
        num: '04',
        title: 'Optional Linux output',
        desc: 'Keep Docker Desktop open in the background on Windows to compile real AppImage, .deb, and .rpm packages.'
      },
    ];
  }

  trackByStep(_index: number, step: { num: string }): string {
    return step.num;
  }

  specs = [
    { label: 'Supported Hosts', value: 'Windows 10 / 11 (64-bit) · Linux x64' },
    { label: 'Download Size', value: 'Approx. 85–105 MB' },
    { label: 'Architecture', value: 'x64 (AMD64)' },
    { label: 'Build Engine', value: 'Electron 28 + electron-builder' },
    { label: 'Windows Builds', value: 'Native (requires Node.js on PATH)' },
    { label: 'Linux Builds', value: 'Native on Linux · Docker Desktop on Windows' },
    { label: 'License', value: 'Free for commercial use' },
    { label: 'Target Outputs', value: 'NSIS (.exe) · AppImage · .deb · .rpm' },
  ];

  selectOs(os: DownloadOs): void {
    this.selectedOs = os;
    this.downloaded = false;
    this.copiedCommand = false;
    this.downloadError = null;
    this.updateActiveSteps();
  }

  selectLinuxFormat(id: LinuxFormatId): void {
    this.selectedLinuxFormat = id;
    this.downloaded = false;
    this.copiedCommand = false;
    this.downloadError = null;
    this.updateActiveSteps();
  }

  async copyInstallCommand(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.activeLinuxFormat.installHint);
      this.copiedCommand = true;
      setTimeout(() => (this.copiedCommand = false), 2000);
    } catch { }
  }

  quickDownload(os: DownloadOs): void {
    this.selectOs(os);
    if (os === 'windows') {
      this.startDownload();
    } else {
      const el = document.querySelector('.dl-hero');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  async startDownload(): Promise<void> {
    this.downloading = true;
    this.downloaded = false;
    this.downloadError = null;

    try {
      const url = this.selectedOs === 'windows' ? this.windowsInfo.url : this.activeLinuxFormat.url;
      const fileName = this.activeFileName;
      if (!url) {
        window.open(RELEASES_PAGE, '_blank', 'noopener,noreferrer');
        this.downloaded = true;
        return;
      }

      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      this.downloaded = true;
    } catch {
      this.downloadError = 'Unable to start the download automatically. Please use the GitHub Releases link below.';
    } finally {
      this.downloading = false;
    }
  }

  ngAfterViewInit(): void {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) e.target.classList.add('visible');
      });
    }, { threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
  }
}
