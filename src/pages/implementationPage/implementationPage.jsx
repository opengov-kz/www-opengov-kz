import { useTranslation } from "react-i18next";
import Link from "../../ui/link";
import Header from "../../header/header";
import Footer from "../../footer/footer";
import Illustration from "../../ui/illustration";
import ExternalLink from "../../ui/externalLink";
import usePageMeta from "../../usePageMeta";
import s from "../../ui/page.module.css";
import p from "./implementationPage.module.css";

// /implementation «In Kazakhstan» (#54, replaces the /tools catalog): RU master text, KK and EN and the layout of the
// Notion page «В Казахстане — мастер-текст RU, KK, EN и компоновка» (edition 01.12.2026). Sections in order: intro,
// laws, portals and services, obstacles, invitation to the community, then the shared footer. The legal block has no
// link to a list of legal acts in #54 (a separate task). Five cards link straight to the government resources.
// First block (#60, PO 03.12.2026): modelled on the first block of /community, so it has its own markup instead of the
// shared Hero (which keeps text left, image right for the other routes). Wide screens: the whole hero-tools illustration
// left, H1 and description right in their own column, left-aligned; phone: H1, description, then the illustration (the
// DOM order, so reading order never depends on the visual swap). Height follows the content.
const PORTALS = [
    "https://data.egov.kz/",
    "https://budget.egov.kz/",
    "https://legalacts.egov.kz/",
    "https://eotinish.kz/",
    "https://epetition.kz/",
];

function ImplementationPage() {
    const { t } = useTranslation("implementationPage");
    usePageMeta(t("seoTitle"), t("seoDescription"));
    const list = (key) => t(key, { returnObjects: true });

    return (
        <>
            <Header />
            <main className={s.page}>
                <div className={p.hero}>
                    <div className={`${s.wrap} ${p.hero_grid}`}>
                        <div className={p.hero_text}>
                            <h1>{t("hero.title")}</h1>
                            <p className={s.lead}>{t("hero.intro")}</p>
                        </div>
                        <Illustration name="hero-tools" priority />
                    </div>
                </div>

                <section>
                    <div className={s.wrap}>
                        <h2>{t("laws.title")}</h2>
                        <div className={p.laws}>
                            {list("laws.items").map((law) => (
                                <p key={law.name}><strong>{law.name}</strong> {law.text}</p>
                            ))}
                        </div>
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t("portals.title")}</h2>
                        <ul className={`${s.grid} ${p.cards}`} role="list">
                            {list("portals.items").map((item, i) => (
                                <li key={PORTALS[i]} className={`${s.card} ${p.card}`}>
                                    <h3>{item.title}</h3>
                                    <p>{item.text}</p>
                                    <ExternalLink className={`${s.btn} ${s.secondary} ${p.card_link}`} href={PORTALS[i]}>
                                        {item.link}
                                    </ExternalLink>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section>
                    <div className={s.wrap}>
                        <h2>{t("obstacles.title")}</h2>
                        <div className={s.readable_p}>
                            <p>{t("obstacles.p1")}</p>
                            <p>{t("obstacles.p2")}</p>
                        </div>
                    </div>
                </section>

                <section>
                    <div className={`${s.wrap} ${s.split}`}>
                        <div>
                            <h2>{t("join.title")}</h2>
                            <p>{t("join.text")}</p>
                            <Link className={`${s.btn} ${s.section_cta}`} to="/community">{t("join.cta")}</Link>
                        </div>
                        <Illustration name="join" />
                    </div>
                </section>
            </main>
            <Footer />
        </>
    );
}

export default ImplementationPage;
