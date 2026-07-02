import { Component, AfterViewInit, HostListener } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-docs',
  standalone: true,
  imports: [RouterModule, CommonModule],
  templateUrl: './docs.component.html',
  styleUrls: ['./docs.component.css']
})
export class DocsComponent implements AfterViewInit {

  activeSection = 'getting-started';

  sections = [
    { id: 'getting-started', label: 'Getting Started', icon: 'fa-solid fa-rocket' },
    { id: 'url-mode',        label: 'URL Mode',        icon: 'fa-solid fa-globe' },
    { id: 'folder-mode',     label: 'Folder Mode',     icon: 'fa-solid fa-folder-open' },
    { id: 'configuration',   label: 'Configuration',   icon: 'fa-solid fa-gear' },
    { id: 'pros-cons',       label: 'Pros & Cons',     icon: 'fa-solid fa-scale-balanced' },
    { id: 'limitations',     label: 'Limitations',     icon: 'fa-solid fa-triangle-exclamation' },
    { id: 'faq',             label: 'FAQ',             icon: 'fa-solid fa-comments' },
  ];

  faqs = [
    {
      q: 'Is Densho free for commercial and client delivery?',
      a: 'Yes. Densho is free to download and use across internal, agency, and commercial projects with no account requirements or build limits.',
      open: false
    },
    {
      q: 'Will URL Mode work with every web application?',
      a: 'URL Mode supports standard HTTP/HTTPS web apps. Sites enforcing strict X-Frame-Options or Content-Security-Policy headers may restrict embedded rendering.',
      open: false
    },
    {
      q: 'Do Folder Mode applications work offline?',
      a: 'Yes. Folder Mode bundles your compiled static assets directly inside the packaged desktop application so it runs offline at runtime. Note that Densho requires internet access during the initial npm install step when assembling the temporary build environment.',
      open: false
    },
    {
      q: 'Why is the generated installer between 80 MB and 150 MB?',
      a: 'Each packaged app includes Electron (Chromium + Node.js) to guarantee consistent rendering and desktop integration—the same model used by VS Code, Slack, and Discord.',
      open: false
    },
    {
      q: 'Why do unsigned builds trigger SmartScreen warnings?',
      a: 'Windows SmartScreen flags unsigned executables until they establish publisher reputation or are signed with a code-signing certificate. Signed builds eliminate this prompt for public distribution.',
      open: false
    },
  ];

  toggleFaq(i: number) {
    this.faqs[i].open = !this.faqs[i].open;
  }

  scrollTo(id: string) {
    this.activeSection = id;
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  @HostListener('window:scroll', [])
  onScroll() {
    for (const sec of this.sections) {
      const el = document.getElementById(sec.id);
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= 120 && rect.bottom > 120) {
          this.activeSection = sec.id;
        }
      }
    }
  }

  ngAfterViewInit(): void {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) e.target.classList.add('visible');
      });
    }, { threshold: 0.06 });
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
  }
}