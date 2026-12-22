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
                
                // "Maak een afspraak" vult op pc het hele scherm; de ruimte voor het menu zit daar al in
                const vol = target.id === 'contact';
                const headerHeight = header && !vol ? header.offsetHeight + 20 : 0;
                const targetPosition = target.getBoundingClientRect().top + window.pageYOffset - headerHeight;
                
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
                    contactForm.reset();
                    if (tsField) tsField.value = Date.now();
                    showSent(data.message || formText.success, address);
                    document.dispatchEvent(new Event('aanvraag-verstuurd'));   // het skelet zwaait (js/skelet.js)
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
            document.dispatchEvent(new Event('aanvraag-opnieuw'));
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
        const criticalImages = document.querySelectorAll('.hero-image');
        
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

        const frame = part('.treatment-frame');
        const body = part('.treatment-body');

        // Beginstand: de foto van het venster ligt precies op de foto van de kaart, de tekst zit er nog achter
        const cardFrame = function(card) {
            const image = card.querySelector('.service-image').getBoundingClientRect();
            if (image.bottom < 0 || image.top > window.innerHeight) return null;
            const box = treatment.getBoundingClientRect();
            return 'translate(' + (image.left - box.left) + 'px, ' + (image.top - box.top) + 'px) scale(' + image.width / photo.offsetWidth + ')';
        };
        const HIDDEN_BODY = 'translateX(-101%)';

        // Titel, tekst, knoppen en lijst komen na elkaar zacht binnen
        const revealContent = function(from, wait) {
            const moves = [];
            if (calm.matches) return moves;
            const move = function(row, order) {
                moves.push(row.animate([
                    { opacity: 0.01, transform: 'translateX(' + from + 'px)' },
                    { opacity: 1, transform: 'none' }
                ], { duration: 520, delay: wait + order * 55, easing: EASE, fill: 'backwards' }));
            };
            treatment.querySelectorAll('.treatment-body > *').forEach(move);
            treatment.querySelectorAll('.treatment-for h3, .treatment-for li').forEach(function(row, i) { move(row, i + 1.5); });
            return moves;
        };

        const stopAnimations = function() {
            treatment.getAnimations({ subtree: true }).forEach(function(a) { a.cancel(); });
        };

        const openTreatment = function(index) {
            if (treatment.open) return;
            fillTreatment(index);
            treatment.classList.remove('is-closing');
            treatment.classList.toggle('is-waiting', !calm.matches);
            treatment.showModal();
            body.scrollTop = 0;
            if (calm.matches) return;
            const start = cardFrame(treatmentCards[index]);
            const timing = { duration: 620, easing: EASE, fill: 'backwards' };
            const moves = [
                treatment.animate([{ opacity: 0.01 }, { opacity: 1 }], { duration: 420, delay: start ? 200 : 0, fill: 'backwards', pseudoElement: '::before' }),
                part('[data-close]').animate([{ opacity: 0.01 }, { opacity: 1 }], { duration: 260, delay: 360, fill: 'backwards' })
            ].concat(revealContent(36, 170));
            if (start) moves.push(
                frame.animate([{ transform: start }, { transform: 'none' }], timing),
                body.animate([{ transform: HIDDEN_BODY }, { transform: 'none' }], timing)
            );
            // Alles staat even stil in de beginstand, precies op de kaart. Zo pakt de browser de foto uit en tekent hij elke
            // laag alvast één keer (daarom 0.01 en geen 0: onzichtbare lagen slaat hij over). Anders hapert het begin.
            moves.forEach(function(move) { move.pause(); });
            const ready = part('.treatment-photo img').decode().catch(function() {});
            const limit = new Promise(function(resolve) { setTimeout(resolve, 150); });
            Promise.race([ready, limit]).then(function() {
                let frames = 2;
                requestAnimationFrame(function wait() {
                    if (frames--) { requestAnimationFrame(wait); return; }
                    treatment.classList.remove('is-waiting');
                    if (!treatment.open || closing) return;
                    moves.forEach(function(move) { move.play(); });
                });
            });
        };

        const closeTreatment = function(done) {
            if (!treatment.open || closing) return;
            closing = true;
            const card = treatmentCards[current];
            const finish = function() {
                treatment.close();
                treatment.classList.remove('is-closing', 'is-waiting');
                stopAnimations();
                closing = false;
                if (done) done();
                else card.querySelector('.service-flip-btn').focus({ preventScroll: true });
            };
            if (calm.matches) { finish(); return; }
            treatment.classList.add('is-closing');
            const end = done ? null : cardFrame(card);
            const options = { duration: end ? 360 : 240, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' };
            treatment.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards', pseudoElement: '::before' });
            if (end) {
                part('[data-close]').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, fill: 'forwards' });
                body.animate([{ transform: 'none' }, { transform: HIDDEN_BODY }], options);
                frame.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, offset: 0.7 }, { opacity: 0, transform: end }], options);
            } else {
                frame.animate([{ opacity: 1 }, { opacity: 0 }], options);
            }
            setTimeout(finish, options.duration);
        };

        // De pagina erachter blijft staan, zonder de scrollbalk weg te halen (dan zou alles verspringen)
        const bodyScrolls = function() { return body.scrollHeight > body.clientHeight; };
        ['wheel', 'touchmove'].forEach(function(type) {
            treatment.addEventListener(type, function(e) {
                if (!(bodyScrolls() && body.contains(e.target))) e.preventDefault();
            }, { passive: false });
        });
        treatment.addEventListener('keydown', function(e) {
            const scrollKey = ['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown'].indexOf(e.key) !== -1;
            if ((scrollKey && !bodyScrolls()) || (e.key === ' ' && !e.target.closest('button'))) e.preventDefault();
        });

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
