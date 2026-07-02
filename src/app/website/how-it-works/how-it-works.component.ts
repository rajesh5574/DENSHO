import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-how-it-works',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './how-it-works.component.html',
  styleUrl: './how-it-works.component.css'
})
export class HowItWorksComponent {
  stages = [
    {
      num: '01',
      title: 'Input Staging',
      tag: 'Preparation',
      desc: 'Provide either a live HTTP/HTTPS application URL or a compiled production directory containing index.html. Densho validates inputs locally and stages clean build files in an isolated temporary workspace.'
    },
    {
      num: '02',
      title: 'Manifest & Asset Generation',
      tag: 'Configuration',
      desc: 'Densho generates a hardened Electron entry script (main.js), patches relative base paths for bundled SPAs, copies your custom PNG/ICO branding icon, and writes the target package.json manifest.'
    },
    {
      num: '03',
      title: 'Packaging & Output',
      tag: 'Delivery',
      desc: 'electron-builder compiles your desktop package with live stdout/stderr streaming in the builder console, outputting a ready-to-distribute Windows NSIS installer (.exe) or configured Linux packages.'
    }
  ];

  modes = [
    {
      title: 'URL Mode',
      badge: 'Live Web App',
      desc: 'Best for SaaS dashboards, internal portals, and hosted platforms that need a dedicated taskbar app window.',
      items: [
        'Loads remote HTTPS endpoints with web security enabled',
        'Preserves centralized web deployments and instant updates',
        'Requires active internet connectivity at runtime'
      ],
      route: '/docs'
    },
    {
      title: 'Folder Mode',
      badge: 'Bundled Assets',
      desc: 'Best for Angular, React, Vue, Vite, or static HTML builds delivered as standalone desktop software.',
      items: [
        'Packages compiled dist/ assets directly into the installer',
        'Automatically normalizes <base href="./"> for file resolution',
        'Generated desktop application runs completely offline'
      ],
      route: '/docs'
    }
  ];
}
