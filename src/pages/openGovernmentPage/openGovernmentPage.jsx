import { Trans, useTranslation } from 'react-i18next';
import Link from '../../ui/link';
import Header from '../../header/header';
import Footer from '../../footer/footer';
import Hero from '../../ui/hero';
import ExternalLink from '../../ui/externalLink';
import usePageMeta from '../../usePageMeta';
import s from '../../ui/page.module.css';
import o from './openGovernmentPage.module.css';

// /open-government (#52): RU master text, KK and EN Approved 30.11.2026, layout Approved 30.11.2026 (eight sections).
// The page-specific layout lives in openGovernmentPage.module.css; the shared Hero and page styles are unchanged.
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
    const { t: th } = useTranslation('header');
    usePageMeta(t('seoTitle'), t('seoDescription'));
    const list = (key) => t(key, { returnObjects: true });
    const rich = (key) => <Trans t={t} i18nKey={key} components={{ strong: <strong /> }} />;

    return (
        <>
            <Header />
            <main className={s.page}>
                <Hero
                    crumbs={[{ to: '/', label: th('home') }, { to: '/open-government', label: th('openGovernment') }]}
                    title={t('hero.title')}
                    image="hero-open-government"
                >
                    <p className={s.lead}>{rich('hero.p1')}</p>
                    <p className={s.lead}>{rich('hero.p2')}</p>
                </Hero>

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

                <section>
                    <div className={s.wrap}>
                        <h2>{t('practice.title')}</h2>
                        <div className={`${o.example} ${o.soft}`}>
                            <p>{rich('practice.p1')}</p>
                            <p>{rich('practice.p2')}</p>
                        </div>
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
                        <Link className={`${s.btn} ${s.section_cta}`} to="/tools">{t('kazakhstan.cta')}</Link>
                    </div>
                </section>
            </main>
            <Footer />
        </>
    );
}

export default OpenGovernmentPage;
