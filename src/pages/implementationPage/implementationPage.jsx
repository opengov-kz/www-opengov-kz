import { useLayoutEffect, useRef } from "react";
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
// First block (#62, Start Gate PO 03.12.2026): a full-screen Hero like the first block of /community (#58), with its own
// markup instead of the shared Hero. Header + Hero fill the first screen; the Hero grows with low windows or long text.
// Background: the two approved frames of the hero-tools story (wide 1774 × 887, free wall on the left; portrait
// 941 × 1672, free wall at the top), chosen by <picture> with the same media query as the wide layout in the CSS
// (WIDE and TABLET below). The existing H1 and description stay HTML text on a translucent white panel — left on wide
// screens, at the top on tablets and phones; faces and the laptop screen stay visible. The background is decorative (alt=""), loaded eagerly.
// The header height depends on width and language (menu wrapping): the CSS holds per-breakpoint fallbacks for the
// prerendered HTML and useHeaderHeight sets the measured value and follows it with a ResizeObserver.
const HERO = "/illustrations/implementation-hero";
// Keep in sync with the wide and tablet media queries in implementationPage.module.css. <picture> takes the first
// matching source, so TABLET applies only where WIDE does not: landscape, square and portrait screens down to 3:4
// (tablets, low laptop windows) show the wide frame under the panel, narrower portrait screens the portrait frame.
const WIDE = "(min-width: 1200px) and (min-aspect-ratio: 8/5)";
const TABLET = "(min-aspect-ratio: 3/4)";
const PORTALS = [
    "https://data.egov.kz/",
    "https://budget.egov.kz/",
    "https://legalacts.egov.kz/",
    "https://eotinish.kz/",
    "https://epetition.kz/",
];

function useHeaderHeight(ref) {
    useLayoutEffect(() => {
        const hero = ref.current;
        const header = document.querySelector("header");
        if (!hero || !header) return undefined;
        const apply = () => hero.style.setProperty("--header-h", `${header.getBoundingClientRect().height}px`);
        apply();
        if (typeof ResizeObserver === "undefined") return undefined;
        const observer = new ResizeObserver(apply);
        observer.observe(header);
        return () => observer.disconnect();
    }, [ref]);
}

function ImplementationPage() {
    const { t } = useTranslation("implementationPage");
    usePageMeta(t("seoTitle"), t("seoDescription"));
    const heroRef = useRef(null);
    useHeaderHeight(heroRef);
    const list = (key) => t(key, { returnObjects: true });

    return (
        <>
            <Header />
            <main className={s.page}>
                <div className={p.hero} ref={heroRef}>
                    <picture>
                        <source
                            media={WIDE}
                            srcSet={`${HERO}-desktop-1200w.webp 1200w, ${HERO}-desktop.webp 1774w`}
                            sizes="100vw"
                            width={1774}
                            height={887}
                        />
                        <source
                            media={TABLET}
                            srcSet={`${HERO}-desktop-1200w.webp 1200w, ${HERO}-desktop.webp 1774w`}
                            sizes="150vw"
                            width={1774}
                            height={887}
                        />
                        <img
                            className={p.hero_bg}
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
                    <div className={`${s.wrap} ${p.hero_wrap}`}>
                        <div className={p.hero_panel}>
                            <h1>{t("hero.title")}</h1>
                            <p className={s.lead}>{t("hero.intro")}</p>
                        </div>
                    </div>
                    <div className={p.hero_scene} aria-hidden="true" />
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
