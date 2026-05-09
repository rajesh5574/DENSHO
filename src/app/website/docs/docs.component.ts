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
    { id: 'getting-started', label: 'Getting Started', icon: '🚀' },
    { id: 'url-mode',        label: 'URL Mode',        icon: '🌐' },
    { id: 'folder-mode',     label: 'Folder Mode',     icon: '📂' },
    { id: 'configuration',   label: 'Configuration',   icon: '⚙️' },
    { id: 'pros-cons',       label: 'Pros & Cons',     icon: '⚖️' },
    { id: 'limitations',     label: 'Limitations',     icon: '⚠️' },
    { id: 'faq',             label: 'FAQ',              icon: '💬' },
  ];

  faqs = [
    {
      q: 'Is Densho completely free?',
      a: 'Yes. Densho is free to download and use with no usage limits, no account and no hidden costs.',
      open: false
    },
    {
      q: 'Will URL mode work with any website?',
      a: 'URL mode works with most web applications. Sites with strict CSP headers or Electron blocking may not display correctly.',
      open: false
    },
    {
      q: 'Does folder mode need an internet connection?',
      a: 'No. Folder mode is completely offline. Your files never leave your machine.',
      open: false
    },
    {
      q: 'Why is the output file large?',
      a: 'Densho uses Electron which bundles a full browser engine. This is standard for apps like VS Code and Slack.',
      open: false
    },
    {
      q: 'Will antivirus flag my generated app?',
      a: 'Some antivirus tools flag unsigned executables. Code signing support is on our roadmap.',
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