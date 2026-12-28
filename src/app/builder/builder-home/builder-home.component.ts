import { Component, AfterViewInit, OnInit, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { BuildEnvStatus, ElectronService, NodeCheckResult } from '../../shared/services/electron.service';

@Component({
  selector: 'app-builder-home',
  standalone: true,
  imports: [RouterModule, CommonModule],
  templateUrl: './builder-home.component.html',
  styleUrls: ['./builder-home.component.css']
})
export class BuilderHomeComponent implements OnInit, AfterViewInit {
  private electron = inject(ElectronService);
  nodeStatus: NodeCheckResult | null = null;
  buildEnv: BuildEnvStatus | null = null;

  async ngOnInit(): Promise<void> {
    this.buildEnv = await this.electron.checkBuildEnv();
    this.nodeStatus = this.buildEnv.node;
  }

  modes = [
    {
      id: 'url',
      icon: 'fa-solid fa-globe',
      title: 'URL Mode',
      subtitle: 'Wrap a live website',
      desc: 'Convert any live web application into a native Windows desktop app. The app loads your URL inside a dedicated Electron window.',
      tag: 'Needs internet at runtime',
      tagType: 'warning',
      points: [
        'Works with any publicly accessible URL',
        'App opens like a native desktop window',
        'Custom name, icon and output path',
        'Internet required to run the generated app',
      ],
      route: '/builder/url',
      cta: 'Start with URL Mode'
    },
    {
      id: 'folder',
      icon: 'fa-solid fa-folder-open',
      title: 'Folder Mode',
      subtitle: 'Bundle a local project',
      desc: 'Package your locally built web project into a fully offline Windows executable. No internet required to run the generated app.',
      tag: 'Fully offline',
      tagType: 'success',
      points: [
        'Works with any built project folder',
        'Folder must contain an index.html',
        'Generated app works completely offline',
        'Perfect for client deliverables',
      ],
      route: '/builder/folder',
      cta: 'Start with Folder Mode'
    }
  ];

  ngAfterViewInit(): void {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) e.target.classList.add('visible');
      });
    }, { threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
  }

  openWebsite() {
    // Opens in default browser via Electron shell
    if (window.densho && window.densho.openExternal) {
      window.densho.openExternal('https://densho.app');
    } else {
      window.open('https://densho.app', '_blank');
    }
  }

}