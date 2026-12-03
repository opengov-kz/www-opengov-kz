import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Header from '../../header/header';
import Footer from '../../footer/footer';
import usePageMeta from '../../usePageMeta';
import s from '../../ui/page.module.css';
import c from './communityPage.module.css';

// /community (#56): master text RU/KK/EN and layout approved 01.12.2026; no CTA, the form and the button leading to
// it belong to a later stage; SEO texts unchanged. #58: the four illustrations are the Human Civic versions approved
// 03.12.2026, same file names (WebP 1536 × 1024, 3:2, from the PNG originals, no upscale). The first screen is at least
// one viewport high with the adaptive «Карта из нескольких городов» behind the text: the wide frame (1672 × 941, free
// left part) on wide landscape screens, the portrait frame (941 × 1672, free upper part) everywhere else. Loaded
// eagerly; the heading and both paragraphs stay HTML text on a translucent white panel.
// Height (PO 03.12.2026): one viewport minus the site header, so header + Hero fill exactly the first screen. The header
// height depends on width and language (menu wrapping), so the CSS holds per-breakpoint fallbacks for the prerendered
// HTML and useHeaderHeight sets the measured value on the Hero and follows it with a ResizeObserver.
const IMG = { width: 1536, height: 1024 };
const HERO = '/illustrations/community-hero';
// Keep in sync with the wide-layout media query in communityPage.module.css.
const WIDE = '(min-width: 1200px) and (min-aspect-ratio: 8/5)';

function Picture({ name, className }) {
    return (
        <img
            className={className}
            src={`/illustrations/community-${name}.webp`}
            width={IMG.width}
            height={IMG.height}
            alt=""
            loading="lazy"
            decoding="async"
        />
    );
}

function AudienceCard({ id, wide }) {
    const { t } = useTranslation('communityPage');
    return (
        <article className={`${s.card} ${c.audience}${wide ? ` ${c.wide}` : ''}`} data-card={id}>
            <div className={c.audience_text}>
                <h3>{t(`audiences.${id}.title`)}</h3>
                <p>{t(`audiences.${id}.text`)}</p>
            </div>
            <Picture name={id === 'associations' ? 'public-associations' : id} className={c.audience_img} />
        </article>
    );
}

function useHeaderHeight(ref) {
    useLayoutEffect(() => {
        const hero = ref.current;
        const header = document.querySelector('header');
        if (!hero || !header) return undefined;
        const apply = () => hero.style.setProperty('--header-h', `${header.getBoundingClientRect().height}px`);
        apply();
        if (typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(apply);
        observer.observe(header);
        return () => observer.disconnect();
    }, [ref]);
}

function CommunityPage() {
    const { t } = useTranslation('communityPage');
    usePageMeta(t('seoTitle'), t('seoDescription'));
    const heroRef = useRef(null);
    useHeaderHeight(heroRef);

    return (
        <>
            <Header />
            <main className={s.page}>
                <div className={c.hero} ref={heroRef}>
                    <picture>
                        <source
                            media={WIDE}
                            srcSet={`${HERO}-desktop-1200w.webp 1200w, ${HERO}-desktop.webp 1672w`}
                            sizes="100vw"
                            width={1672}
                            height={941}
                        />
                        <img
                            className={c.hero_bg}
                            src={`${HERO}-mobile.webp`}
                            srcSet={`${HERO}-mobile-640w.webp 640w, ${HERO}-mobile.webp 941w`}
                            sizes="100vw"
                            width={941}
                            height={1672}
                            alt=""
                            fetchPriority="high"
                            decoding="async"
                        />
                    </picture>
                    <div className={`${s.wrap} ${c.hero_wrap}`}>
                        <div className={c.hero_panel}>
                            <h1>{t('hero.title')}</h1>
                            <p className={s.lead}>{t('hero.p1')}</p>
                            <p className={s.lead}>{t('hero.p2')}</p>
                        </div>
                    </div>
                    <div className={c.hero_scene} aria-hidden="true" />
                </div>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('why.title')}</h2>
                        <div className={c.why}>
                            <div className={c.why_text}>
                                <p>{t('why.p1')}</p>
                                <p>{t('why.p2')}</p>
                            </div>
                            <div className={c.why_media}>
                                <Picture name="why-work-together" className={c.why_img} />
                            </div>
                        </div>
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('audiences.title')}</h2>
                        <div className={c.audiences}>
                            <AudienceCard id="experts" wide />
                            <AudienceCard id="citizens" />
                            <AudienceCard id="associations" />
                        </div>
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('areas.title')}</h2>
                        <div className={`${s.grid} ${s.two}`}>
                            {t('areas.items', { returnObjects: true }).map((item) => (
                                <article key={item.title} className={s.card}>
                                    <h3>{item.title}</h3>
                                    <p>{item.text}</p>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>
            </main>
            <Footer />
        </>
    );
}

export default CommunityPage;
