import { Component, AfterViewInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterModule, CommonModule],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.css']
})
export class LandingComponent implements AfterViewInit {

  features = [
    {
      title: 'Local-First Build Engine',
      desc: 'Every build executes directly on your workstation through Electron and electron-builder. Source code, assets, and branding never leave your machine.',
      icon: 'fa-solid fa-microchip',
    },
    {
      title: 'Dual Packaging Modes',
      desc: 'Wrap a hosted web application as a dedicated desktop client with URL Mode, or bundle a compiled front-end build into a self-contained app with Folder Mode.',
      icon: 'fa-solid fa-layer-group',
    },
    {
      title: 'White-Label Brand Control',
      desc: 'Configure your application name, custom icon, window dimensions, and output destination. Generated installers ship exclusively under your brand.',
      icon: 'fa-solid fa-palette',
    },
    {
      title: 'Production Installers',
      desc: 'Output standard Windows NSIS installers (.exe) and genuine Linux packages (AppImage, .deb, .rpm)—built natively on Linux or automatically through Docker Desktop on Windows.',
      icon: 'fa-brands fa-windows',
    },
    {
      title: 'Real-Time Build Telemetry',
      desc: 'Monitor every stage of packaging—file staging, dependency setup, and installer compilation—directly inside a transparent live console.',
      icon: 'fa-solid fa-terminal',
    },
    {
      title: 'Framework-Agnostic Workflow',
      desc: 'Ship desktop clients from Angular, React, Vue, Vite, or static HTML without rewriting business logic or adopting a separate desktop framework.',
      icon: 'fa-solid fa-users',
    },
  ];

  steps = [
    {
      number: '01',
      title: 'Select your application source',
      desc: 'Choose URL Mode for a live web platform or Folder Mode for a compiled production directory containing index.html.',
    },
    {
      number: '02',
      title: 'Define brand & platform targets',
      desc: 'Specify the product name, application icon, default window geometry, target platforms, and output directory.',
    },
    {
      number: '03',
      title: 'Package and distribute',
      desc: 'Start the local build, follow real-time console output, and retrieve a clean, installable desktop package ready for deployment.',
    },
  ];

  faqs = [
    {
      question: 'Is Densho licensed for commercial and client projects?',
      answer: 'Yes. Densho is free to use for internal tools, SaaS clients, and commercial deliverables with no seat fees, account sign-up, or build caps.',
      open: false
    },
    {
      question: 'Does URL Mode support every web application?',
      answer: 'URL Mode supports standard HTTPS web applications. Properties that enforce strict framing or Content-Security-Policy restrictions may limit embedded window rendering.',
      open: false
    },
    {
      question: 'Does the packaged app require internet access?',
      answer: 'Applications packaged with Folder Mode run entirely offline from local bundled assets. URL Mode clients load remote content and require connectivity at runtime.',
      open: false
    },
    {
      question: 'Why are generated executables typically 80–150 MB?',
      answer: 'Densho packages applications with Electron, bundling a dedicated Chromium runtime and Node.js layer—the same architecture powering VS Code, Slack, and Discord.',
      open: false
    },
    {
      question: 'How should we handle SmartScreen or antivirus prompts?',
      answer: 'Unsigned Windows executables may trigger default SmartScreen warnings during initial launch. For wide public distribution, signing generated binaries with an Authenticode certificate is recommended.',
      open: false
    },
  ];

  toggleFaq(index: number) {
    this.faqs[index].open = !this.faqs[index].open;
  }

  ngAfterViewInit(): void {
    this.initCanvas();
    this.initScrollReveal();
  }

  initScrollReveal() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
        }
      });
    }, { threshold: 0.1 });

    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
  }

  initCanvas() {
    const canvas = document.getElementById('hero-canvas') as HTMLCanvasElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let width = canvas.width = window.innerWidth;
    let height = canvas.height = window.innerHeight;
    let animId: number;

    window.addEventListener('resize', () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    // Particles
    const PARTICLE_COUNT = 60;
    interface Particle {
      x: number; y: number;
      vx: number; vy: number;
      radius: number; opacity: number;
    }

    const particles: Particle[] = Array.from({ length: PARTICLE_COUNT }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      radius: Math.random() * 2 + 1,
      opacity: Math.random() * 0.4 + 0.1,
    }));

    const CONNECTION_DISTANCE = 140;

    function draw() {
      ctx.clearRect(0, 0, width, height);

      // Move + draw particles
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(13,148,136,${p.opacity})`;
        ctx.fill();
      }

      // Draw connections
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < CONNECTION_DISTANCE) {
            const alpha = (1 - dist / CONNECTION_DISTANCE) * 0.15;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(13,148,136,${alpha})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }

      animId = requestAnimationFrame(draw);
    }

    draw();
  }
}