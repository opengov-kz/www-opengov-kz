import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Link from '../../ui/link';
import Header from '../../header/header';
import Footer from '../../footer/footer';
import useHeaderHeight from '../../useHeaderHeight';
import usePageMeta from '../../usePageMeta';
import s from '../../ui/page.module.css';
import m from './mainPage.module.css';

// Home (#88, specs/ISSUE-88-home-hero): header, one full-screen Hero and footer. H1, paragraph and three CTA approved
// 22.12.2026 (Notion «Главная / — RU Master»), illustrations HOME-01 (panorama 1672 × 941, free sky on the left) and
// HOME-02 (portrait 941 × 1672, free sky on top). <picture> gives phones the portrait frame and every wider screen the
// panorama; the three layouts live in mainPage.module.css.
// The frame follows the text in DOM order (HC-IMP-04); it is decorative (alt="") and loaded eagerly.
const DIR = '/illustrations/home-hero';
// Keep in sync with mainPage.module.css: below 600 px the portrait frame.
const PANORAMA = '(min-width: 600px)';

// Sets --hero-h to the rendered height of the block: the frame fades in at its top edge only when the block is taller
// than the frame (otherwise the cut leaves of the panorama would end on a visible line).
function useBlockHeight(ref) {
    useLayoutEffect(() => {
        const block = ref.current;
        if (!block || typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(() => block.style.setProperty('--hero-h', `${block.offsetHeight}px`));
        observer.observe(block);
        return () => observer.disconnect();
    }, [ref]);
}

function MainPage() {
    const { t } = useTranslation('mainPage');
    usePageMeta(t('seoTitle'), t('seoDescription'));
    const heroRef = useRef(null);
    useHeaderHeight(heroRef);
    useBlockHeight(heroRef);

    return (
        <>
            <Header />
            <main className={s.page}>
                <div className={m.hero} ref={heroRef}>
                    <div className={m.text}>
                        <h1>{t('hero.title')}</h1>
                        <p>{t('hero.text')}</p>
                        <div className={m.actions}>
                            <Link className={`${s.btn} ${m.btn}`} to="/community">{t('hero.ctaJoin')}</Link>
                            <div className={m.info}>
                                <Link className={`${s.btn} ${s.secondary} ${m.btn}`} to="/open-government">{t('hero.ctaOpenGov')}</Link>
                                <Link className={`${s.btn} ${s.secondary} ${m.btn}`} to="/implementation">{t('hero.ctaImplementation')}</Link>
                            </div>
                        </div>
                    </div>
                    <picture>
                        <source
                            media={PANORAMA}
                            srcSet={`${DIR}-desktop-960w.webp 960w, ${DIR}-desktop-1280w.webp 1280w, ${DIR}-desktop-1672w.webp 1672w`}
                            sizes="100vw"
                            width={1672}
                            height={941}
                        />
                        <img
                            className={m.bg}
                            srcSet={`${DIR}-mobile-480w.webp 480w, ${DIR}-mobile-720w.webp 720w, ${DIR}-mobile-941w.webp 941w`}
                            src={`${DIR}-mobile-941w.webp`}
                            sizes="100vw"
                            width={941}
                            height={1672}
                            alt=""
                            fetchPriority="high"
                            decoding="async"
                        />
                    </picture>
                    <div className={m.scene} aria-hidden="true" />
                </div>
            </main>
            <Footer />
        </>
    );
}

export default MainPage;
