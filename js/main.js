/**
 * Mphysiocare — Kinesitherapie Merksem
 * Main JavaScript
 */

(function() {
    'use strict';

    // ==========================================================================
    // DOM Elements
    // ==========================================================================
    const header = document.getElementById('header');
    const nav = document.getElementById('nav');
    const navToggle = document.getElementById('navToggle');
    const floatingCta = document.getElementById('floatingCta');
    const contactForm = document.getElementById('contactForm');
    const formMessage = document.getElementById('formMessage');
    const yearSpan = document.getElementById('year');

    // ==========================================================================
    // Header Scroll Effect
    // ==========================================================================
    let lastScrollY = window.scrollY;
    let ticking = false;

    function updateHeader() {
        const scrollY = window.scrollY;
        
        // Add scrolled class for shadow
        if (scrollY > 50) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }

        // Zwevende knop: pas na de hero, en weg zodra het formulier in beeld komt (hij viel over "Verstuur")
        const contact = document.getElementById('contact');
        const bijFormulier = contact && contact.getBoundingClientRect().top < window.innerHeight * 0.7;
        if (floatingCta) floatingCta.classList.toggle('visible', scrollY > 400 && !bijFormulier);

        lastScrollY = scrollY;
        ticking = false;
    }

    window.addEventListener('scroll', function() {
        if (!ticking) {
            window.requestAnimationFrame(updateHeader);
            ticking = true;
        }
    }, { passive: true });

    // ==========================================================================
    // Mobile Navigation
    // ==========================================================================
    if (navToggle && nav) {
        const menuLabels = document.documentElement.lang === 'pl'
            ? { open: 'Otwórz menu', dicht: 'Zamknij menu' }
            : { open: 'Menu openen', dicht: 'Menu sluiten' };

        function setNav(open) {
            navToggle.classList.toggle('active', open);
            nav.classList.toggle('active', open);
            navToggle.setAttribute('aria-expanded', String(open));
            navToggle.setAttribute('aria-label', open ? menuLabels.dicht : menuLabels.open);
        }

        navToggle.addEventListener('click', function() {
            setNav(!nav.classList.contains('active'));
        });

        // Close nav when clicking a link
        nav.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', function() {
                setNav(false);
            });
        });

        // Close nav when clicking outside
        document.addEventListener('click', function(e) {
            if (nav.classList.contains('active') && !nav.contains(e.target) && !navToggle.contains(e.target)) {
                setNav(false);
            }
        });
    }

    // ==========================================================================
    // Floating CTA Click
    // ==========================================================================
    if (floatingCta) {
        floatingCta.addEventListener('click', function() {
            const contactSection = document.getElementById('contact');
            if (contactSection) {
                contactSection.scrollIntoView({ behavior: 'smooth' });
            }
        });
    }

    // ==========================================================================
    // Smooth Scroll for anchor links
    // ==========================================================================
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            
            // Skip if it's just "#"
            if (href === '#') return;
            
            const target = document.querySelector(href);
            if (target) {
                e.preventDefault();
                
                const headerHeight = header ? header.offsetHeight : 0;
                const targetPosition = target.getBoundingClientRect().top + window.pageYOffset - headerHeight - 20;
                
                window.scrollTo({
                    top: targetPosition,
                    behavior: 'smooth'
                });
            }
        });
    });

    // ==========================================================================
    // Contactformulier (eigen backend: /api/contact.php)
    // ==========================================================================
    const pageLang = (document.documentElement.lang || 'nl').toLowerCase() === 'pl' ? 'pl' : 'nl';
    const formText = {
        nl: {
            name: 'Vul alstublieft uw naam in.',
            email: 'Vul alstublieft uw e-mailadres in.',
            emailInvalid: 'Vul alstublieft een geldig e-mailadres in.',
            consent: 'Geef alstublieft toestemming voor het verwerken van uw gegevens.',
            sending: 'Versturen...',
            success: 'Bedankt voor uw aanvraag! We nemen zo snel mogelijk contact met u op.',
            sent: 'Verstuurd!',
            checkMail: 'Check uw mail: de bevestiging is onderweg naar ',
            spam: 'Niets ontvangen? Kijk ook even bij uw spam.',
            again: 'Nog een aanvraag versturen',
            error: 'Er is iets misgegaan. Probeer het opnieuw of neem telefonisch contact op: +32 483 18 26 63.'
        },
        pl: {
            name: 'Proszę podać imię i nazwisko.',
            email: 'Proszę podać adres e-mail.',
            emailInvalid: 'Proszę podać prawidłowy adres e-mail.',
            consent: 'Proszę wyrazić zgodę na przetwarzanie danych.',
            sending: 'Wysyłanie...',
            success: 'Dziękujemy za zapytanie! Skontaktujemy się z Tobą jak najszybciej.',
            sent: 'Wysłano!',
            checkMail: 'Sprawdź pocztę: potwierdzenie jest w drodze na adres ',
            spam: 'Nic nie doszło? Zajrzyj też do spamu.',
            again: 'Wyślij kolejne zapytanie',
            error: 'Coś poszło nie tak. Spróbuj ponownie lub zadzwoń: +32 483 18 26 63.'
        }
    }[pageLang];

    if (contactForm) {
        // Tijdstip waarop het formulier geladen werd (antispam)
        const tsField = document.getElementById('formTs');
        if (tsField) tsField.value = Date.now();

        contactForm.addEventListener('submit', function(e) {
            e.preventDefault();

            const name = document.getElementById('name');
            const email = document.getElementById('email');
            const consent = contactForm.querySelector('input[name="consent"]');

            formMessage.textContent = '';
            formMessage.className = 'form-message';

            if (!name.value.trim()) {
                showFormMessage(formText.name, 'error');
                name.focus();
                return;
            }
            if (!email.value.trim()) {
                showFormMessage(formText.email, 'error');
                email.focus();
                return;
            }
            if (!isValidEmail(email.value)) {
                showFormMessage(formText.emailInvalid, 'error');
                email.focus();
                return;
            }
            if (consent && !consent.checked) {
                showFormMessage(formText.consent, 'error');
                consent.focus();
                return;
            }

            const submitBtn = contactForm.querySelector('button[type="submit"]');
            const originalText = submitBtn.innerHTML;
            submitBtn.innerHTML = '<span>' + formText.sending + '</span>';
            submitBtn.disabled = true;

            fetch(contactForm.action, {
                method: 'POST',
                body: new FormData(contactForm),
                headers: { 'Accept': 'application/json' }
            })
            .then(response => response.json().catch(() => ({ ok: false })))
            .then(data => {
                if (data.ok) {
                    const address = data.mail ? email.value.trim() : '';
                    submitBtn.innerHTML = originalText;
                    flyAway(function() {
                        contactForm.reset();
                        if (tsField) tsField.value = Date.now();
                        showSent(data.message || formText.success, address);
                    });
                } else {
                    showFormMessage(data.message || formText.error, 'error');
                }
            })
            .catch(() => {
                showFormMessage(formText.error, 'error');
            })
            .finally(() => {
                submitBtn.innerHTML = originalText;
                submitBtn.disabled = false;
            });
        });
    }

    // --------------------------------------------------------------------------
    // Na het versturen: het formulier vouwt zich op, gaat in een envelop en vliegt weg
    // --------------------------------------------------------------------------
    const DROP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2C10.8 6 5.8 10.9 5.8 15.2a6.2 6.2 0 0 0 12.4 0C18.2 10.9 13.2 6 12 3.2Z" fill="currentColor"/></svg>';

    function flyAway(done) {
        if (!contactForm.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            done();
            return;
        }
        // Het formulier moet in beeld staan, ook op een klein scherm
        const seen = contactForm.getBoundingClientRect();
        const middle = seen.top + seen.height / 2;
        const offCentre = Math.abs(middle - window.innerHeight / 2) > window.innerHeight * 0.18;
        if (offCentre) contactForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (document.activeElement) document.activeElement.blur();
        setTimeout(function() { playEnvelope(done); }, offCentre ? 550 : 0);
    }

    function playEnvelope(done) {
        const box = contactForm.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const width = Math.min(320, vw * 0.74);
        const height = width * 0.62;
        const third = box.height / 3;

        const layer = document.createElement('div');
        layer.className = 'mail-fly';
        layer.setAttribute('aria-hidden', 'true');
        layer.innerHTML = '<div class="mail-drops">' + ('<i>' + DROP + '</i>').repeat(4) + '</div>' +
            '<div class="mail-env"><div class="mail-back"></div><div class="mail-flap"></div>' +
            '<div class="mail-paper"></div><div class="mail-front"></div><div class="mail-seal">' + DROP + '</div></div>';

        // Drie stroken papier met elk een deel van het ingevulde formulier
        const paper = layer.querySelector('.mail-paper');
        const strips = [0, 1, 2].map(function(i) {
            const strip = document.createElement('div');
            const front = document.createElement('div');
            const back = document.createElement('div');
            const copy = contactForm.cloneNode(true);
            strip.className = 'mail-strip';
            front.className = 'mail-side';
            back.className = 'mail-side mail-reverse';
            copy.inert = true;
            copy.querySelectorAll('[id]').forEach(function(el) { el.removeAttribute('id'); });
            copy.removeAttribute('id');
            copy.querySelectorAll('select').forEach(function(el) { el.selectedIndex = contactForm.querySelector('select').selectedIndex; });
            Object.assign(copy.style, { width: box.width + 'px', height: box.height + 'px', top: -third * i + 'px' });
            Object.assign(strip.style, { height: third + 'px', top: third * i + 'px', transformOrigin: i === 0 ? '50% 100%' : '50% 0' });
            front.appendChild(copy);
            strip.append(front, back);
            paper.appendChild(strip);
            return strip;
        });

        const env = layer.querySelector('.mail-env');
        const centreX = box.left + box.width / 2;
        const centreY = Math.min(Math.max(box.top + box.height / 2, height), vh - height);
        Object.assign(env.style, { width: width + 'px', height: height + 'px', left: centreX - width / 2 + 'px', top: centreY - height / 2 + 'px' });
        const paperTop = box.top - (centreY - height / 2);
        Object.assign(paper.style, { width: box.width + 'px', height: box.height + 'px', left: (width - box.width) / 2 + 'px', top: paperTop + 'px' });
        document.body.appendChild(layer);
        contactForm.style.minHeight = box.height + 'px';
        contactForm.classList.add('is-away');

        const move = function(el, frames, delay, duration, easing) {
            return el.animate(frames, { delay: delay, duration: duration, easing: easing || 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'both' });
        };
        const find = function(name) { return layer.querySelector('.mail-' + name); };

        // 1. Vouwen: bovenkant naar voren, onderkant eroverheen
        strips[0].style.zIndex = 2;
        strips[2].style.zIndex = 3;
        move(strips[0], [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-179.5deg) translateZ(-1px)' }], 60, 560);
        move(strips[2], [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(179deg) translateZ(-2px)' }], 330, 560);

        // 2. De brief wordt klein en zakt in de envelop
        const scaleX = width * 0.88 / box.width;
        const scaleY = Math.min(scaleX, height * 0.8 / third);
        const shift = function(y) {
            return 'translateY(' + (y - paperTop - box.height / 2) + 'px) scale(' + scaleX + ', ' + scaleY + ')';
        };
        move(paper, [
            { transform: 'none', easing: 'cubic-bezier(0.45, 0, 0.2, 1)' },
            { transform: shift(-height * 0.34), offset: 0.5, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' },
            { transform: shift(height * 0.54), offset: 1 }
        ], 780, 1050);
        ['back', 'front', 'flap'].forEach(function(name) {
            const flip = name === 'flap' ? ' scaleY(-1)' : '';
            move(find(name), [{ opacity: 0, transform: 'translateY(70px)' + flip }, { opacity: 1, transform: 'translateY(0)' + flip }], 820, 460, 'cubic-bezier(0.22, 1, 0.36, 1)');
        });

        // 3. Klep dicht en zegel erop
        const flap = find('flap');
        setTimeout(function() {
            flap.style.zIndex = 5;
            move(flap, [{ transform: 'scaleY(-1)', backgroundColor: '#C99792' }, { transform: 'scaleY(0)', backgroundColor: '#C99792', offset: 0.45 }, { transform: 'scaleY(0)', backgroundColor: '#E9C6BB', offset: 0.46 }, { transform: 'scaleY(1)', backgroundColor: '#E9C6BB' }], 0, 340);
        }, 1800);
        move(find('seal'), [{ opacity: 0, transform: 'scale(2.1)' }, { opacity: 1, transform: 'scale(0.88)', offset: 0.6 }, { opacity: 1, transform: 'scale(1)' }], 2110, 300);

        // 4. Even aanzetten en dan met een boog het scherm uit, met een spoor van druppels
        const outX = Math.max(vw - centreX, vw * 0.3) + width * 0.4;
        const outY = -(centreY + height);
        const path = [
            { transform: 'translate(0, 0) rotate(0deg) scale(1)', easing: 'ease-in-out' },
            { transform: 'translate(-26px, 18px) rotate(-7deg) scale(0.97)', offset: 0.2, easing: 'cubic-bezier(0.5, 0, 0.8, 0.6)' },
            { transform: 'translate(' + outX * 0.22 + 'px, ' + outY * 0.2 + 'px) rotate(5deg) scale(0.86)', offset: 0.55, easing: 'linear' },
            { transform: 'translate(' + outX * 0.52 + 'px, ' + outY * 0.58 + 'px) rotate(13deg) scale(0.68)', offset: 0.78, easing: 'cubic-bezier(0.3, 0.4, 0.8, 1)' },
            { transform: 'translate(' + outX * 0.85 + 'px, ' + outY * 1.08 + 'px) rotate(20deg) scale(0.5)' }
        ];
        move(env, path, 2440, 1150, 'linear');
        layer.querySelectorAll('.mail-drops i').forEach(function(drop, i) {
            Object.assign(drop.style, { left: centreX - 9 + 'px', top: centreY - 9 + 'px' });
            move(drop, path, 2440 + 110 * (i + 1), 1150, 'linear');
            move(drop, [{ opacity: 0 }, { opacity: 0, offset: 0.38 }, { opacity: 0.85 - i * 0.17, offset: 0.55 }, { opacity: 0 }], 2440 + 110 * (i + 1), 1150, 'linear');
        });

        setTimeout(done, 3320);
        setTimeout(function() { layer.remove(); }, 4200);
    }

    function showSent(message, address) {
        const panel = document.createElement('div');
        panel.className = 'sent';
        panel.setAttribute('role', 'status');
        panel.innerHTML = '<svg class="sent-icon" viewBox="0 0 96 96" fill="none" aria-hidden="true"><circle cx="48" cy="48" r="46" fill="#F4E1DA"/><path class="sent-check" pathLength="1" d="M30 49.5 43 62l24-27" stroke="#7E5458" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '<h3 tabindex="-1"></h3><p class="sent-mail"></p><p class="sent-text"></p><button type="button" class="sent-again"></button>';
        panel.querySelector('h3').textContent = formText.sent;
        panel.querySelector('.sent-text').textContent = message + (address ? ' ' + formText.spam : '');
        const mailLine = panel.querySelector('.sent-mail');
        if (address) {
            const strong = document.createElement('strong');
            strong.textContent = address;
            mailLine.append(formText.checkMail, strong);
        } else {
            mailLine.remove();
        }
        const again = panel.querySelector('.sent-again');
        again.textContent = formText.again;
        again.addEventListener('click', function() {
            panel.remove();
            contactForm.classList.remove('is-away');
            contactForm.style.minHeight = '';
            document.getElementById('name').focus();
        });
        contactForm.classList.add('is-away');
        contactForm.appendChild(panel);
        panel.querySelector('h3').focus({ preventScroll: true });
        const place = panel.getBoundingClientRect();
        if (place.top < 80 || place.bottom > window.innerHeight) panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    function showFormMessage(message, type) {
        formMessage.textContent = message;
        formMessage.className = 'form-message ' + type;
        
        // Scroll message into view on mobile
        if (window.innerWidth < 768) {
            formMessage.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }

    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // ==========================================================================
    // Current Year
    // ==========================================================================
    if (yearSpan) {
        yearSpan.textContent = new Date().getFullYear();
    }

    // ==========================================================================
    // Scroll Animations (Intersection Observer)
    // ==========================================================================
    const observerOptions = {
        root: null,
        rootMargin: '0px 0px -100px 0px',
        threshold: 0.1
    };

    const observer = new IntersectionObserver(function(entries) {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    // Add animation to elements
    function initScrollAnimations() {
        const animatedElements = document.querySelectorAll(
            '.service-card, .practice-card, .testimonial, .credential'
        );
        
        animatedElements.forEach((el, index) => {
            el.classList.add('animate-on-scroll');
            el.style.transitionDelay = `${index * 0.1}s`;
            observer.observe(el);
        });
    }

    // ==========================================================================
    // Service Cards Hover Effect
    // ==========================================================================
    function initServiceCards() {
        const serviceCards = document.querySelectorAll('.service-card');
        
        serviceCards.forEach(card => {
            card.addEventListener('mouseenter', function() {
                this.style.zIndex = '10';
            });
            
            card.addEventListener('mouseleave', function() {
                this.style.zIndex = '';
            });
        });
    }

    // ==========================================================================
    // Preload Images
    // ==========================================================================
    function preloadCriticalImages() {
        const criticalImages = document.querySelectorAll('.hero-image, .service-image img');
        
        criticalImages.forEach(img => {
            if (img.loading === 'lazy') {
                img.loading = 'eager';
            }
        });
    }

    // ==========================================================================
    // About Section Photo Slider
    // ==========================================================================
    const aboutSlider = document.getElementById('aboutSlider');
    
    if (aboutSlider) {
        const slides = aboutSlider.querySelectorAll('.about-slide');
        const dots = aboutSlider.querySelectorAll('.slider-dot');
        const prevBtn = aboutSlider.querySelector('.slider-btn-prev');
        const nextBtn = aboutSlider.querySelector('.slider-btn-next');
        let currentSlide = 0;
        let autoSlideInterval;

        function goToSlide(index) {
            // Wrap around
            if (index < 0) index = slides.length - 1;
            if (index >= slides.length) index = 0;
            
            // Update slides
            slides.forEach((slide, i) => {
                slide.classList.toggle('active', i === index);
            });
            
            // Update dots
            dots.forEach((dot, i) => {
                dot.classList.toggle('active', i === index);
            });
            
            currentSlide = index;
        }

        function nextSlide() {
            goToSlide(currentSlide + 1);
        }

        function prevSlide() {
            goToSlide(currentSlide - 1);
        }

        // Event listeners
        if (prevBtn) prevBtn.addEventListener('click', prevSlide);
        if (nextBtn) nextBtn.addEventListener('click', nextSlide);
        
        dots.forEach((dot, index) => {
            dot.addEventListener('click', () => goToSlide(index));
        });

        // Auto-slide every 5 seconds
        function startAutoSlide() {
            autoSlideInterval = setInterval(nextSlide, 5000);
        }

        function stopAutoSlide() {
            clearInterval(autoSlideInterval);
        }

        // Pause on hover
        aboutSlider.addEventListener('mouseenter', stopAutoSlide);
        aboutSlider.addEventListener('mouseleave', startAutoSlide);

        // Start auto-slide
        startAutoSlide();

        // Touch/swipe support
        let touchStartX = 0;
        let touchEndX = 0;

        aboutSlider.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
            stopAutoSlide();
        }, { passive: true });

        aboutSlider.addEventListener('touchend', (e) => {
            touchEndX = e.changedTouches[0].screenX;
            handleSwipe();
            startAutoSlide();
        }, { passive: true });

        function handleSwipe() {
            const swipeThreshold = 50;
            const diff = touchStartX - touchEndX;
            
            if (Math.abs(diff) > swipeThreshold) {
                if (diff > 0) {
                    nextSlide(); // Swipe left
                } else {
                    prevSlide(); // Swipe right
                }
            }
        }
    }

    // ==========================================================================
    // Active Navigation Link
    // ==========================================================================
    function updateActiveNavLink() {
        const sections = document.querySelectorAll('section[id]');
        const navLinks = document.querySelectorAll('.nav-link');
        
        let currentSection = '';
        
        sections.forEach(section => {
            const sectionTop = section.offsetTop - 150;
            const sectionHeight = section.offsetHeight;
            
            if (window.scrollY >= sectionTop && window.scrollY < sectionTop + sectionHeight) {
                currentSection = section.getAttribute('id');
            }
        });
        
        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${currentSection}`) {
                link.classList.add('active');
            }
        });
    }

    window.addEventListener('scroll', updateActiveNavLink, { passive: true });

    // ==========================================================================
    // Initialize
    // ==========================================================================
    function init() {
        // Initial header state
        updateHeader();
        
        // Initialize components
        initScrollAnimations();
        initServiceCards();
        preloadCriticalImages();
        updateActiveNavLink();
        
        // Add loaded class to body for animations
        document.body.classList.add('loaded');
    }

    // Run on DOMContentLoaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // ==========================================================================
    // Performance: Reduce motion for users who prefer it
    // ==========================================================================
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    
    if (prefersReducedMotion.matches) {
        document.documentElement.style.setProperty('--transition-base', '0.01s');
        document.documentElement.style.setProperty('--transition-slow', '0.01s');
        document.documentElement.style.setProperty('--transition-slower', '0.01s');
    }

    // ==========================================================================
    // Map Modal Functions
    // ==========================================================================
    function openMapModal() {
        const modal = document.getElementById('mapModal');
        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    }

    function closeMapModal() {
        const modal = document.getElementById('mapModal');
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
        }
    }

    document.querySelectorAll('.practice-map-link').forEach(el => el.addEventListener('click', openMapModal));
    document.querySelectorAll('.map-modal-close, .map-modal-backdrop').forEach(el => el.addEventListener('click', closeMapModal));

    // Close modal on escape key
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            closeMapModal();
        }
    });

    // ==========================================================================
    // Language Detection Banner (Optie 2)
    // ==========================================================================
    function initLangBanner() {
        const banner = document.getElementById('langBanner');
        if (!banner) return;

        // Check if user already dismissed the banner
        if (localStorage.getItem('mphysio-lang-banner-dismissed')) {
            banner.classList.add('hidden');
            return;
        }

        // Detect browser language
        const browserLang = (navigator.language || navigator.userLanguage || '').toLowerCase();
        
        // Detect current page language (check HTML lang attribute AND URL)
        const htmlLang = document.documentElement.lang.toLowerCase();
        const currentPage = window.location.pathname.toLowerCase();
        const isPolishPage = htmlLang === 'pl' || currentPage.includes('-pl') || currentPage.includes('_pl');
        
        // Check if browser is Polish
        const isPolishBrowser = browserLang.startsWith('pl');


        // Only show if there's a mismatch
        if ((isPolishBrowser && !isPolishPage) || (!isPolishBrowser && isPolishPage)) {
            // Show banner after a short delay
            setTimeout(function() {
                banner.classList.add('visible');
            }, 1500);

            // Auto-hide after 12 seconds
            setTimeout(function() {
                if (banner.classList.contains('visible')) {
                    banner.classList.remove('visible');
                }
            }, 12000);
        } else {
            // No mismatch - hide banner
            banner.classList.add('hidden');
        }
    }

    function closeLangBanner() {
        const banner = document.getElementById('langBanner');
        if (banner) {
            banner.classList.remove('visible');
            localStorage.setItem('mphysio-lang-banner-dismissed', 'true');
        }
    }
    document.querySelectorAll('.lang-banner-close').forEach(el => el.addEventListener('click', closeLangBanner));

    // Initialize banner
    initLangBanner();

    // ==========================================================================
    // Servicekaarten op gsm omdraaien bij "Meer info" (op pc opent het venster hieronder)
    // ==========================================================================
    const serviceCards = document.querySelectorAll('.service-card[data-service]');
    const treatment = document.getElementById('treatment');
    // Zelfde grens als in css/styles.css
    const wide = window.matchMedia('(min-width: 861px)');
    const usesWindow = function() { return wide.matches && !!treatment && !!treatment.showModal; };

    function setFlipped(card, flipped, moveFocus) {
        const front = card.querySelector('.service-front');
        const back = card.querySelector('.service-back');
        const btn = card.querySelector('.service-flip-btn');

        card.classList.toggle('is-flipped', flipped);
        if (btn) btn.setAttribute('aria-expanded', String(flipped));

        // Alleen de zichtbare kant is bereikbaar met toetsenbord/schermlezer
        if (flipped) {
            back.removeAttribute('inert');
            front.setAttribute('inert', '');
        } else {
            front.removeAttribute('inert');
            back.setAttribute('inert', '');
        }

        if (moveFocus) {
            setTimeout(function() {
                const target = flipped ? back.querySelector('.service-back-hint') : btn;
                if (target) target.focus({ preventScroll: true });
            }, 350);
        }
    }

    serviceCards.forEach(function(card) {
        // Klik op de voorkant (of op "Meer info") = omdraaien
        card.querySelector('.service-front').addEventListener('click', function(e) {
            if (usesWindow()) return;
            // Andere omgedraaide kaarten terugdraaien
            serviceCards.forEach(function(other) {
                if (other !== card && other.classList.contains('is-flipped')) setFlipped(other, false, false);
            });
            setFlipped(card, true, e.detail === 0);
        });

        // Klik op de achterkant = terugdraaien (behalve op "Afspraak maken")
        card.querySelector('.service-back').addEventListener('click', function(e) {
            if (e.target.closest('.service-book')) return;
            setFlipped(card, false, e.detail === 0); // e.detail 0 = toetsenbord: focus terugzetten
        });

        // "Afspraak maken": behandeling alvast invullen in het formulier
        card.querySelector('.service-book').addEventListener('click', function() {
            const select = document.getElementById('service');
            if (select) select.value = this.dataset.service;
            setTimeout(function() { setFlipped(card, false, false); }, 600);
        });
    });

    // Escape = alle kaarten terugdraaien
    document.addEventListener('keydown', function(e) {
        if (e.key !== 'Escape') return;
        serviceCards.forEach(function(card) {
            if (card.classList.contains('is-flipped')) setFlipped(card, false, card.contains(document.activeElement));
        });
    });

    // ==========================================================================
    // Behandelingen: op pc laat "Meer info" de kaart uitgroeien tot een venster
    // ==========================================================================
    const treatmentCards = Array.from(serviceCards);

    if (treatment && treatment.showModal && treatmentCards.length) {
        const part = function(selector) { return treatment.querySelector(selector); };
        const photo = part('.treatment-photo');
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
        const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
        let current = 0;
        let closing = false;

        const fillTreatment = function(index) {
            const card = treatmentCards[index];
            const next = treatmentCards[(index + 1) % treatmentCards.length];
            const cardImage = card.querySelector('.service-image img');
            current = index;
            part('.treatment-photo img').src = cardImage.src;
            part('.treatment-photo img').alt = cardImage.alt;
            part('#treatment-title').textContent = card.querySelector('.service-title').textContent;
            part('.treatment-text').textContent = card.querySelector('.service-back-text').textContent;
            const list = part('.treatment-for ul');
            list.textContent = '';
            card.querySelectorAll('.service-back-list li').forEach(function(item) {
                const li = document.createElement('li');
                li.textContent = item.textContent.trim();
                list.appendChild(li);
            });
            part('[data-step="1"] span').textContent = next.querySelector('.service-title').textContent;
        };

        // Beginstand: het venster ligt precies op de foto van de kaart
        const cardFrame = function(card) {
            const image = card.querySelector('.service-image').getBoundingClientRect();
            if (image.bottom < 0 || image.top > window.innerHeight) return null;
            const box = treatment.getBoundingClientRect();
            const scale = image.width / photo.offsetWidth;
            const right = Math.max(0, box.width - photo.offsetWidth);
            const bottom = Math.max(0, box.height - card.offsetHeight / scale);
            return {
                transform: 'translate(' + (image.left - box.left) + 'px, ' + (image.top - box.top) + 'px) scale(' + scale + ')',
                clipPath: 'inset(0px ' + right + 'px ' + bottom + 'px 0px round 24px)'
            };
        };
        const openFrame = { transform: 'none', clipPath: 'inset(-120px -120px -120px -120px round 30px)' };

        // Titel, tekst, knoppen en lijst komen na elkaar zacht binnen
        const revealContent = function(from, wait) {
            if (calm.matches) return;
            const move = function(row, order) {
                row.animate([
                    { opacity: 0, transform: 'translateX(' + from + 'px)' },
                    { opacity: 1, transform: 'none' }
                ], { duration: 520, delay: wait + order * 55, easing: EASE, fill: 'backwards' });
            };
            treatment.querySelectorAll('.treatment-body > *').forEach(move);
            treatment.querySelectorAll('.treatment-for h3, .treatment-for li').forEach(function(row, i) { move(row, i + 1.5); });
        };

        const stopAnimations = function() {
            treatment.getAnimations({ subtree: true }).forEach(function(a) { a.cancel(); });
        };

        const openTreatment = function(index) {
            if (treatment.open) return;
            fillTreatment(index);
            const bar = window.innerWidth - document.documentElement.clientWidth;
            document.documentElement.style.overflow = 'hidden';
            if (bar) document.body.style.paddingRight = bar + 'px';
            treatment.classList.remove('is-closing');
            treatment.showModal();
            treatment.scrollTop = 0;
            part('.treatment-body').scrollTop = 0;
            if (calm.matches) return;
            const start = cardFrame(treatmentCards[index]);
            if (start) {
                treatment.animate([start, openFrame], { duration: 620, easing: EASE });
                treatment.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 80 });
            }
            revealContent(36, 170);
        };

        const closeTreatment = function(done) {
            if (!treatment.open || closing) return;
            closing = true;
            const card = treatmentCards[current];
            const finish = function() {
                treatment.close();
                treatment.classList.remove('is-closing');
                stopAnimations();
                document.documentElement.style.overflow = '';
                document.body.style.paddingRight = '';
                closing = false;
                if (done) done();
                else card.querySelector('.service-flip-btn').focus({ preventScroll: true });
            };
            if (calm.matches) { finish(); return; }
            treatment.classList.add('is-closing');
            const end = done ? null : cardFrame(card);
            const options = { duration: end ? 360 : 240, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' };
            treatment.animate(end
                ? [Object.assign({ opacity: 1 }, openFrame), { opacity: 1, offset: 0.7 }, Object.assign({ opacity: 0 }, end)]
                : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.97)' }], options);
            setTimeout(finish, options.duration);
        };

        treatmentCards.forEach(function(card, index) {
            card.querySelector('.service-front').addEventListener('click', function() { if (usesWindow()) openTreatment(index); });
        });

        treatment.addEventListener('click', function(e) {
            const step = e.target.closest('[data-step]');
            if (e.target === treatment || e.target.closest('[data-close]')) {
                closeTreatment();
            } else if (step) {
                const direction = Number(step.dataset.step);
                fillTreatment((current + direction + treatmentCards.length) % treatmentCards.length);
                if (!calm.matches) part('.treatment-photo img').animate([
                    { opacity: 0, transform: 'translateX(' + direction * 40 + 'px) scale(1.06)' },
                    { opacity: 1, transform: 'none' }
                ], { duration: 560, easing: EASE });
                revealContent(direction * 28, 0);
            } else if (e.target.closest('.treatment-book')) {
                // Behandeling alvast invullen in het formulier en ernaartoe gaan
                e.preventDefault();
                e.stopPropagation();
                const select = document.getElementById('service');
                if (select) select.value = treatmentCards[current].dataset.service;
                closeTreatment(function() {
                    document.getElementById('contact').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
                });
            }
        });

        // Schermlezers: op pc opent de knop een venster, op gsm klapt de kaart om
        const setButtons = function() {
            treatmentCards.forEach(function(card) {
                const btn = card.querySelector('.service-flip-btn');
                if (wide.matches) {
                    if (card.classList.contains('is-flipped')) setFlipped(card, false, false);
                    btn.setAttribute('aria-haspopup', 'dialog');
                    btn.removeAttribute('aria-expanded');
                } else {
                    btn.removeAttribute('aria-haspopup');
                    btn.setAttribute('aria-expanded', 'false');
                }
            });
            if (!wide.matches) closeTreatment();
        };
        setButtons();
        wide.addEventListener('change', setButtons);

        // Escape sluit met dezelfde beweging
        treatment.addEventListener('cancel', function(e) {
            e.preventDefault();
            closeTreatment();
        });
    }

    // ==========================================================================
    // Taalkeuze onthouden (1 jaar) zodat kinesistmerksem.com/ meteen de juiste taal opent
    // ==========================================================================
    document.querySelectorAll('.lang-btn, .lang-banner-btn').forEach(function(link) {
        link.addEventListener('click', function() {
            const taal = (link.getAttribute('href') || '').indexOf('/pl/') === 0 ? 'pl' : 'nl';
            document.cookie = 'mp_lang=' + taal + '; path=/; max-age=31536000; SameSite=Lax';
        });
    });

})();
