import {
  Component, HostListener, AfterViewInit, OnDestroy, Inject, PLATFORM_ID
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';

interface NavItem {
  id: string;
  label: string;
}

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css']
})
export class NavbarComponent implements AfterViewInit, OnDestroy {

  isScrolled = false;
  activeSection = 'home';
  isMobileMenuOpen = false;

  readonly navItems: NavItem[] = [
    { id: 'home', label: 'Home' },
    { id: 'about', label: 'About' },
    { id: 'skills', label: 'Skills' },
    { id: 'experience', label: 'Experience' },
    { id: 'projects', label: 'Projects' },
    { id: 'contact', label: 'Contact' },
  ];

  private isBrowser: boolean;

  constructor(@Inject(PLATFORM_ID) platformId: object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngAfterViewInit(): void {
    if (this.isBrowser) {
      this.checkScrollPosition();
    }
  }

  ngOnDestroy(): void {
    if (this.isBrowser && this.isMobileMenuOpen) {
      document.body.style.overflow = '';
    }
  }

  @HostListener('window:scroll', [])
  onWindowScroll(): void {
    if (!this.isBrowser) return;
    this.checkScrollPosition();
  }

  @HostListener('document:keydown.escape')
  onEscapePress(): void {
    if (this.isMobileMenuOpen) {
      this.closeMobileMenu();
    }
  }

  private checkScrollPosition(): void {
    if (!this.isBrowser) return;

    const aboutElement = document.getElementById('about');
    const headerHeight = 85;

          // 1. While About section is still below the viewport header (hero video in progress):
          if (aboutElement) {
            const aboutRect = aboutElement.getBoundingClientRect();
            if (aboutRect.top > headerHeight + 60) {
              this.activeSection = 'home';
              this.isScrolled = false;
              return;
            }
          } else if (window.scrollY < 300) {
            this.activeSection = 'home';
            this.isScrolled = false;
            return;
          }

          // 2. Scrolled past Home into subsequent sections:
          this.isScrolled = true;

          // Check sections from bottom to top so active section reflects user scroll depth
          const orderedSectionIds = ['contact', 'projects', 'skills', 'experience', 'about'];

          for (const secId of orderedSectionIds) {
            const el = document.getElementById(secId);
            if (el) {
              const rect = el.getBoundingClientRect();
              if (rect.top <= headerHeight + 140 && rect.bottom > headerHeight + 20) {
                this.activeSection = secId;
                return;
              }
            }
          }

            // Fallback when near About top:
            if (aboutElement && aboutElement.getBoundingClientRect().top <= headerHeight + 60) {
              this.activeSection = 'about';
            } else {
              this.activeSection = 'home';
              this.isScrolled = false;
            }
          }

          toggleMobileMenu(): void {
            this.isMobileMenuOpen = !this.isMobileMenuOpen;
            if(this.isBrowser) {
            document.body.style.overflow = this.isMobileMenuOpen ? 'hidden' : '';
          }
        }

        closeMobileMenu(): void {
          this.isMobileMenuOpen = false;
          if(this.isBrowser) {
          document.body.style.overflow = '';
        }
      }

      scrollTo(targetId: string, event ?: Event): void {
        if(event) {
          event.preventDefault();
        }

    this.closeMobileMenu();

        if(!this.isBrowser) return;

        if(targetId === 'home') {
        window.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
        this.activeSection = 'home';
        this.isScrolled = false;
        return;
      }

      const target = document.getElementById(targetId);
      if (target) {
        const headerOffset = 76;
        const elementPosition = target.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

        window.scrollTo({
          top: Math.max(0, offsetPosition),
          behavior: 'smooth'
        });

        this.activeSection = targetId;
      }
    }
  }
