import {
  Component, ElementRef, ViewChild,
  AfterViewInit, OnDestroy, NgZone, Inject, PLATFORM_ID
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

interface TimelineMilestone {
  period: string;
  dateRange: string;
  role: string;
  company: string;
  location: string;
  statusBadge: string;
  isCurrent: boolean;
  description: string;
  highlights: string[];
  tags: string[];
}

interface SkillCategory {
  domain: string;
  icon: string;
  description: string;
  skills: string[];
}

interface HighlightStat {
  target: number;
  suffix: string;
  prefix?: string;
  label: string;
  sublabel: string;
  currentDisplay: number;
}

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './about.component.html',
  styleUrl: './about.component.css'
})
export class AboutComponent implements AfterViewInit, OnDestroy {

  @ViewChild('aboutContainer') aboutContainerRef!: ElementRef<HTMLElement>;
  @ViewChild('timelineTrack') timelineTrackRef!: ElementRef<HTMLElement>;
  @ViewChild('timelineFill') timelineFillRef!: ElementRef<HTMLElement>;

  private triggers: ScrollTrigger[] = [];
  private gsapCtx: gsap.Context | null = null;
  private cleanups: (() => void)[] = [];
  private refreshTimers: ReturnType<typeof setTimeout>[] = [];
  private destroyed = false;
  private isBrowser: boolean;

  // ── Animated Numerical Stats ──────────────────────────────────────────
  readonly stats: HighlightStat[] = [
    { target: 3, suffix: '+', label: 'Years Experience', sublabel: 'Enterprise Frontend & UI Engineering', currentDisplay: 0 },
    { target: 3, suffix: '+', label: 'Production Apps', sublabel: 'Scalable Web & Mobile Architectures', currentDisplay: 0 },
    { target: 100, suffix: '%', label: 'Clean Architecture', sublabel: 'Modular, Testable & Type-Safe Code', currentDisplay: 0 },
    { target: 60, suffix: ' FPS', label: 'Smooth Performance', sublabel: 'Optimized Animations & Web Vitals', currentDisplay: 0 }
  ];

  // ── Scroll-Driven Career Timeline ─────────────────────────────────────
  readonly milestones: TimelineMilestone[] = [
    {
      period: 'OCT 2024 — PRESENT',
      dateRange: 'October 2024 — Present',
      role: 'Application Engineer',
      company: 'Datasirpi',
      location: 'Tirunelveli, Tamil Nadu, India',
      statusBadge: 'CURRENT ROLE · BANKING, ENTERPRISE & MOBILE',
      isCurrent: true,
      description: 'Building enterprise banking, fintech, and B2B platforms across YAP Admin Portal / Zube Books, VOLT Admin Portal, and ProjectNext using Angular (v12–v19), React Native, TypeScript, and Micro Frontend architecture.',
      highlights: [
        'Implemented Micro Frontend (MFE) architecture with Webpack Module Federation and Angular CLI on YAP Admin Portal / Zube Books, cutting build cycles by 30%',
        'Led the Angular v12 to v19 migration on VOLT Admin Portal with zero downtime and built an accessible Storybook UI library cutting UI dev time by 35%',
        'Reduced initial bundle payload by 25% via Lazy Loading & Code Splitting, integrated Azure Blob Storage receipt automation (~40% faster ops), and maintained >80% Jasmine/Karma coverage',
        'Developed ProjectNext mobile screens in React Native & TypeScript with Context API, offline persistence, memoization, and 60fps virtualized lists across 5+ concurrent sites'
      ],
      tags: ['Angular v12–v19', 'React Native', 'TypeScript', 'Micro Frontends', 'NgRx & RxJS', 'Storybook', 'Azure Blob', 'Jasmine & Karma']
    },
    {
      period: 'MAY 2023 — SEP 2024',
      dateRange: 'May 2023 — September 2024',
      role: 'Junior Frontend Developer',
      company: 'Zoi Fintech Private Limited',
      location: 'Tirunelveli, Tamil Nadu, India',
      statusBadge: 'WEALTH MANAGEMENT · REACT NATIVE',
      isCurrent: false,
      description: 'Engineered responsive mobile interfaces for the Jade Wealth Management platform in React Native and JavaScript (ES6+), converting Figma wireframes into real-time financial dashboards.',
      highlights: [
        'Converted Figma wireframes and interactive prototypes into responsive mobile UI screens in React Native and JavaScript (ES6+)',
        'Integrated real-time REST APIs for live market telemetry and portfolio feeds, optimizing polling intervals to reduce UI refresh latency by 30%',
        'Implemented client-side state management using Redux & Context API alongside secure JWT authentication, biometric login, and encrypted local storage',
        'Built reusable, memoized components and conducted cross-device debugging across iOS and Android platforms'
      ],
      tags: ['React Native', 'JavaScript (ES6+)', 'Redux & Context API', 'REST APIs', 'JWT & Biometric Auth', 'Figma to Code', 'iOS & Android']
    }
  ];

  // ── Interactive Tech Stack Categories ─────────────────────────────────
  readonly skillCategories: SkillCategory[] = [
    {
      domain: 'Frontend & Mobile Stack',
      icon: 'code',
      description: 'Modern web and cross-platform mobile frameworks paired with strictly typed JavaScript.',
      skills: ['Angular (v12–v19)', 'React.js', 'React Native', 'Next.js', 'TypeScript', 'JavaScript (ES6+)']
    },
    {
      domain: 'Angular, React & State Flow',
      icon: 'cpu',
      description: 'Reactive state containers, modular component architecture, guards, hooks, and API security.',
      skills: ['RxJS & NgRx', 'Redux & Context API', 'Reactive Forms & Guards', 'React Hooks & Router', 'Micro Frontend (MFE)', 'Webpack Module Federation']
    },
    {
      domain: 'UI Systems, Styling & APIs',
      icon: 'layout',
      description: 'Accessible component libraries, responsive styling, and high-throughput API integration.',
      skills: ['HTML5 & CSS3', 'SCSS', 'Angular Material', 'Storybook Design Systems', 'REST APIs & Interceptors', 'JWT Authentication']
    },
    {
      domain: 'Testing, DevOps & Delivery',
      icon: 'terminal',
      description: 'Automated TDD suites, CI/CD deployment pipelines, and agile engineering workflows.',
      skills: ['Jasmine, Karma & Jest', 'React Testing Library', 'Git & GitHub', 'Azure DevOps & Jenkins', 'ArgoCD & Postman', 'Jira · Agile/Scrum']
    }
  ];

  // ── Seamless Horizontal Scrolling Skills Tracks ───────────────────────
  readonly marqueeRowOne: string[] = [
    ...this.skillCategories[0].skills,
    ...this.skillCategories[1].skills
  ];

  readonly marqueeRowTwo: string[] = [
    ...this.skillCategories[2].skills,
    ...this.skillCategories[3].skills
  ];

  // ── Floating Orbital Badges ───────────────────────────────────────────
  readonly orbitalTags: string[] = [
    'Angular Specialist',
    'TypeScript 5.x',
    'Reactive Streams',
    'Angular Signals',
    'Clean Architecture',
    'Micro Frontends',
    'Pixel Perfection'
  ];

  constructor(
    private zone: NgZone,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;

    this.zone.runOutsideAngular(() => {
      // Wait a tick for initial layout, then refresh once Hero pin spacer settles
      const t1 = setTimeout(() => {
        if (!this.destroyed) {
          this.initAllAnimations();
        }
      }, 120);
      const t2 = setTimeout(() => {
        if (!this.destroyed) ScrollTrigger.refresh();
      }, 700);
      const t3 = setTimeout(() => {
        if (!this.destroyed) ScrollTrigger.refresh();
      }, 1800);
      this.refreshTimers.push(t1, t2, t3);
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.refreshTimers.forEach(t => clearTimeout(t));
    this.refreshTimers = [];
    this.cleanups.forEach(fn => fn());
    this.cleanups = [];
    this.triggers.forEach(trigger => trigger.kill());
    this.triggers = [];
    if (this.gsapCtx) {
      this.gsapCtx.revert();
      this.gsapCtx = null;
    }
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // GSAP SCROLL & INTERACTION ORCHESTRATION
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  private initAllAnimations(): void {
    if (this.destroyed) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      this.stats.forEach(s => s.currentDisplay = s.target);
      return;
    }

    const container = this.aboutContainerRef?.nativeElement;
    if (!container) return;

    this.gsapCtx = gsap.context(() => {
      this.initIntroSequence(container);
      this.initStatsSection(container);
      this.initDeveloperStory(container);
      this.initScrollTimelineProgress(container);
      this.initMilestonesStagger(container);
      this.initTechStackShowcase(container);
      this.initClosingSection(container);
      this.initOrbitalParallax(container);
    }, container);

    ScrollTrigger.refresh();
  }

  /** Helper: Trigger a one-shot GSAP animation when section enters viewport */
  private createScrollEntrance(
    triggerEl: Element,
    start: string,
    armFn: () => void,
    playFn: () => void
  ): void {
    armFn();
    let hasPlayed = false;
    const playOnce = () => {
      if (this.destroyed || hasPlayed) return;
      hasPlayed = true;
      playFn();
    };

    const st = ScrollTrigger.create({
      trigger: triggerEl,
      start,
      once: true,
      onEnter: playOnce
    });
    this.triggers.push(st);

    // Safety check if already inside viewport on refresh
    const rect = triggerEl.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.92 && rect.bottom > 0) {
      playOnce();
    }
  }

  /**
   * 1. Section 1: Eyebrow Draw, Masked Headline Reveal & Lead Blurb
   */
  private initIntroSequence(container: HTMLElement): void {
    const heroBlock = container.querySelector('.intro-hero-block');
    if (!heroBlock) return;

    const eyebrowLine = heroBlock.querySelector('.eyebrow-accent-line');
    const eyebrowText = heroBlock.querySelectorAll('.eyebrow-badge, .eyebrow-dot, .eyebrow-caption');
    const maskElements = heroBlock.querySelectorAll('.mask-reveal-inner');
    const leadWrapper = heroBlock.querySelector('.intro-lead-wrapper');

    this.createScrollEntrance(
      heroBlock,
      'top 90%',
      () => {
        if (eyebrowLine) gsap.set(eyebrowLine, { scaleX: 0, transformOrigin: 'left center' });
        if (eyebrowText.length) gsap.set(eyebrowText, { opacity: 0, x: -16 });
        if (maskElements.length) gsap.set(maskElements, { yPercent: 105, opacity: 0, filter: 'blur(6px)' });
        if (leadWrapper) gsap.set(leadWrapper, { opacity: 0, y: 26 });
      },
      () => {
        const tl = gsap.timeline();
        if (eyebrowLine) {
          tl.to(eyebrowLine, { scaleX: 1, duration: 0.55, ease: 'power3.out' }, 0);
        }
        if (eyebrowText.length) {
          tl.to(eyebrowText, { opacity: 1, x: 0, duration: 0.5, stagger: 0.06, ease: 'power2.out' }, 0.08);
        }
        if (maskElements.length) {
          tl.to(maskElements, {
            yPercent: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.95,
            stagger: 0.14,
            ease: 'power3.out',
            clearProps: 'transform,filter'
          }, 0.18);
        }
        if (leadWrapper) {
          tl.to(leadWrapper, {
            opacity: 1,
            y: 0,
            duration: 0.75,
            ease: 'power2.out',
            clearProps: 'transform'
          }, 0.45);
        }
      }
    );
  }

  /**
   * 2. Section 2: Staggered Stat Cards + Animated Counters
   */
  private initStatsSection(container: HTMLElement): void {
    const statsContainer = container.querySelector('.stats-strip-wrapper');
    if (!statsContainer) return;

    const cards = statsContainer.querySelectorAll('.stat-card');
    const dividers = statsContainer.querySelectorAll('.stat-divider-line');

    this.createScrollEntrance(
      statsContainer,
      'top 90%',
      () => {
        if (cards.length) gsap.set(cards, { opacity: 0, y: 42, scale: 0.94 });
        if (dividers.length) gsap.set(dividers, { scaleX: 0, transformOrigin: 'left center' });
      },
      () => {
        if (cards.length) {
          gsap.to(cards, {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.75,
            stagger: 0.11,
            ease: 'back.out(1.25)',
            clearProps: 'transform'
          });
        }
        if (dividers.length) {
          gsap.to(dividers, {
            scaleX: 1,
            duration: 0.65,
            stagger: 0.11,
            delay: 0.2,
            ease: 'power2.out'
          });
        }
        this.stats.forEach((stat, idx) => {
          const counterObj = { val: 0 };
          gsap.to(counterObj, {
            val: stat.target,
            duration: 1.8,
            delay: idx * 0.08,
            ease: 'power2.out',
            onUpdate: () => {
              this.zone.run(() => {
                stat.currentDisplay = Math.round(counterObj.val);
              });
            }
          });
        });
      }
    );
  }

  /**
   * 3. Section 3: Developer Story Editorial Reveal + Interactive 3D Portrait
   */
  private initDeveloperStory(container: HTMLElement): void {
    const storySection = container.querySelector('.developer-story-section');
    if (!storySection) return;

    const editorialItems = storySection.querySelectorAll(
      '.story-editorial-col .cine-eyebrow, .story-heading, .prose-paragraph, .story-editorial-quote'
    );
    const portraitCard = storySection.querySelector<HTMLElement>('.portrait-frame-card');
    const orbitalChips = storySection.querySelectorAll('.orbital-chip');

    this.createScrollEntrance(
      storySection,
      'top 88%',
      () => {
        if (editorialItems.length) gsap.set(editorialItems, { opacity: 0, y: 28 });
        if (portraitCard) gsap.set(portraitCard, { opacity: 0, y: 45, scale: 0.92, rotateY: -6 });
        if (orbitalChips.length) gsap.set(orbitalChips, { opacity: 0, scale: 0.8 });
      },
      () => {
        if (editorialItems.length) {
          gsap.to(editorialItems, {
            opacity: 1,
            y: 0,
            duration: 0.75,
            stagger: 0.1,
            ease: 'power2.out',
            clearProps: 'transform'
          });
        }
        if (portraitCard) {
          gsap.to(portraitCard, {
            opacity: 1,
            y: 0,
            scale: 1,
            rotateY: 0,
            duration: 0.95,
            delay: 0.15,
            ease: 'power3.out',
            clearProps: 'transform'
          });
        }
        if (orbitalChips.length) {
          gsap.to(orbitalChips, {
            opacity: 1,
            scale: 1,
            duration: 0.6,
            stagger: 0.09,
            delay: 0.4,
            ease: 'back.out(1.6)',
            clearProps: 'transform'
          });
        }
      }
    );

    // Interactive 3D tilt on Portrait Frame Card
    if (portraitCard) {
      const handleMove = (e: MouseEvent) => {
        const rect = portraitCard.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / rect.width - 0.5;
        const relY = (e.clientY - rect.top) / rect.height - 0.5;
        portraitCard.style.transform = `perspective(1000px) rotateX(${(-relY * 7).toFixed(2)}deg) rotateY(${(relX * 7).toFixed(2)}deg) translateY(-6px) scale(1.01)`;
      };
      const handleLeave = () => {
        portraitCard.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px) scale(1)';
      };
      portraitCard.addEventListener('mousemove', handleMove);
      portraitCard.addEventListener('mouseleave', handleLeave);
      this.cleanups.push(() => {
        portraitCard.removeEventListener('mousemove', handleMove);
        portraitCard.removeEventListener('mouseleave', handleLeave);
      });
    }
  }

  /**
   * 4. Progressive Scroll-Driven Timeline Progress Line
   */
  private initScrollTimelineProgress(container: HTMLElement): void {
    const timelineEl = container.querySelector('#experience');
    const fillEl = this.timelineFillRef?.nativeElement;
    if (!timelineEl || !fillEl) return;

    const header = timelineEl.querySelector('.section-center-header');
    if (header) {
      this.createScrollEntrance(
        header,
        'top 90%',
        () => gsap.set(header, { opacity: 0, y: 28 }),
        () => gsap.to(header, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out', clearProps: 'transform' })
      );
    }

    const trigger = ScrollTrigger.create({
      trigger: timelineEl,
      start: 'top 72%',
      end: 'bottom 85%',
      scrub: 0.35,
      onUpdate: (self) => {
        if (this.destroyed || !fillEl) return;
        fillEl.style.transform = `scaleY(${self.progress})`;
      }
    });
    this.triggers.push(trigger);
  }

  /**
   * 5. Milestone Nodes Scroll Slide-In, Marker Pop & Tag Cascade
   */
  private initMilestonesStagger(container: HTMLElement): void {
    const milestoneNodes = container.querySelectorAll('.milestone-article');
    milestoneNodes.forEach((node, idx) => {
      const marker = node.querySelector('.milestone-marker-hub');
      const bullets = node.querySelectorAll('.achievement-item');
      const tags = node.querySelectorAll('.milestone-tag');
      const slideX = window.innerWidth >= 860 ? (idx % 2 === 0 ? -42 : 42) : 0;

      this.createScrollEntrance(
        node,
        'top 88%',
        () => {
          gsap.set(node, { opacity: 0, x: slideX, y: 28 });
          if (marker) gsap.set(marker, { scale: 0.3, opacity: 0 });
          if (bullets.length) gsap.set(bullets, { opacity: 0, x: -14 });
          if (tags.length) gsap.set(tags, { opacity: 0, scale: 0.85, y: 8 });
        },
        () => {
          node.classList.add('is-in-view');
          const tl = gsap.timeline();
          tl.to(node, {
            opacity: 1,
            x: 0,
            y: 0,
            duration: 0.85,
            ease: 'power3.out',
            clearProps: 'transform'
          }, 0);
          if (marker) {
            tl.to(marker, {
              scale: 1,
              opacity: 1,
              duration: 0.55,
              ease: 'back.out(2)',
              clearProps: 'transform'
            }, 0.12);
          }
          if (bullets.length) {
            tl.to(bullets, {
              opacity: 1,
              x: 0,
              duration: 0.45,
              stagger: 0.07,
              ease: 'power2.out',
              clearProps: 'transform'
            }, 0.25);
          }
          if (tags.length) {
            tl.to(tags, {
              opacity: 1,
              scale: 1,
              y: 0,
              duration: 0.35,
              stagger: 0.04,
              ease: 'back.out(1.4)',
              clearProps: 'transform'
            }, 0.42);
          }
        }
      );
    });
  }

  /**
   * 6. Tech Stack Staggered Grid Reveal, Pill Cascade & Interactive 3D Tilt
   */
  private initTechStackShowcase(container: HTMLElement): void {
    const skillsSection = container.querySelector('.skills-showcase-section');
    if (!skillsSection) return;

    const header = skillsSection.querySelector('.section-center-header');
    const marquee = skillsSection.querySelector('.skills-marquee-showcase');
    const grid = skillsSection.querySelector('.tech-domains-grid');
    const cards = skillsSection.querySelectorAll<HTMLElement>('.tech-domain-card');

    if (header) {
      this.createScrollEntrance(
        header,
        'top 90%',
        () => gsap.set(header, { opacity: 0, y: 28 }),
        () => gsap.to(header, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out', clearProps: 'transform' })
      );
    }

    if (marquee) {
      this.createScrollEntrance(
        marquee,
        'top 90%',
        () => gsap.set(marquee, { opacity: 0, y: 24 }),
        () => gsap.to(marquee, { opacity: 1, y: 0, duration: 0.75, ease: 'power2.out', clearProps: 'transform' })
      );
    }

    if (grid && cards.length) {
      const pills = skillsSection.querySelectorAll('.interactive-tech-pill');
      this.createScrollEntrance(
        grid,
        'top 88%',
        () => {
          gsap.set(cards, { opacity: 0, y: 44, scale: 0.94 });
          if (pills.length) gsap.set(pills, { opacity: 0, y: 12, scale: 0.88 });
        },
        () => {
          gsap.to(cards, {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.8,
            stagger: 0.12,
            ease: 'power3.out',
            clearProps: 'transform'
          });
          if (pills.length) {
            gsap.to(pills, {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.45,
              stagger: 0.03,
              delay: 0.25,
              ease: 'back.out(1.4)',
              clearProps: 'transform'
            });
          }
        }
      );
    }

    cards.forEach((card) => {
      const handleMouseMove = (e: MouseEvent) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        const rotateX = ((y - centerY) / centerY) * -6;
        const rotateY = ((x - centerX) / centerX) * 6;

        card.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
        card.style.setProperty('--mouse-x', `${(x / rect.width) * 100}%`);
        card.style.setProperty('--mouse-y', `${(y / rect.height) * 100}%`);
      };

      const handleMouseLeave = () => {
        card.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)';
      };

      card.addEventListener('mousemove', handleMouseMove);
      card.addEventListener('mouseleave', handleMouseLeave);
      this.cleanups.push(() => {
        card.removeEventListener('mousemove', handleMouseMove);
        card.removeEventListener('mouseleave', handleMouseLeave);
      });
    });
  }

  /**
   * 7. Signature Closing Section Scale Reveal & Button Stagger
   */
  private initClosingSection(container: HTMLElement): void {
    const closingCard = container.querySelector('.closing-card-container');
    if (!closingCard) return;

    const innerItems = closingCard.querySelectorAll(
      '.cine-eyebrow, .closing-headline, .closing-description, .closing-buttons-hub .cine-btn'
    );

    this.createScrollEntrance(
      closingCard,
      'top 90%',
      () => {
        gsap.set(closingCard, { opacity: 0, y: 42, scale: 0.95 });
        if (innerItems.length) gsap.set(innerItems, { opacity: 0, y: 20 });
      },
      () => {
        gsap.to(closingCard, {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.85,
          ease: 'power3.out',
          clearProps: 'transform'
        });
        if (innerItems.length) {
          gsap.to(innerItems, {
            opacity: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.09,
            delay: 0.18,
            ease: 'power2.out',
            clearProps: 'transform'
          });
        }
      }
    );
  }

  /**
   * 8. Orbital Parallax on Floating Decorative Badges
   */
  private initOrbitalParallax(container: HTMLElement): void {
    const floatingBadges = container.querySelectorAll<HTMLElement>('.orbital-chip');
    if (!floatingBadges.length) return;

    floatingBadges.forEach((badge, idx) => {
      const speed = (idx % 2 === 0 ? 1 : -1) * (15 + idx * 8);
      const trigger = ScrollTrigger.create({
        trigger: container.querySelector('.developer-story-section'),
        start: 'top bottom',
        end: 'bottom top',
        scrub: 1.2,
        onUpdate: (self) => {
          if (this.destroyed) return;
          const yMove = self.progress * speed;
          badge.style.transform = `translate3d(0, ${yMove}px, 0)`;
        }
      });
      this.triggers.push(trigger);
    });
  }

  // ── Navigation Link Smooth Scroller ────────────────────────────────────
  scrollTo(sectionId: string, event: Event): void {
    event.preventDefault();
    if (!this.isBrowser) return;

    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
