import { Component, AfterViewInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';

/**
 * Free-hosting tip (Netlify / Cloudflare Pages / Vercel):
 * When deploying without bundling the ~91 MB installer into your site folder,
 * upload DenshoSetup.exe to GitHub Releases (free, up to 2 GB per file) and
 * replace `installerUrl` below with the direct release asset URL.
 */
const DOWNLOAD_CONFIG = {
  installerUrl: 'https://github.com/rajesh5574/DENSHO/releases/download/1.0.0/DenshoSetup.exe',
  fileName: 'DenshoSetup.exe',
};

@Component({
  selector: 'app-download',
  standalone: true,
  imports: [RouterModule, CommonModule],
  templateUrl: './download.component.html',
  styleUrls: ['./download.component.css']
})
export class DownloadComponent implements AfterViewInit {

  downloading = false;
  downloaded = false;
  downloadError: string | null = null;
  readonly isExternalDownload = /^https?:\/\//i.test(DOWNLOAD_CONFIG.installerUrl);

  steps = [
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
      desc: 'Open Densho from your desktop shortcut or Start menu. All core builder components are ready immediately upon launch.'
    },
    {
      num: '04',
      title: 'Configure & ship',
      desc: 'Select URL Mode or Folder Mode, assign your brand icon and window size, pick Windows or Linux targets, and generate your installer.'
    },
  ];

  specs = [
    { label: 'Host OS', value: 'Windows 10 / 11 (64-bit)' },
    { label: 'Installer Size', value: 'Approx. 120 MB' },
    { label: 'Architecture', value: 'x64' },
    { label: 'Build Engine', value: 'Electron 28 + electron-builder' },
    { label: 'Prerequisite', value: 'Node.js installed on PATH' },
    { label: 'Release Version', value: 'v1.0.0' },
    { label: 'License', value: 'Free for commercial use' },
    { label: 'Target Outputs', value: 'NSIS (.exe) · AppImage · .deb · .rpm' },
  ];

  async startDownload() {
    this.downloading = true;
    this.downloaded = false;
    this.downloadError = null;
    const { installerUrl, fileName } = DOWNLOAD_CONFIG;

    try {
      // External release hosts (e.g., GitHub Releases) may block HEAD via CORS,
      // so trigger the browser download directly for http(s) URLs.
      if (!this.isExternalDownload) {
        const response = await fetch(installerUrl, { method: 'HEAD' });
        if (!response.ok) {
          throw new Error('Installer file is not currently available at this deployment.');
        }
      }

      const link = document.createElement('a');
      link.href = installerUrl;
      link.download = fileName;
      if (this.isExternalDownload) {
        link.rel = 'noopener noreferrer';
      }
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      this.downloaded = true;
    } catch {
      this.downloadError = 'The installer file (DenshoSetup.exe) could not be found on this host. For Netlify deployments, host it on GitHub Releases and set DOWNLOAD_CONFIG.installerUrl in download.component.ts.';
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