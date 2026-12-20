import { useLayoutEffect, useRef } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import Link from '../../ui/link';
import Header from '../../header/header';
import Footer from '../../footer/footer';
import ExternalLink from '../../ui/externalLink';
import usePageMeta from '../../usePageMeta';
import s from '../../ui/page.module.css';
import o from './openGovernmentPage.module.css';

// /open-government (#52): RU master text, KK and EN Approved 30.11.2026, layout Approved 30.11.2026 (eight sections);
// PO clarification 30.11.2026: no breadcrumbs in the first screen. Section 4 is replaced by the illustrated square
// example of #66 (below).
// The page-specific layout lives in openGovernmentPage.module.css; the shared Hero and page styles are unchanged.
// First block (#64, Fast Track Start Gate 03.12.2026, first screen Approved 03.12.2026): a full-screen Hero with its own
// markup, modelled on /implementation (#62). Three approved frames of the same Human Civic scene — desktop 1774 × 887
// (scene left, free wall right), tablet 1536 × 1024 and mobile 1024 × 1536 (sky on top) — chosen by <picture> with the
// same media queries as the layouts in the CSS (DESKTOP and TABLET below). The existing H1 and both paragraphs stay HTML
// text: right of the scene on wide screens, on a translucent white panel above the scene on tablets and phones. The
// background is decorative (alt=""), loaded eagerly. Header + Hero fill the first screen; the Hero grows when needed.
const HERO = '/illustrations/open-government-hero';
// Keep in sync with openGovernmentPage.module.css. <picture> takes the first matching source, so TABLET applies only
// where DESKTOP does not; phones narrower than 600 px get the portrait frame.
const DESKTOP = '(min-width: 1024px) and (min-aspect-ratio: 3/2)';
const TABLET = '(min-width: 600px)';

// The header height depends on width and language (menu wrapping): the CSS holds per-breakpoint fallbacks for the
// prerendered HTML, this sets the measured value and follows it (same approach as /implementation, #62).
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
// Section 4 «How it works in practice» (#66, Fast Track Start Gate 03.12.2026, example Approved 03.12.2026): the urban
// square example on three approved Human Civic frames — desktop 1765 × 891, tablet 1448 × 1086, mobile 941 × 1672 —
// as a full-width background; the H2 and both paragraphs stay HTML text on a translucent white CSS panel. The frame is
// chosen by <picture> with the same media queries as the layouts in openGovernmentPage.module.css. Below the first
// screen, so the background is lazy-loaded and decorative (alt="").
const PRACTICE = '/illustrations/open-government-practice';
// Keep in sync with openGovernmentPage.module.css (section 4). TABLET applies only where DESKTOP does not.
const PRACTICE_DESKTOP = '(min-width: 1600px)';
const PRACTICE_TABLET = '(min-width: 600px)';

const SOURCES = [
    'https://legalinstruments.oecd.org/en/instruments/OECD-LEGAL-0438',
    'https://www.opengovpartnership.org/',
    'https://sdgs.un.org/goals/goal16',
];

// One scenario: numbered circle left, full text right; a line joins the circles from the first to the last step.
// role="list" keeps list semantics in WebKit, where list-style: none drops them; the number stays readable text.
function Steps({ steps }) {
    return (
        <ol className={o.steps} role="list">
            {steps.map((text, i) => (
                <li key={i} className={o.step}>
                    <span className={o.num}>{i + 1}</span>
                    <span className={o.step_text}>{text}</span>
                    {i < steps.length - 1 && <span className={o.line} aria-hidden="true" />}
                </li>
            ))}
        </ol>
    );
}

function OpenGovernmentPage() {
    const { t } = useTranslation('openGovernmentPage');
    usePageMeta(t('seoTitle'), t('seoDescription'));
    const heroRef = useRef(null);
    useHeaderHeight(heroRef);
    const list = (key) => t(key, { returnObjects: true });
    const rich = (key) => <Trans t={t} i18nKey={key} components={{ strong: <strong /> }} />;

    return (
        <>
            <Header />
            <main className={s.page}>
                <div className={o.hero} ref={heroRef}>
                    <picture>
                        <source
                            media={DESKTOP}
                            srcSet={`${HERO}-desktop-1200w.webp 1200w, ${HERO}-desktop.webp 1774w`}
                            sizes="100vw"
                            width={1774}
                            height={887}
                        />
                        <source
                            media={TABLET}
                            srcSet={`${HERO}-tablet-1024w.webp 1024w, ${HERO}-tablet.webp 1536w`}
                            sizes="100vw"
                            width={1536}
                            height={1024}
                        />
                        <img
                            className={o.hero_bg}
                            src={`${HERO}-mobile.webp`}
                            srcSet={`${HERO}-mobile-640w.webp 640w, ${HERO}-mobile.webp 1024w`}
                            sizes="100vw"
                            width={1024}
                            height={1536}
                            alt=""
                            fetchPriority="high"
                            decoding="async"
                        />
                    </picture>
                    <div className={`${s.wrap} ${o.hero_wrap}`}>
                        <div className={o.hero_panel}>
                            <h1>{t('hero.title')}</h1>
                            <p className={s.lead}>{rich('hero.p1')}</p>
                            <p className={s.lead}>{rich('hero.p2')}</p>
                        </div>
                    </div>
                    <div className={o.hero_scene} aria-hidden="true" />
                </div>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('comparison.title')}</h2>
                        <div className={o.scenarios}>
                            {['before', 'after'].map((key) => (
                                <div key={key} className={`${o.scenario}${key === 'after' ? ` ${o.soft}` : ''}`} data-scenario={key}>
                                    <h3>{t(`comparison.${key}.title`)}</h3>
                                    <Steps steps={list(`comparison.${key}.steps`)} />
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('principles.title')}</h2>
                        <div className={o.cols3}>
                            {list('principles.items').map((item) => (
                                <article key={item.title} className={s.card}>
                                    <h3>{item.title}</h3>
                                    <p>{item.text}</p>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                <section className={o.practice}>
                    <picture>
                        <source
                            media={PRACTICE_DESKTOP}
                            srcSet={`${PRACTICE}-desktop.webp 1765w`}
                            sizes="100vw"
                            width={1765}
                            height={891}
                        />
                        <source
                            media={PRACTICE_TABLET}
                            srcSet={`${PRACTICE}-tablet-1024w.webp 1024w, ${PRACTICE}-tablet.webp 1448w`}
                            sizes="100vw"
                            width={1448}
                            height={1086}
                        />
                        <img
                            className={o.practice_bg}
                            src={`${PRACTICE}-mobile.webp`}
                            srcSet={`${PRACTICE}-mobile-640w.webp 640w, ${PRACTICE}-mobile.webp 941w`}
                            sizes="100vw"
                            width={941}
                            height={1672}
                            alt=""
                            loading="lazy"
                            decoding="async"
                        />
                    </picture>
                    <div className={o.practice_frame} aria-hidden="true" />
                    <div className={o.practice_column}>
                        <div className={o.practice_panel}>
                            <h2>{t('practice.title')}</h2>
                            <p>{t('practice.p1')}</p>
                            <p>{t('practice.p2')}</p>
                        </div>
                        <div className={o.practice_scene} aria-hidden="true" />
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('elements.title')}</h2>
                        <ul className={o.rows} role="list">
                            {list('elements.items').map((item) => (
                                <li key={item.title} className={o.row}>
                                    <h3>{item.title}</h3>
                                    <p>{item.text}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('audiences.title')}</h2>
                        <div className={o.cols3}>
                            {list('audiences.items').map((group) => (
                                <div key={group.title} className={o.group}>
                                    <h3>{group.title}</h3>
                                    <ul className={o.points}>
                                        {group.points.map((point) => (
                                            <li key={point.title}><strong>{point.title}</strong> {point.text}</li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('international.title')}</h2>
                        <p className={s.readable_p}>{t('international.text')}</p>
                        <ul className={o.sources} role="list">
                            {list('international.sources').map((label, i) => (
                                <li key={SOURCES[i]}>
                                    <ExternalLink className={s.inline_link} href={SOURCES[i]}>{label}</ExternalLink>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('kazakhstan.title')}</h2>
                        <Link className={`${s.btn} ${s.section_cta}`} to="/implementation">{t('kazakhstan.cta')}</Link>
                    </div>
                </section>
            </main>
            <Footer />
        </>
    );
}

export default OpenGovernmentPage;
