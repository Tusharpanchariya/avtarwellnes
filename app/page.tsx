import { publicContent, publicEvents, publicTestimonials } from "@/lib/platform/public";
import { dateLabel } from "@/lib/platform/format";
import Link from "next/link";
import { HeroCopy } from "@/components/hero-copy";
import { ExperienceGrid, Invitation, Photo, TeacherIntro } from "@/components/sections";
import { brand, instagram } from "@/lib/content";
import { pageMeta } from "@/lib/metadata";

export const metadata = { ...pageMeta(brand, "Explore sound healing, singing bowl meditation, Kundalini practices, private sessions and wellness retreats.", "/"), title: { absolute: `${brand} | Sound, Breath & Meditation` } };

export const dynamic = "force-dynamic";
export default async function Home() {
  const [retreats,reviews,[home]] = await Promise.all([publicEvents("retreat"),publicTestimonials(),publicContent("page","home")]);
  return <>
    <section className="hero">
      <Photo src="/media/hero.webp" alt="" className="hero-image" sizes="100vw" priority />
      <div className="hero-shade"/>
      <div className="wrap hero-inner"><HeroCopy>
        <p className="eyebrow">Sound · Breath · Stillness</p>
        <h1>{home?.title || <>Reconnect With The<br className="desktop-break"/> <em>Wisdom Within.</em></>}</h1>
        <p>{home?.body || "Sound healing, Kundalini practices and guided meditation. A space to slow down, listen and return to yourself."}</p>
        <div className="actions"><Link className="button button-light" href="/experiences">Explore experiences</Link><Link className="button button-ghost" href="/contact?interest=Private%20session">Book a private session</Link></div>
      </HeroCopy></div>
    </section>
    <TeacherIntro />
    <section className="section sand" id="experiences"><div className="wrap"><div className="section-head center"><p className="eyebrow">Practice with me</p><h2>Experiences</h2><p>Explore sound, breath and meditation at your own pace.</p></div><ExperienceGrid /></div></section>
    <section className="section philosophy"><div className="wrap split"><div><p className="eyebrow">My approach</p><h2>Listen first.<br/><em>Move at your own pace.</em></h2></div><div className="split-copy"><p>Practice begins with noticing what’s already here. I offer guidance and leave enough room for you to decide what feels useful on the day.</p><p>You can ask questions, adapt a practice or pause at any point. Some days, a few quiet minutes are enough.</p><Link className="text-link" href="/about">Read about my teaching</Link></div></div></section>
    <section className="section wrap split retreat-feature">
      <Photo src="/media/retreat.webp" alt="Illustrative landscape of mist over forested mountain ridges" className="landscape"/>
      <div className="split-copy"><p className="eyebrow">International retreats</p><h2>Time away to practice.</h2>
      {retreats.length ? retreats.slice(0, 2).map(retreat => <article key={retreat.slug}><h3>{retreat.title}</h3><p>{retreat.destination} · {dateLabel(retreat.starts_at,retreat.timezone)}</p><Link className="text-link" href={`/retreats/${retreat.slug}`}>Retreat details</Link></article>) : <><p>Spend time with sound, meditation and gentle movement in a retreat setting. Upcoming destinations and dates will appear here once confirmed.</p><Link className="text-link" href="/retreats">Explore retreats</Link></>}</div>
    </section>
    <section className="section sand"><div className="wrap center"><p className="eyebrow">Student reflections</p><h2>Words from practice</h2>{reviews.length ? <figure><blockquote>{reviews[0].body}</blockquote><figcaption>{reviews[0].attribution} · {reviews[0].event_title}</figcaption></figure> : <p>Student reflections will be shared here with permission.</p>}<Link className="text-link" href="/testimonials">Participant reflections</Link></div></section>
    <section className="section wrap"><div className="section-head center"><p className="eyebrow">The practice journal</p><h2>Scenes from stillness</h2>{instagram ? <a className="text-link" href={instagram}>Find me on Instagram</a> : <p>Editorial practice gallery · Social feed pending</p>}</div><div className="gallery">
      <Photo src="/media/bowls.webp" alt="Singing bowl and mallet on woven linen" sizes="33vw"/>
      <Photo src="/media/breath.webp" alt="Hands resting in a meditation pose" sizes="33vw"/>
      <Photo src="/media/retreat.webp" alt="Mist settling over a mountain landscape" sizes="33vw"/>
    </div></section>
    <Invitation />
  </>;
}


