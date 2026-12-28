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
  /** Direct GitHub Release asset URL; falls back to releasesPage when empty */
  url: string;
  installHint: string;
}

/**
 * Free-hosting config (GitHub Releases — up to 2 GB per file at ₹0).
 * After pushing tag `v1.1.0` and GitHub Actions finishes publishing,
 * paste the generated Linux asset URLs below to enable one-click direct downloads.
 */
const RELEASES_PAGE = 'https://github.com/rajesh5574/DENSHO/releases';

const DOWNLOAD_CONFIG = {
  windows: {
    fileName: 'DenshoSetup.exe',
    url: 'https://github.com/rajesh5574/DENSHO/releases/download/1.0.0/DenshoSetup.exe',
    size: '~91 MB',
    badge: 'Windows 10 / 11 · 64-bit Installer',
  },
  linux: {
    badge: 'Linux x64 · AppImage / .deb / .rpm',
    formats: [
      {
        id: 'AppImage' as LinuxFormatId,
        label: 'AppImage',
        distro: 'Universal (All distros)',
        size: '~105 MB',
        fileName: 'Densho-1.1.0.AppImage',
        url: '',
        installHint: 'chmod +x Densho-*.AppImage && ./Densho-*.AppImage',
      },
      {
        id: 'deb' as LinuxFormatId,
        label: '.deb',
        distro: 'Ubuntu / Debian / Mint',
        size: '~85 MB',
        fileName: 'densho_1.1.0_amd64.deb',
        url: '',
        installHint: 'sudo dpkg -i densho_*_amd64.deb',
      },
      {
        id: 'rpm' as LinuxFormatId,
        label: '.rpm',
        distro: 'Fedora / RHEL / openSUSE',
        size: '~85 MB',
        fileName: 'densho-1.1.0.x86_64.rpm',
        url: '',
        installHint: 'sudo rpm -i densho-*.x86_64.rpm',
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
  downloadError: string | null = null;
  readonly releasesPage = RELEASES_PAGE;
  readonly linuxFormats = DOWNLOAD_CONFIG.linux.formats;

  private detectOs(): DownloadOs {
    if (typeof navigator !== 'undefined' && /linux/i.test(navigator.userAgent) && !/android/i.test(navigator.userAgent)) {
      return 'linux';
    }
    return 'windows';
  }

  get activeLinuxFormat(): LinuxFormatOption {
    return this.linuxFormats.find((f) => f.id === this.selectedLinuxFormat) || this.linuxFormats[0];
  }

  get activeSize(): string {
    return this.selectedOs === 'windows' ? DOWNLOAD_CONFIG.windows.size : this.activeLinuxFormat.size;
  }

  get activeBadge(): string {
    return this.selectedOs === 'windows' ? DOWNLOAD_CONFIG.windows.badge : DOWNLOAD_CONFIG.linux.badge;
  }

  get activeButtonLabel(): string {
    if (this.selectedOs === 'windows') {
      return 'Download for Windows';
    }
    return this.activeLinuxFormat.url
      ? `Download ${this.activeLinuxFormat.label} for Linux`
      : `Get ${this.activeLinuxFormat.label} on GitHub Releases`;
  }

  get activeSteps() {
    if (this.selectedOs === 'linux') {
      return [
        {
          num: '01',
          title: 'Choose your package format',
          desc: 'Pick AppImage for any distro, .deb for Ubuntu/Debian, or .rpm for Fedora/RHEL.'
        },
        {
          num: '02',
          title: 'Download the package',
          desc: 'Save the Linux release asset directly from GitHub Releases—no account required.'
        },
        {
          num: '03',
          title: 'Install or make executable',
          desc: `Run: ${this.activeLinuxFormat.installHint}`
        },
        {
          num: '04',
          title: 'Build natively with zero Docker',
          desc: 'On Linux, Densho builds both AppImage/.deb/.rpm packages natively right on your machine.'
        },
      ];
    }

    return [
      {
        num: '01',
        title: 'Download the installer',
        desc: 'Save DenshoSetup.exe to your machine directly from this release page—no account registration or license key required.'
      },
      {
        num: '02',
        title: 'Run Windows setup',
        desc: 'Launch DenshoSetup.exe and choose your installation directory. If SmartScreen prompts for an unsigned publisher, select "More info" then "Run anyway."'
      },
      {
        num: '03',
        title: 'Launch Densho Builder',
        desc: 'Open Densho from your desktop shortcut or Start menu. Windows app packaging works out of the box.'
      },
      {
        num: '04',
        title: 'Optional: enable Linux output',
        desc: 'To also build Linux packages (.AppImage, .deb, .rpm) from Windows, simply keep Docker Desktop open in the background.'
      },
    ];
  }

  specs = [
    { label: 'Host OS', value: 'Windows 10 / 11 (64-bit) · Linux x64' },
    { label: 'Installer Size', value: 'Approx. 85–120 MB' },
    { label: 'Architecture', value: 'x64' },
    { label: 'Build Engine', value: 'Electron 28 + electron-builder' },
    { label: 'Windows Builds', value: 'Native (requires Node.js on PATH)' },
    { label: 'Linux Builds', value: 'Native on Linux · Docker Desktop on Windows' },
    { label: 'License', value: 'Free for commercial use' },
    { label: 'Target Outputs', value: 'NSIS (.exe) · AppImage · .deb · .rpm' },
  ];

  selectOs(os: DownloadOs): void {
    this.selectedOs = os;
    this.downloaded = false;
    this.downloadError = null;
  }

  selectLinuxFormat(id: LinuxFormatId): void {
    this.selectedLinuxFormat = id;
    this.downloaded = false;
    this.downloadError = null;
  }

  async startDownload(): Promise<void> {
    this.downloading = true;
    this.downloaded = false;
    this.downloadError = null;

    try {
      if (this.selectedOs === 'linux') {
        const fmt = this.activeLinuxFormat;
        if (!fmt.url) {
          window.open(RELEASES_PAGE, '_blank', 'noopener,noreferrer');
          this.downloaded = true;
          return;
        }
        this.triggerAnchorDownload(fmt.url, fmt.fileName);
        this.downloaded = true;
        return;
      }

      const { url, fileName } = DOWNLOAD_CONFIG.windows;
      const isExternal = /^https?:\/\//i.test(url);
      if (!isExternal) {
        const response = await fetch(url, { method: 'HEAD' });
        if (!response.ok) {
          throw new Error('Installer not available.');
        }
      }
      this.triggerAnchorDownload(url, fileName);
      this.downloaded = true;
    } catch {
      this.downloadError = 'The installer file could not be reached right now. Please try the GitHub Releases link below.';
    } finally {
      this.downloading = false;
    }
  }

  private triggerAnchorDownload(url: string, fileName: string): void {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    if (/^https?:\/\//i.test(url)) {
      link.rel = 'noopener noreferrer';
    }
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
