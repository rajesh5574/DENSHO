import { Component, AfterViewInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';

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

  steps = [
    {
      num: '01',
      title: 'Download the installer',
      desc: 'Click the download button above. The Densho installer will save to your Downloads folder automatically.'
    },
    {
      num: '02',
      title: 'Run the installer',
      desc: 'Open DenshoSetup.exe from your Downloads folder. Windows may show a SmartScreen prompt — click "More info" then "Run anyway" for unsigned software.'
    },
    {
      num: '03',
      title: 'Launch Densho',
      desc: 'Once installed, open Densho from your desktop shortcut or Start menu. You are ready to build your first desktop app.'
    },
    {
      num: '04',
      title: 'Pick a mode and build',
      desc: 'Choose URL mode to wrap a live website or Folder mode to bundle your local project. Set your name, icon, path — and hit Build.'
    },
  ];

  specs = [
    { label: 'Platform', value: 'Windows 10 / 11 (64-bit)' },
    { label: 'File size', value: '~120 MB' },
    { label: 'Architecture', value: 'x64' },
    { label: 'Runtime', value: 'Electron + Node.js (bundled)' },
    { label: 'Prerequisites', value: 'None — everything is bundled' },
    { label: 'Version', value: '1.0.0 beta' },
    { label: 'License', value: 'Free to use' },
    { label: 'Output format', value: 'Windows .exe (NSIS installer)' },
  ];

  startDownload() {
    this.downloading = true;
    setTimeout(() => {
      const link = document.createElement('a');
      link.href = 'assets/downloads/DenshoSetup-1.0.exe';
      link.download = 'DenshoSetup.exe';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      this.downloading = false;
      this.downloaded = true;
    }, 1000);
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