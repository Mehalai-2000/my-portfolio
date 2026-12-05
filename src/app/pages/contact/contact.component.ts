import {
  Component, ElementRef, ViewChild,
  AfterViewInit, OnDestroy, NgZone, Inject, PLATFORM_ID
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { EmailService } from '../../services/email.service';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.css'
})
export class ContactComponent implements AfterViewInit, OnDestroy {

  @ViewChild('contactRoot') contactRootRef!: ElementRef<HTMLElement>;

  contactForm: FormGroup;
  isLoading = false;
  successMessage: string | null = null;
  errorMessage: string | null = null;
  copiedEmail = false;

  readonly emailAddress = 'ramumeha2000@gmail.com';
  readonly locationText = 'Tirunelveli, Tamil Nadu, India';
  readonly linkedinUrl = 'https://www.linkedin.com/in/ramumanimehalai1111/';
  readonly githubUrl = 'https://github.com/Mehalai-2000';

  private triggers: ScrollTrigger[] = [];
  private gsapCtx: gsap.Context | null = null;
  private cleanups: (() => void)[] = [];
  private refreshTimers: ReturnType<typeof setTimeout>[] = [];
  private destroyed = false;
  private isBrowser: boolean;

  constructor(
    private fb: FormBuilder,
    private emailService: EmailService,
    private zone: NgZone,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);

    this.contactForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      subject: ['', [Validators.required, Validators.minLength(3)]],
      message: ['', [Validators.required, Validators.minLength(10)]]
    });
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) return;

    this.zone.runOutsideAngular(() => {
      const t1 = setTimeout(() => {
        if (!this.destroyed) {
          this.initContactAnimations();
        }
      }, 120);
      const t2 = setTimeout(() => {
        if (!this.destroyed) ScrollTrigger.refresh();
      }, 750);
      const t3 = setTimeout(() => {
        if (!this.destroyed) ScrollTrigger.refresh();
      }, 1900);
      this.refreshTimers.push(t1, t2, t3);
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.refreshTimers.forEach(t => clearTimeout(t));
    this.refreshTimers = [];
    this.cleanups.forEach(fn => fn());
    this.cleanups = [];
    this.triggers.forEach(t => t.kill());
    this.triggers = [];
    if (this.gsapCtx) {
      this.gsapCtx.revert();
      this.gsapCtx = null;
    }
  }

  private createScrollReveal(
    triggerEl: Element,
    start: string,
    armFn: () => void,
    playFn: () => void
  ): void {
    armFn();
    let played = false;
    const runOnce = () => {
      if (this.destroyed || played) return;
      played = true;
      playFn();
    };

    const st = ScrollTrigger.create({
      trigger: triggerEl,
      start,
      once: true,
      onEnter: runOnce
    });
    this.triggers.push(st);

    const rect = triggerEl.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.92 && rect.bottom > 0) {
      runOnce();
    }
  }

  private initContactAnimations(): void {
    if (this.destroyed) return;

    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const root = this.contactRootRef?.nativeElement;
    if (!root) return;

    this.gsapCtx = gsap.context(() => {
      const leftCol = root.querySelector('.contact-info-column');
      const formCard = root.querySelector<HTMLElement>('.form-stage-card');
      const footer = root.querySelector('.cine-portfolio-footer');

          // 1. Left Column Staggered Entrance
          if (leftCol) {
            const eyebrowLine = leftCol.querySelector('.eyebrow-accent-line');
            const eyebrowText = leftCol.querySelectorAll('.eyebrow-badge, .eyebrow-dot, .eyebrow-caption');
            const headline = leftCol.querySelector('.contact-main-headline');
            const supportText = leftCol.querySelector('.contact-support-text');
            const statusCard = leftCol.querySelector('.availability-status-card');
            const channelCards = leftCol.querySelectorAll('.channel-item-card');
            const socialItems = leftCol.querySelectorAll('.social-row-label, .social-pill-btn');

            this.createScrollReveal(
              leftCol,
              'top 88%',
              () => {
                if (eyebrowLine) gsap.set(eyebrowLine, { scaleX: 0, transformOrigin: 'left center' });
                if (eyebrowText.length) gsap.set(eyebrowText, { opacity: 0, x: -16 });
                if (headline) gsap.set(headline, { opacity: 0, y: 34, filter: 'blur(6px)' });
                if (supportText) gsap.set(supportText, { opacity: 0, y: 22 });
                if (statusCard) gsap.set(statusCard, { opacity: 0, scale: 0.92, y: 18 });
                if (channelCards.length) gsap.set(channelCards, { opacity: 0, x: -28 });
                if (socialItems.length) gsap.set(socialItems, { opacity: 0, y: 16, scale: 0.92 });
              },
              () => {
                const tl = gsap.timeline();
                if (eyebrowLine) {
                  tl.to(eyebrowLine, { scaleX: 1, duration: 0.5, ease: 'power3.out' }, 0);
                }
                if (eyebrowText.length) {
                  tl.to(eyebrowText, { opacity: 1, x: 0, duration: 0.45, stagger: 0.05, ease: 'power2.out' }, 0.06);
                }
                if (headline) {
                  tl.to(headline, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.85, ease: 'power3.out', clearProps: 'transform,filter' }, 0.14);
                }
                if (supportText) {
                  tl.to(supportText, { opacity: 1, y: 0, duration: 0.65, ease: 'power2.out', clearProps: 'transform' }, 0.28);
                }
                if (statusCard) {
                  tl.to(statusCard, { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: 'back.out(1.4)', clearProps: 'transform' }, 0.36);
                }
                if (channelCards.length) {
                  tl.to(channelCards, { opacity: 1, x: 0, duration: 0.65, stagger: 0.12, ease: 'power2.out', clearProps: 'transform' }, 0.45);
                }
                if (socialItems.length) {
                  tl.to(socialItems, { opacity: 1, y: 0, scale: 1, duration: 0.5, stagger: 0.08, ease: 'back.out(1.4)', clearProps: 'transform' }, 0.62);
                }
              }
            );
          }

      // 2. Right Column Glass Form Card Staggered Entrance + Spotlight Tracking
      if (formCard) {
        const formHeader = formCard.querySelector('.form-inner-header');
        const formGroups = formCard.querySelectorAll('.input-floating-group');
        const submitBtn = formCard.querySelector('.cine-submit-btn');

        this.createScrollReveal(
          formCard,
          'top 88%',
          () => {
            gsap.set(formCard, { opacity: 0, y: 46, scale: 0.95 });
            if (formHeader) gsap.set(formHeader, { opacity: 0, y: 18 });
            if (formGroups.length) gsap.set(formGroups, { opacity: 0, y: 20 });
            if (submitBtn) gsap.set(submitBtn, { opacity: 0, y: 18, scale: 0.96 });
          },
          () => {
            const tl = gsap.timeline({ delay: 0.12 });
            tl.to(formCard, { opacity: 1, y: 0, scale: 1, duration: 0.85, ease: 'power3.out', clearProps: 'transform' }, 0);
            if (formHeader) {
              tl.to(formHeader, { opacity: 1, y: 0, duration: 0.55, ease: 'power2.out', clearProps: 'transform' }, 0.18);
            }
            if (formGroups.length) {
              tl.to(formGroups, { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out', clearProps: 'transform' }, 0.28);
            }
            if (submitBtn) {
              tl.to(submitBtn, { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'back.out(1.4)', clearProps: 'transform' }, 0.52);
            }
          }
        );

        // Cursor-reactive radial spotlight inside form card
        const handleMouseMove = (e: MouseEvent) => {
          const rect = formCard.getBoundingClientRect();
          formCard.style.setProperty('--mouse-x', `${((e.clientX - rect.left) / rect.width) * 100}%`);
          formCard.style.setProperty('--mouse-y', `${((e.clientY - rect.top) / rect.height) * 100}%`);
        };
        formCard.addEventListener('mousemove', handleMouseMove);
        this.cleanups.push(() => formCard.removeEventListener('mousemove', handleMouseMove));
      }

      // 3. Footer Reveal
      if (footer) {
        this.createScrollReveal(
          footer,
          'top bottom',
          () => gsap.set(footer, { opacity: 0, y: 20 }),
          () => gsap.to(footer, { opacity: 1, y: 0, duration: 0.65, ease: 'power2.out', clearProps: 'transform' })
        );
      }
    }, root);

    ScrollTrigger.refresh();
  }

  // ── Copy email helper ─────────────────────────────────────────────────
  copyEmail(): void {
    if (!this.isBrowser) return;

    navigator.clipboard.writeText(this.emailAddress).then(() => {
      this.zone.run(() => {
        this.copiedEmail = true;
      });
      setTimeout(() => {
        if (!this.destroyed) {
          this.zone.run(() => {
            this.copiedEmail = false;
          });
        }
      }, 3000);
    }).catch(() => {
      // Fallback
    });
  }

  // ── Form Submission with EmailJS ──────────────────────────────────────
  async onSubmit(): Promise<void> {
    this.successMessage = null;
    this.errorMessage = null;

    if (this.contactForm.invalid) {
      this.contactForm.markAllAsTouched();
      this.errorMessage = 'Please complete all required fields with valid information.';
      setTimeout(() => {
        if (!this.destroyed) this.errorMessage = null;
      }, 4000);
      return;
    }

    this.isLoading = true;
    const formValues = this.contactForm.value;

    try {
      const currentTime = new Date().toLocaleString();

      await this.emailService.sendEmail({
        name: formValues.name,
        time: currentTime,
        message: formValues.message,
        reply_to: formValues.email,
        subject: formValues.subject
      });

      this.successMessage = 'Your message has been delivered successfully. I will get back to you shortly!';
      this.contactForm.reset();

      setTimeout(() => {
        if (!this.destroyed) this.successMessage = null;
      }, 6000);

    } catch (error) {
      console.error('EmailJS send error:', error);
      this.errorMessage = 'Failed to deliver message via automated gateway. Please email me directly at ' + this.emailAddress;
    } finally {
      this.isLoading = false;
    }
  }

  // Helper getters for validation styling in template
  get isNameInvalid(): boolean {
    const c = this.contactForm.get('name');
    return !!(c && c.invalid && (c.dirty || c.touched));
  }

  get isEmailInvalid(): boolean {
    const c = this.contactForm.get('email');
    return !!(c && c.invalid && (c.dirty || c.touched));
  }

  get isSubjectInvalid(): boolean {
    const c = this.contactForm.get('subject');
    return !!(c && c.invalid && (c.dirty || c.touched));
  }

  get isMessageInvalid(): boolean {
    const c = this.contactForm.get('message');
    return !!(c && c.invalid && (c.dirty || c.touched));
  }
}
