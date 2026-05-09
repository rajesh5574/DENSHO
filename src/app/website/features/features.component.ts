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
      title: 'Local Build Engine',
      desc: 'The entire build process runs on your machine using Electron under the hood. No uploads. No servers. No internet required for folder builds. Your data never leaves your machine.',
      detail: 'Powered by electron-builder running via Node.js child_process — same engine used by VS Code and Slack.',
      stat: '100%', statLabel: 'Local execution',
      tag: 'Core Engine'
    },
    {
      number: '02',
      title: 'Two Powerful Build Modes',
      desc: 'URL mode wraps any live website into a desktop window. Folder mode bundles your local build files into a fully offline executable. Both paths, one professional tool.',
      detail: 'URL mode uses Electron BrowserWindow.loadURL(). Folder mode uses loadFile() with your bundled assets copied locally.',
      stat: '2', statLabel: 'Build modes',
      tag: 'Flexibility'
    },
    {
      number: '03',
      title: 'Complete Brand Control',
      desc: 'Define your app name, choose your icon, set your exact output path. The final product carries zero Densho branding — it is entirely yours to ship and distribute.',
      detail: 'App name maps directly to package.json. Icon is injected via electron-builder config. Output path is fully user-defined.',
      stat: '0', statLabel: 'Densho branding',
      tag: 'Your Brand'
    },
    {
      number: '04',
      title: 'Genuine Windows Output',
      desc: 'The result is a real installable .exe — not a script, not a launcher. A proper Windows application your users can install, pin to taskbar, and trust.',
      detail: 'electron-builder produces a full NSIS installer — the same format used by professional Windows software worldwide.',
      stat: '.exe', statLabel: 'Real installer',
      tag: 'Output'
    },
    {
      number: '05',
      title: 'Live Build Console',
      desc: 'Watch every step of the build process in real time. Full transparency from dependency install to final packaging — no black boxes, no guessing, no waiting blindly.',
      detail: 'Build logs are streamed via child_process stdout directly into the Angular UI as they happen.',
      stat: 'Live', statLabel: 'Build logs',
      tag: 'Transparency'
    },
    {
      number: '06',
      title: 'Built for Professionals',
      desc: 'Designed for developers, agencies and teams who need to deliver desktop apps without learning a new stack or disrupting their existing development workflow.',
      detail: 'Works with any web stack — React, Angular, Vue, plain HTML. If it builds to a dist folder, Densho can wrap it.',
      stat: '∞', statLabel: 'Build limit',
      tag: 'Professional'
    },
  ];

  comparisons = [
    { label: 'Requires cloud server',  densho: false, others: true  },
    { label: 'Needs account to use',   densho: false, others: true  },
    { label: 'Works fully offline',    densho: true,  others: false },
    { label: 'Your own branding',      densho: true,  others: false },
    { label: 'Live build logs',        densho: true,  others: false },
    { label: 'Free to use',            densho: true,  others: false },
    { label: 'Local build engine',     densho: true,  others: false },
    { label: 'Real .exe output',       densho: true,  others: true  },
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