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
      title: 'Local Build Engine',
      desc: 'The entire build process runs on your machine using Electron under the hood. No uploads. No servers. No internet required for folder builds.',
      icon: 'bi bi-cpu', // engine / processing
    },
    {
      title: 'Two Build Modes',
      desc: 'URL mode wraps any live website into a desktop window. Folder mode bundles your local build files into a fully offline executable. You pick.',
      icon: 'bi bi-layers', // multiple modes/layers
    },
    {
      title: 'Complete Brand Control',
      desc: 'Define your app name, choose your icon, set your exact output path. The final product carries zero Densho branding — it is entirely yours.',
      icon: 'bi bi-palette', // customization / branding
    },
    {
      title: 'Genuine Windows Output',
      desc: 'The result is a real installable .exe — not a script, not a launcher. A proper Windows application your users can install and trust.',
      icon: 'bi bi-windows', // Windows app
    },
    {
      title: 'Live Build Console',
      desc: 'Watch every step of the build process in real time. Full transparency from dependency install to final packaging — no black boxes.',
      icon: 'bi bi-terminal', // console/logs
    },
    {
      title: 'Built for Professionals',
      desc: 'Designed for developers, agencies and teams who need to deliver desktop apps without learning a new stack or changing their workflow.',
      icon: 'bi bi-people', // professionals/team
    },
  ];

  steps = [
    {
      number: '01',
      title: 'Select your source',
      desc: 'Choose URL mode to wrap any live web application, or Folder mode to package your locally built project. Both paths lead to the same result — a native Windows app.',
    },
    {
      number: '02',
      title: 'Configure your application',
      desc: 'Set your application name, upload your icon, and define where the final .exe should be saved. Every detail is in your hands.',
    },
    {
      number: '03',
      title: 'Build and deliver',
      desc: 'Hit build. Densho invokes the local build engine, streams live progress logs, and delivers your finished Windows executable — ready to ship.',
    },
  ];

  faqs = [
    {
      question: 'Is Densho completely free?',
      answer: 'Yes. Densho is free to download and use with no usage limits, no account and no hidden costs.',
      open: false
    },
    {
      question: 'Will URL mode work with any website?',
      answer: 'URL mode works with the majority of web applications. Sites that enforce strict security headers or block external rendering may have limited compatibility.',
      open: false
    },
    {
      question: 'Does folder mode need an internet connection?',
      answer: 'No. Folder mode operates entirely offline. Your files stay on your machine from start to finish.',
      open: false
    },
    {
      question: 'Why is the output file large?',
      answer: 'Densho uses Electron, which bundles a lightweight browser engine with your app. This is standard for all Electron-based desktop applications including VS Code and Slack.',
      open: false
    },
    {
      question: 'Will antivirus software flag my app?',
      answer: 'Some antivirus tools flag unsigned executables by default. This is a known limitation of unsigned builds. Code signing support is on our roadmap.',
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