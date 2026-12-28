import { Component, AfterViewInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-features',
  standalone: true,
  imports: [RouterModule, CommonModule],
  templateUrl: './features.component.html',
  styleUrls: ['./features.component.css']
})
export class FeaturesComponent implements AfterViewInit {

  features = [
    {
      number: '01',
      title: 'Local-First Build Engine',
      desc: 'Packaging executes entirely on your workstation through Electron and electron-builder. Application source files, icons, and configuration never leave your environment.',
      detail: 'Orchestrated via Node.js child_process using the same desktop runtime behind VS Code, Slack, and Discord.',
      stat: '100%', statLabel: 'Local execution',
      tag: 'Core Engine'
    },
    {
      number: '02',
      title: 'Dual Packaging Modes',
      desc: 'Choose URL Mode to deliver a dedicated desktop client for a live web service, or Folder Mode to package compiled assets into a self-contained offline executable.',
      detail: 'URL Mode leverages BrowserWindow.loadURL() with web security enabled; Folder Mode stages assets and patches base href for local loadFile() resolution.',
      stat: '2', statLabel: 'Build modes',
      tag: 'Architecture'
    },
    {
      number: '03',
      title: 'White-Label Brand Ownership',
      desc: 'Assign your product name, custom PNG/ICO icon, initial window size, and output directory. Distributed installers carry zero third-party Densho branding.',
      detail: 'App metadata maps cleanly into the generated package.json manifest and electron-builder target configuration.',
      stat: '0', statLabel: 'Third-party branding',
      tag: 'Brand Control'
    },
    {
      number: '04',
      title: 'Production Windows & Linux Outputs',
      desc: 'Generate standard Windows NSIS installers (.exe) with desktop and Start Menu shortcuts, alongside real Linux packages in AppImage, .deb, and .rpm formats—powered natively on Linux or automatically via Docker Desktop on Windows.',
      detail: 'Targets 64-bit desktop environments with automatic .ico-to-PNG icon conversion, valid fpm maintainer metadata, and cached container layers for fast rebuilds.',
      stat: 'Win / Linux', statLabel: 'Target outputs',
      tag: 'Distribution'
    },
    {
      number: '05',
      title: 'Transparent Build Telemetry',
      desc: 'Inspect every step of the packaging pipeline in real time—from asset staging and base href patching to dependency installation and installer compilation.',
      detail: 'Child-process stdout and stderr streams are piped over Electron IPC directly into the live builder console.',
      stat: 'Live', statLabel: 'Pipeline logs',
      tag: 'Observability'
    },
    {
      number: '06',
      title: 'Framework-Agnostic Integration',
      desc: 'Compatible with any modern web stack that outputs static HTML/JS/CSS bundles—including Angular, React, Vue, Svelte, Vite, and static sites.',
      detail: 'No SDKs, desktop-specific rewrites, or runtime vendor lock-in required to ship desktop versions of existing web products.',
      stat: '∞', statLabel: 'Build quota',
      tag: 'Workflow'
    },
  ];

  comparisons = [
    { label: 'Uploads project to cloud servers', densho: false, others: true  },
    { label: 'Requires account or subscription', densho: false, others: true  },
    { label: 'Self-contained offline apps',      densho: true,  others: false },
    { label: 'Full white-label ownership',       densho: true,  others: false },
    { label: 'Live build console & logs',        densho: true,  others: false },
    { label: 'Unlimited commercial builds',      densho: true,  others: false },
    { label: 'Local workstation execution',      densho: true,  others: false },
    { label: 'Standard NSIS .exe installers',    densho: true,  others: true  },
  ];

  activeFeature = 0;

  setActive(i: number) { this.activeFeature = i; }

  ngAfterViewInit(): void {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) e.target.classList.add('visible');
      });
    }, { threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
  }
}