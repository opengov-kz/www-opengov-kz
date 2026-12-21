import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Link from '../../ui/link';
import Header from '../../header/header';
import Footer from '../../footer/footer';
import useHeaderHeight from '../../useHeaderHeight';
import usePageMeta from '../../usePageMeta';
import s from '../../ui/page.module.css';
import a from './aboutProjectPage.module.css';

// /about (#86, specs/ISSUE-86-about-redesign): nine blocks, texts, SEO and 12 illustrations approved 21.12.2026. The
// block numbers of the Notion page are internal and never shown; the only numbers on the page are the six stages.
const DIR = '/illustrations/about';
// Keep in sync with the wide-layout media query of the first block in aboutProjectPage.module.css.
const WIDE = '(min-width: 1000px) and (min-aspect-ratio: 6/5)';

// Illustrations in the order of the items of the locale files (data-model.md): AB-03…AB-05 and AB-06…AB-11.
const GOALS = ['transparency', 'accountability', 'participation'];
const AREAS = ['research', 'legislation', 'open-data', 'expert-community', 'education', 'institutional'];

const HALF = '(max-width: 560px) calc(100vw - 32px), (max-width: 800px) calc(100vw - 48px), (max-width: 1160px) 50vw, 546px';
const THIRD = '(max-width: 560px) calc(100vw - 32px), (max-width: 800px) calc(100vw - 48px), (max-width: 1160px) 33vw, 352px';

// Decorative 3:2 picture: the text next to it carries the whole meaning.
function Picture({ name, widths, sizes, className }) {
    return (
        <img
            className={className}
            srcSet={widths.map((w) => `${DIR}-${name}-${w}w.webp ${w}w`).join(', ')}
            src={`${DIR}-${name}-1120w.webp`}
            sizes={sizes}
            width={1536}
            height={1024}
            alt=""
            loading="lazy"
            decoding="async"
        />
    );
}

function AboutProjectPage() {
    const { t } = useTranslation('aboutProjectPage');
    usePageMeta(t('seoTitle'), t('seoDescription'));
    const heroRef = useRef(null);
    useHeaderHeight(heroRef);
    const list = (key) => t(key, { returnObjects: true });

    return (
        <>
            <Header />
            <main className={s.page}>
                <div className={a.hero} ref={heroRef}>
                    <picture>
                        <source
                            media={WIDE}
                            srcSet={`${DIR}-hero-desktop-1200w.webp 1200w, ${DIR}-hero-desktop-1774w.webp 1774w`}
                            sizes="min(94vw, 200vh - 158px)"
                            width={1774}
                            height={887}
                        />
                        <img
                            className={a.hero_bg}
                            srcSet={`${DIR}-hero-mobile-640w.webp 640w, ${DIR}-hero-mobile-962w.webp 962w`}
                            src={`${DIR}-hero-mobile-962w.webp`}
                            sizes="100vw"
                            width={962}
                            height={1634}
                            alt=""
                            fetchPriority="high"
                            decoding="async"
                        />
                    </picture>
                    <div className={a.hero_text}>
                        <h1>{t('hero.title')}</h1>
                        {list('hero.paragraphs').map((text) => <p key={text}>{text}</p>)}
                    </div>
                    <div className={a.hero_scene} aria-hidden="true" />
                </div>

                <section>
                    <div className={`${s.wrap} ${a.why}`}>
                        <div>
                            <h2>{t('why.title')}</h2>
                            {list('why.paragraphs').map((text) => <p key={text}>{text}</p>)}
                        </div>
                        <Picture name="why" widths={[640, 1120, 1536]} sizes={HALF} className={a.img} />
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('mission.title')}</h2>
                        <div className={a.mission}>
                            {list('mission.items').map(({ title, text }) => (
                                <div key={title}>
                                    <h3>{title}</h3>
                                    <p>{text}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('goals.title')}</h2>
                        <div className={a.goals}>
                            {list('goals.items').map(({ title, text }, i) => (
                                <div key={title} className={a.goal}>
                                    <Picture name={GOALS[i]} widths={[480, 768, 1120]} sizes={THIRD} className={a.img} />
                                    <h3>{title}</h3>
                                    <p>{text}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('areas.title')}</h2>
                        <div className={a.areas}>
                            {list('areas.items').map(({ title, paragraphs }, i) => (
                                <article key={title} className={a.area}>
                                    <Picture name={AREAS[i]} widths={[640, 1120]} sizes={HALF} className={a.area_img} />
                                    <div className={a.area_text}>
                                        <h3>{title}</h3>
                                        {paragraphs.map((text) => <p key={text}>{text}</p>)}
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('process.title')}</h2>
                        <p className={a.section_lead}>{t('process.lead')}</p>
                        {/* role="list" keeps list semantics in WebKit, where list-style: none drops them. */}
                        <ol className={a.steps} role="list">
                            {list('process.items').map(({ title, text }, i) => (
                                <li key={title} className={a.step}>
                                    <span className={a.num}>{i + 1}</span>
                                    <h3>{title}</h3>
                                    <p>{text}</p>
                                </li>
                            ))}
                        </ol>
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('principles.title')}</h2>
                        <div className={a.principles}>
                            {list('principles.items').map(({ title, text }) => (
                                <div key={title}>
                                    <h3>{title}</h3>
                                    <p>{text}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t('growth.title')}</h2>
                        <p className={a.section_lead}>{t('growth.lead')}</p>
                        <ul className={a.growth} role="list">
                            {list('growth.items').map(({ title, text }) => (
                                <li key={title} className={a.direction}>
                                    <h3>{title}</h3>
                                    <p>{text}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section className={a.join}>
                    <div className={s.wrap}>
                        <h2>{t('join.title')}</h2>
                        <p>{t('join.text')}</p>
                        <Link className={s.btn} to="/community">{t('join.cta')}</Link>
                    </div>
                </section>
            </main>
            <Footer />
        </>
    );
}

export default AboutProjectPage;
