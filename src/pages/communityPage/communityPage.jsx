import { useTranslation } from 'react-i18next';
import Header from '../../header/header';
import Footer from '../../footer/footer';
import usePageMeta from '../../usePageMeta';
import s from '../../ui/page.module.css';
import c from './communityPage.module.css';

// /community (#56): master text RU/KK/EN and layout approved 01.12.2026. #58: the four illustrations are the Human
// Civic versions approved 03.12.2026, same file names (WebP 1536 × 1024, 3:2, from the PNG originals, no upscale). First screen in one column without CTA: the form,
// its submission and the button leading to it belong to a later stage. SEO texts stay as before (#56 Start Gate).
const IMG = { width: 1536, height: 1024 };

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

function CommunityPage() {
    const { t } = useTranslation('communityPage');
    usePageMeta(t('seoTitle'), t('seoDescription'));

    return (
        <>
            <Header />
            <main className={s.page}>
                <div className={s.hero}>
                    <div className={s.wrap}>
                        <h1>{t('hero.title')}</h1>
                        <p className={s.lead}>{t('hero.p1')}</p>
                        <p className={s.lead}>{t('hero.p2')}</p>
                    </div>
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
