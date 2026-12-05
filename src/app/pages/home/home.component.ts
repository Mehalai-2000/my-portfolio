import {
  Component, ElementRef, ViewChild,
  AfterViewInit, OnDestroy, NgZone, Inject, PLATFORM_ID
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements AfterViewInit, OnDestroy {

  @ViewChild('heroSection') heroSectionRef!: ElementRef<HTMLElement>;
  @ViewChild('heroCanvas') canvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('talkVideo') talkVideoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('leftAura') leftAuraRef?: ElementRef<HTMLElement>;

  // ── Component State ─────────────────────────────────────────────
  talkButtonLabel = 'TALK TO ME';
  isTalkPlaying = false;
  isTalkStarting = false;
  hasScrolled = false;
  isEntranceSettled = false;

  // ── Concise Tagline Words ───────────────────────────────────────
  readonly descWords: string[] = [
    'Crafting', 'modern,', 'responsive', 'web', 'experiences.'
  ];

  // ── Frame Sequence Constants ───────────────────────────────────
  // Starting strictly from frame 0074 (front-facing standing posture) to frame 0580 (507 frames total)
  readonly START_FRAME = 74;
  readonly TOTAL_FRAMES = 507; // 580 - 74 + 1
  readonly VIDEO_SRC = '/videos/portfolio_main.mp4';
  videoDuration = 21.125; // 507 frames at 24fps (21.125s)
  private videoMetadataLoader: HTMLVideoElement | null = null;
  private resizeHandler: (() => void) | null = null;
  private readonly CANVAS_WIDTH = 1920;
  private readonly CANVAS_HEIGHT = 1080;

  // ── Internal Render & Preload State ─────────────────────────────
  private isBrowser: boolean;
  private images: (HTMLImageElement | null)[] = new Array(this.TOTAL_FRAMES).fill(null);
  private loadedIndices = new Set<number>();
  private loadingPromises = new Map<number, Promise<HTMLImageElement>>();
  private ctx: CanvasRenderingContext2D | null = null;
  private targetFrameIndex = 0;
  private currentInterpolatedFrame = 0;
  private lastRenderedIndex = -1;
  private rafId: number | null = null;
  private scrollTriggerInstance: ScrollTrigger | null = null;
  private talkEndedHandler?: () => void;
  private talkPlayingHandler?: () => void;
  private talkErrorHandler?: () => void;
  private talkStartedScrollY = 0;
  private hasPlayedTalkOnce = false;
  private destroyed = false;

  // ── Cinematic Text Animation State ─────────────────────────────
  private entranceTimeline: gsap.core.Timeline | null = null;
  private entrancePlayed = false;
  private fallbackTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private zone: NgZone,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;

    // Initialize Talk Video first so it is buffered and ready on click
    this.initTalkVideo();
    this.setupResizeListener();

    // Run canvas initialization outside Angular zone for max 60-120fps performance
    this.zone.runOutsideAngular(() => {
      this.initCanvasAndScroller();

      // Pre-position animated elements to prevent initial visual flash
      requestAnimationFrame(() => {
        this.prepareElementsForEntrance();
      });
    });

    // Fallback safety: If intro doesn't trigger entrance within 5.2s, play automatically
    this.fallbackTimer = setTimeout(() => {
      if (!this.entrancePlayed) {
        this.playCinematicEntrance();
      }
    }, 5200);
  }

  ngOnDestroy(): void {
    this.destroyed = true;

    if (this.resizeHandler && typeof window !== 'undefined') {
      window.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = null;
    }

    if (this.videoMetadataLoader) {
      this.videoMetadataLoader.onloadedmetadata = null;
      this.videoMetadataLoader.onerror = null;
      this.videoMetadataLoader.src = '';
      this.videoMetadataLoader = null;
    }

    if (this.fallbackTimer) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }

    if (this.entranceTimeline) {
      this.entranceTimeline.kill();
      this.entranceTimeline = null;
    }

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.scrollTriggerInstance) {
      this.scrollTriggerInstance.kill();
      this.scrollTriggerInstance = null;
    }

    const talkVideo = this.talkVideoRef?.nativeElement;
    if (talkVideo) {
      if (this.talkEndedHandler) {
        talkVideo.removeEventListener('ended', this.talkEndedHandler);
      }
      if (this.talkPlayingHandler) {
        talkVideo.removeEventListener('playing', this.talkPlayingHandler);
      }
      if (this.talkErrorHandler) {
        talkVideo.removeEventListener('error', this.talkErrorHandler);
      }
      talkVideo.pause();
    }

    this.images.length = 0;
    this.loadedIndices.clear();
    this.loadingPromises.clear();
  }

  // ── Video Metadata Loader ───────────────────────────────────────
  private initVideoMetadata(): void {
    if (!this.isBrowser) return;

    this.videoMetadataLoader = document.createElement('video');
    this.videoMetadataLoader.src = this.VIDEO_SRC;
    this.videoMetadataLoader.preload = 'metadata';
    this.videoMetadataLoader.muted = true;
    this.videoMetadataLoader.playsInline = true;

    this.videoMetadataLoader.onloadedmetadata = () => {
      if (this.destroyed || !this.videoMetadataLoader) return;
      const d = this.videoMetadataLoader.duration;
      if (typeof d === 'number' && isFinite(d) && d > 0) {
        // Video sequence starts from frame 74 (at 73/24s offset)
        this.videoDuration = Math.max(10, d - (73 / 24));
        this.zone.runOutsideAngular(() => {
          ScrollTrigger.refresh();
        });
      }
    };
  }

  // ── Dynamic Responsive Resize Listener ──────────────────────────
  private setupResizeListener(): void {
    if (!this.isBrowser) return;

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    this.resizeHandler = () => {
      if (this.destroyed) return;
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        this.zone.runOutsideAngular(() => {
          ScrollTrigger.refresh();
          if (this.lastRenderedIndex >= 0) {
            this.renderFrame(this.lastRenderedIndex);
          }
        });
      }, 100);
    };

    window.addEventListener('resize', this.resizeHandler, { passive: true });
  }

  // ── Dynamic Scroll Distance Calculation based on Video Duration ─
  calculateScrollDistance(): number {
    const vh = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 900;
    const duration = (this.videoDuration && isFinite(this.videoDuration) && this.videoDuration > 0)
      ? this.videoDuration
      : 21.125;
    // Map video duration dynamically to scroll distance (scaled comfortably to full video sequence)
    return Math.round(Math.max(vh * 2.5, duration * 200));
  }

  // ── Prepare Elements Initial Hidden State ───────────────────────
  private prepareElementsForEntrance(): void {
    const hero = this.heroSectionRef?.nativeElement;
    if (!hero) return;

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      this.showStaticElements();
      return;
    }

    const salutation = hero.querySelector('.hero-salutation');
    const salutationLine = hero.querySelector('.salutation-line');
    const heroNameText = hero.querySelector<HTMLElement>('.hero-name-text');
    const titleFrontend = hero.querySelector<HTMLElement>('.hero-title-word--frontend');
    const titleDeveloper = hero.querySelector<HTMLElement>('.hero-title-word--developer');
    const separator = hero.querySelector<HTMLElement>('.gold-separator');
    const descWords = hero.querySelectorAll<HTMLElement>('.hero-desc-word');
    const btnPrimary = hero.querySelector<HTMLElement>('.btn-primary');
    const btnTalk = hero.querySelector<HTMLElement>('.btn-talk');
    const socialLinks = hero.querySelectorAll<HTMLElement>('.hero-socials .social-link');
    const scrollIndicator = hero.querySelector<HTMLElement>('.hero-scroll');

    if (salutation) gsap.set(salutation, { opacity: 0, x: -30 });
    if (salutationLine) gsap.set(salutationLine, { scaleX: 0, opacity: 0 });
    if (heroNameText) gsap.set(heroNameText, { opacity: 0, y: 24, filter: 'blur(6px)' });

    if (titleFrontend) gsap.set(titleFrontend, { x: -55, opacity: 0, scale: 0.94, filter: 'blur(6px)' });
    if (titleDeveloper) gsap.set(titleDeveloper, { x: 65, opacity: 0, scale: 0.94, filter: 'blur(6px)' });
    if (separator) gsap.set(separator, { scaleX: 0, opacity: 0 });

    descWords.forEach((word) => {
      gsap.set(word, {
        y: 16,
        opacity: 0,
        filter: 'blur(4px)'
      });
    });

    if (btnPrimary) gsap.set(btnPrimary, { y: 24, opacity: 0, scale: 0.94 });
    if (btnTalk) gsap.set(btnTalk, { y: 24, opacity: 0, scale: 0.94 });
    if (socialLinks.length) gsap.set(socialLinks, { y: 18, opacity: 0, scale: 0.9 });
    if (scrollIndicator) gsap.set(scrollIndicator, { y: 14, opacity: 0 });
  }

  // ── Show Static Elements (Reduced Motion or Instant Fallback) ──
  private showStaticElements(): void {
    const hero = this.heroSectionRef?.nativeElement;
    if (!hero) return;

    const allAnimated = hero.querySelectorAll(
      '.hero-salutation, .salutation-line, .hero-name-text, .hero-title-word, .gold-separator, .hero-desc-word, .btn-primary, .btn-talk, .social-link, .hero-scroll'
    );
    gsap.set(allAnimated, {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      rotation: 0,
      filter: 'none',
      clearProps: 'all'
    });
    this.zone.run(() => {
      this.isEntranceSettled = true;
    });
  }

  // ── Play Cinematic Entrance Timeline ──────────────────────────
  playCinematicEntrance(): void {
    if (this.entrancePlayed || this.destroyed || !this.isBrowser) return;
    this.entrancePlayed = true;

    if (this.fallbackTimer) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      this.showStaticElements();
      return;
    }

    const hero = this.heroSectionRef?.nativeElement;
    if (!hero) return;

    this.zone.runOutsideAngular(() => {
      setTimeout(() => {
        ScrollTrigger.refresh();
      }, 120);

      const salutation = hero.querySelector('.hero-salutation');
      const salutationLine = hero.querySelector('.salutation-line');
      const heroNameText = hero.querySelector<HTMLElement>('.hero-name-text');
      const titleFrontend = hero.querySelector<HTMLElement>('.hero-title-word--frontend');
      const titleDeveloper = hero.querySelector<HTMLElement>('.hero-title-word--developer');
      const separator = hero.querySelector<HTMLElement>('.gold-separator');
      const descWords = hero.querySelectorAll<HTMLElement>('.hero-desc-word');
      const btnPrimary = hero.querySelector<HTMLElement>('.btn-primary');
      const btnTalk = hero.querySelector<HTMLElement>('.btn-talk');
      const socialLinks = hero.querySelectorAll<HTMLElement>('.hero-socials .social-link');
      const scrollIndicator = hero.querySelector<HTMLElement>('.hero-scroll');

      this.entranceTimeline = gsap.timeline({
        onComplete: () => {
          const targets: HTMLElement[] = [
            heroNameText, titleFrontend, titleDeveloper,
            separator, ...Array.from(descWords),
            btnPrimary, btnTalk, ...Array.from(socialLinks), scrollIndicator
          ].filter((el): el is HTMLElement => el !== null);

          if (salutation instanceof HTMLElement) targets.push(salutation);
          if (salutationLine instanceof HTMLElement) targets.push(salutationLine);

          gsap.set(targets, { clearProps: 'transform,filter,opacity' });
          this.zone.run(() => {
            this.isEntranceSettled = true;
          });
          ScrollTrigger.refresh();
        }
      });

      if (salutation) {
        this.entranceTimeline.to(salutation, {
          opacity: 1,
          x: 0,
          duration: 0.55,
          ease: 'power2.out'
        }, 0.1);
      }

      if (salutationLine) {
        this.entranceTimeline.to(salutationLine, {
          scaleX: 1,
          opacity: 1,
          duration: 0.45,
          ease: 'power2.out'
        }, 0.15);
      }

      if (heroNameText) {
        this.entranceTimeline.to(heroNameText, {
          y: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: 0.7,
          ease: 'power3.out'
        }, 0.3);
      }

      if (titleFrontend) {
        this.entranceTimeline.to(titleFrontend, {
          x: 0,
          opacity: 1,
          scale: 1,
          filter: 'blur(0px)',
          duration: 0.6,
          ease: 'power2.out'
        }, 0.65);
      }

      if (titleDeveloper) {
        this.entranceTimeline.to(titleDeveloper, {
          x: 0,
          opacity: 1,
          scale: 1,
          filter: 'blur(0px)',
          duration: 0.65,
          ease: 'power2.out'
        }, 0.78);
      }

      if (separator) {
        this.entranceTimeline.to(separator, {
          scaleX: 1,
          opacity: 1,
          duration: 0.55,
          ease: 'power2.out'
        }, 0.95);
      }

      descWords.forEach((wordEl, idx) => {
        this.entranceTimeline!.to(wordEl, {
          y: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: 0.48,
          ease: 'power2.out'
        }, 1.05 + idx * 0.06);
      });

      if (btnPrimary) {
        this.entranceTimeline.to(btnPrimary, {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.55,
          ease: 'back.out(1.5)'
        }, 1.4);
      }

      if (btnTalk) {
        this.entranceTimeline.to(btnTalk, {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.55,
          ease: 'back.out(1.5)'
        }, 1.52);
      }

      if (socialLinks.length) {
        this.entranceTimeline.to(socialLinks, {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.45,
          stagger: 0.08,
          ease: 'power2.out'
        }, 1.65);
      }

      if (scrollIndicator) {
        this.entranceTimeline.to(scrollIndicator, {
          y: 0,
          opacity: 1,
          duration: 0.5,
          ease: 'power2.out'
        }, 1.85);
      }
    });
  }

  // ── Subtle Cursor-Reactive Ambient Glow ─────────────────────────
  onHeroMouseMove(event: MouseEvent): void {
    const aura = this.leftAuraRef?.nativeElement;
    const hero = this.heroSectionRef?.nativeElement;
    if (!aura || !hero) return;

    const rect = hero.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / rect.width - 0.5;
    const relY = (event.clientY - rect.top) / rect.height - 0.5;

    aura.style.setProperty('--aura-x', `${Math.round(relX * 60)}px`);
    aura.style.setProperty('--aura-y', `${Math.round(relY * 45)}px`);
  }

  // ── Canvas & Scroller Initialization ────────────────────────────
  private initCanvasAndScroller(): void {
    const canvas = this.canvasRef?.nativeElement;
    const hero = this.heroSectionRef?.nativeElement;
    if (!canvas || !hero) return;

    // Use alpha: false for direct GPU blitting without transparency overhead
    this.ctx = canvas.getContext('2d', { alpha: false });
    if (this.ctx) {
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = 'high';
    }

    canvas.width = this.CANVAS_WIDTH;
    canvas.height = this.CANVAS_HEIGHT;

    // Check for user reduced motion preference
    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      this.loadSingleFrame(0).then(() => this.renderFrame(0));
      return;
    }

    // Load first frame immediately for instant presentation
    this.loadSingleFrame(0).then(() => {
      if (this.destroyed) return;
      this.renderFrame(0);
      this.lastRenderedIndex = 0;
      this.setupScrollTrigger(hero);
      this.startRenderLoop();
      this.startProgressiveLoading();

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          if (!this.destroyed) {
            ScrollTrigger.refresh();
          }
        });
      }
    });
  }

  // ── Frame URL Generator ─────────────────────────────────────────
  private getFrameUrl(index: number): string {
    const frameNumber = this.START_FRAME + index;
    const padded = String(frameNumber).padStart(4, '0');
    return `/frames/frame_${padded}.webp`;
  }

  // ── Single Frame Loader with Map-Based Promise Deduplication ───
  private loadSingleFrame(index: number): Promise<HTMLImageElement> {
    if (this.images[index]) {
      return Promise.resolve(this.images[index]!);
    }
    const existing = this.loadingPromises.get(index);
    if (existing) {
      return existing;
    }

    const promise = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.src = this.getFrameUrl(index);
      img.onload = () => {
        if (this.destroyed) return;
        this.images[index] = img;
        this.loadedIndices.add(index);
        this.loadingPromises.delete(index);
        resolve(img);
      };
      img.onerror = (err) => {
        this.loadingPromises.delete(index);
        reject(err);
      };
    });

    this.loadingPromises.set(index, promise);
    return promise;
  }

  // ── Preload Buffer Window Around Active Scroll Position ─────────
  private preloadWindow(center: number, before = 6, after = 14): void {
    const start = Math.max(0, center - before);
    const end = Math.min(this.TOTAL_FRAMES - 1, center + after);
    for (let i = start; i <= end; i++) {
      if (!this.loadedIndices.has(i) && !this.loadingPromises.has(i)) {
        this.loadSingleFrame(i).catch(() => { });
      }
    }
  }

  // ── Progressive Frame Loading Strategy ─────────────────────────
  private startProgressiveLoading(): void {
    // Phase 1: Rapidly load first 15 frames for immediate smooth scroll start
    const initialBatch: Promise<HTMLImageElement>[] = [];
      for (let i = 1; i < Math.min(16, this.TOTAL_FRAMES); i++) {
        initialBatch.push(this.loadSingleFrame(i).catch(() => null as any));
      }

      Promise.all(initialBatch).then(() => {
        if (this.destroyed) return;

        // Phase 2: Gentle concurrent streaming (concurrency 4) so video requests aren't starved
        const remainingIndices: number[] = [];
          for (let i = 16; i < this.TOTAL_FRAMES; i++) {
            if (!this.loadedIndices.has(i)) {
              remainingIndices.push(i);
            }
          }

          const CONCURRENCY = 4;
          let pointer = 0;

          const loadNext = () => {
            if (this.destroyed || pointer >= remainingIndices.length) return;
            const idx = remainingIndices[pointer++];
            this.loadSingleFrame(idx)
              .then(() => loadNext())
              .catch(() => loadNext());
          };

          for (let c = 0; c < CONCURRENCY; c++) {
            loadNext();
          }
        });
    }

  // ── GSAP ScrollTrigger Setup ────────────────────────────────────
  private setupScrollTrigger(hero: HTMLElement): void {
    if (this.scrollTriggerInstance) {
      this.scrollTriggerInstance.kill();
    }

    this.scrollTriggerInstance = ScrollTrigger.create({
      trigger: hero,
      start: 'top top',
      end: () => `+=${this.calculateScrollDistance()}`,
      scrub: 0.12,
      pin: true,
      pinSpacing: true,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        if (this.destroyed) return;

          // If user intentionally scrolls while talk video is active, hand control smoothly back to scroll canvas
          if ((this.isTalkPlaying || this.isTalkStarting) && Math.abs(window.scrollY - this.talkStartedScrollY) > 60) {
            this.stopTalkVideo();
          }

          // Strictly map 0% progress -> Frame 0, 100% progress -> Final Frame
          const progress = Math.min(1, Math.max(0, self.progress));
          const isNowScrolled = progress > 0.002;
          if (this.hasScrolled !== isNowScrolled) {
            this.zone.run(() => {
              this.hasScrolled = isNowScrolled;
            });
          }

          const target = Math.min(
            this.TOTAL_FRAMES - 1,
            Math.max(0, Math.round(progress * (this.TOTAL_FRAMES - 1)))
          );
          this.targetFrameIndex = target;
          this.preloadWindow(target, 6, 16);
        },
        onLeave: () => {
          // Guarantee final frame is rendered before page transitions to About section
          if (this.destroyed) return;
          this.zone.run(() => {
            this.hasScrolled = true;
          });
          this.targetFrameIndex = this.TOTAL_FRAMES - 1;
          this.currentInterpolatedFrame = this.TOTAL_FRAMES - 1;
          this.lastRenderedIndex = this.TOTAL_FRAMES - 1;
          this.renderFrame(this.TOTAL_FRAMES - 1);
        },
          onEnterBack: () => {
            // Guarantee final frame when scrolling back up from About section
            if (this.destroyed) return;
            this.zone.run(() => {
              this.hasScrolled = true;
            });
            this.targetFrameIndex = this.TOTAL_FRAMES - 1;
            this.currentInterpolatedFrame = this.TOTAL_FRAMES - 1;
            this.lastRenderedIndex = this.TOTAL_FRAMES - 1;
            this.renderFrame(this.TOTAL_FRAMES - 1);
          },
            onLeaveBack: () => {
              // Guarantee first frame when scrolling to the very top
              if (this.destroyed) return;
              this.zone.run(() => {
                this.hasScrolled = false;
              });
              this.targetFrameIndex = 0;
              this.currentInterpolatedFrame = 0;
              this.lastRenderedIndex = 0;
              this.renderFrame(0);
            }
      });

    ScrollTrigger.refresh();
  }

  // ── 60FPS Render Loop with Controlled Interpolation ─────────────
  private startRenderLoop(): void {
    const render = () => {
      if (this.destroyed) return;

      const diff = this.targetFrameIndex - this.currentInterpolatedFrame;
      if (Math.abs(diff) > 0.02) {
        // High-precision lerp (0.75) for instant, fluid scrubbing without lag
        this.currentInterpolatedFrame += diff * 0.75;
        const frameToRender = Math.min(
          this.TOTAL_FRAMES - 1,
          Math.max(0, Math.round(this.currentInterpolatedFrame))
        );

        if (frameToRender !== this.lastRenderedIndex) {
          this.renderFrame(frameToRender);
          this.lastRenderedIndex = frameToRender;
        }
      } else if (this.lastRenderedIndex !== this.targetFrameIndex) {
        this.currentInterpolatedFrame = this.targetFrameIndex;
        this.renderFrame(this.targetFrameIndex);
        this.lastRenderedIndex = this.targetFrameIndex;
      }

      this.rafId = requestAnimationFrame(render);
    };

    this.rafId = requestAnimationFrame(render);
  }

  // ── Render Frame on Canvas ──────────────────────────────────────
  private renderFrame(index: number): void {
    if (!this.ctx) return;

    let img = this.images[index];
    if (!img) {
      // Trigger immediate load for requested index
      this.loadSingleFrame(index).then((loadedImg) => {
        if (this.destroyed) return;
        if (this.lastRenderedIndex === index || Math.round(this.currentInterpolatedFrame) === index) {
          this.drawToCanvas(loadedImg);
        }
      }).catch(() => { });

      img = this.findNearestLoadedFrame(index);
    }

    if (img && img.complete && img.naturalWidth > 0) {
      this.drawToCanvas(img);
    }
  }

  // ── Draw Single Image to Canvas with Correct Aspect Ratio ──────
  private drawToCanvas(img: HTMLImageElement): void {
    if (!this.ctx) return;

    this.ctx.fillStyle = '#000000';
    this.ctx.fillRect(0, 0, this.CANVAS_WIDTH, this.CANVAS_HEIGHT);

    // Preserve the complete video frame without any cropping or stretching
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const canvasRatio = this.CANVAS_WIDTH / this.CANVAS_HEIGHT;

    if (Math.abs(imgRatio - canvasRatio) < 0.002) {
      this.ctx.drawImage(img, 0, 0, this.CANVAS_WIDTH, this.CANVAS_HEIGHT);
    } else if (imgRatio > canvasRatio) {
      const drawHeight = this.CANVAS_WIDTH / imgRatio;
      const drawY = (this.CANVAS_HEIGHT - drawHeight) / 2;
      this.ctx.drawImage(img, 0, drawY, this.CANVAS_WIDTH, drawHeight);
    } else {
      const drawWidth = this.CANVAS_HEIGHT * imgRatio;
      const drawX = (this.CANVAS_WIDTH - drawWidth) / 2;
      this.ctx.drawImage(img, drawX, 0, drawWidth, this.CANVAS_HEIGHT);
    }
  }

  // ── Nearest Frame Fallback (Zero Blanking) ──────────────────────
  private findNearestLoadedFrame(index: number): HTMLImageElement | null {
    if (this.loadedIndices.size === 0) return null;
    if (this.images[index]) return this.images[index];

    for (let offset = 1; offset < this.TOTAL_FRAMES; offset++) {
      const left = index - offset;
      if (left >= 0 && this.images[left]) return this.images[left];

      const right = index + offset;
      if (right < this.TOTAL_FRAMES && this.images[right]) return this.images[right];
    }

    return null;
  }

  // ── Talk Video Initialization ───────────────────────────────────
  private initTalkVideo(): void {
    const talk = this.talkVideoRef?.nativeElement;
    if (!talk) return;

    talk.preload = 'auto';

    this.talkPlayingHandler = () => {
      if (this.destroyed) return;
      this.zone.run(() => {
        this.isTalkStarting = false;
        this.isTalkPlaying = true;
        this.hasPlayedTalkOnce = true;
        this.talkButtonLabel = talk.muted ? 'STOP (MUTED)' : 'LISTENING...';
      });
    };

    this.talkEndedHandler = () => {
      if (this.destroyed) return;
      this.zone.run(() => {
        this.isTalkStarting = false;
        this.isTalkPlaying = false;
        this.hasPlayedTalkOnce = true;
        this.talkButtonLabel = 'REPLAY INTRODUCTION';
      });

      // Ensure canvas immediately displays the current scroll frame seamlessly
      this.zone.runOutsideAngular(() => {
        this.renderFrame(this.lastRenderedIndex >= 0 ? this.lastRenderedIndex : 0);
      });
    };

    this.talkErrorHandler = () => {
      if (this.destroyed) return;
      this.zone.run(() => {
        this.isTalkStarting = false;
        this.isTalkPlaying = false;
        this.talkButtonLabel = this.hasPlayedTalkOnce ? 'REPLAY INTRODUCTION' : 'TALK TO ME';
      });
    };

    talk.addEventListener('playing', this.talkPlayingHandler);
    talk.addEventListener('ended', this.talkEndedHandler);
    talk.addEventListener('error', this.talkErrorHandler);
  }

  // ── Talk Button Click Handler ───────────────────────────────────
  onTalkButtonClick(): void {
    if (this.isTalkStarting) return;
    if (this.isTalkPlaying) {
      this.stopTalkVideo();
      return;
    }
    this.startTalkVideo();
  }

  // ── Stop Talk Video & Restore Portrait / Scroll Stage ───────────
  private stopTalkVideo(): void {
    const talk = this.talkVideoRef?.nativeElement;
    if (talk && !talk.paused) {
      talk.pause();
    }

    this.zone.run(() => {
      this.isTalkStarting = false;
      this.isTalkPlaying = false;
      this.talkButtonLabel = this.hasPlayedTalkOnce ? 'REPLAY INTRODUCTION' : 'TALK TO ME';
    });

    this.zone.runOutsideAngular(() => {
      this.renderFrame(this.lastRenderedIndex >= 0 ? this.lastRenderedIndex : 0);
    });
  }

  // ── Start Talk Video ────────────────────────────────────────────
  private startTalkVideo(): void {
    const talk = this.talkVideoRef?.nativeElement;
    if (!talk) return;

    this.isTalkStarting = true;
    this.talkButtonLabel = 'STARTING...';
    this.talkStartedScrollY = typeof window !== 'undefined' ? window.scrollY : 0;

    if (talk.readyState >= 1 && talk.currentTime > 0.05) {
      talk.currentTime = 0;
    }
    talk.muted = false;
    talk.playbackRate = 1.0;

    const playPromise = talk.play();
    if (playPromise !== undefined) {
        playPromise.then(() => {
          if (this.destroyed) return;
          this.zone.run(() => {
            this.isTalkStarting = false;
            this.isTalkPlaying = !talk.paused;
            if (!talk.paused) {
              this.hasPlayedTalkOnce = true;
              this.talkButtonLabel = talk.muted ? 'STOP (MUTED)' : 'LISTENING...';
            }
          });
        }).catch((err: DOMException) => {
          if (this.destroyed) return;

          // Only mute if browser autoplay policy explicitly blocked unmuted playback
          if (err && err.name === 'NotAllowedError') {
            console.warn('Unmuted autoplay blocked; retrying muted:', err);
            talk.muted = true;
            talk.play().catch(() => {
              this.zone.run(() => {
                this.isTalkStarting = false;
                this.isTalkPlaying = false;
                this.talkButtonLabel = this.hasPlayedTalkOnce ? 'REPLAY INTRODUCTION' : 'TALK TO ME';
              });
            });
          return;
        }

        // Restore clean clickable state on transient AbortError or playback error
        if (err && err.name !== 'AbortError') {
          console.warn('Playback error on talk video:', err);
        }
        this.zone.run(() => {
          this.isTalkStarting = false;
          this.isTalkPlaying = false;
          this.talkButtonLabel = this.hasPlayedTalkOnce ? 'REPLAY INTRODUCTION' : 'TALK TO ME';
        });
      });
    } else {
      this.isTalkStarting = false;
      this.isTalkPlaying = !talk.paused;
      this.talkButtonLabel = this.isTalkPlaying ? 'LISTENING...' : 'TALK TO ME';
    }
  }

  // ── Smooth Scroll Navigation ────────────────────────────────────
  scrollTo(sectionId: string, event: Event): void {
    event.preventDefault();
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
