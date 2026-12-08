import Image from "next/image";
import Link from "next/link";
import { brand, experiences, teacherVerified } from "@/lib/content";
import { publicContent } from "@/lib/platform/public";
import { safeUrl } from "@/lib/platform/format";

export function Photo({ src, alt, className = "", sizes = "(max-width: 720px) 100vw, 50vw", priority = false }: { src: string; alt: string; className?: string; sizes?: string; priority?: boolean }) {
  return <div className={`photo ${className}`}><Image src={src} alt={alt} fill sizes={sizes} preload={priority} /></div>;
}

export function Intro({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return <section className="page-intro wrap"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{children && <div className="intro-text">{children}</div>}</section>;
}

export async function TeacherIntro({ standalone = false }: { standalone?: boolean }) {
  const [teacher] = await publicContent("teacher","teacher");
  const portrait = safeUrl(teacher?.photo_url);
  const video = safeUrl(teacher?.video_url);
  const social = safeUrl(teacher?.social_url);
  const name = teacher?.title || (teacherVerified ? brand : "");
  return <section className="section wrap split">
    <figure>{portrait ? <div className="photo portrait"><img src={portrait} alt={name} width={900} height={760} loading="lazy"/></div> :
      <><Photo src="/media/studio.webp" alt="A quiet practice room with floor cushions" className="portrait"/><figcaption>Editorial practice image · Teacher portrait pending</figcaption></>}</figure>
    <div className="split-copy">
      <p className="eyebrow">Meet your guide</p>
      {standalone ? <h1>{name ? `Meet ${name}` : "The teacher behind Avtar Wellness"}</h1> : <h2>{name ? `I’m ${name}.` : "A personal space for practice."}</h2>}
      {teacher?.body ? <p className="whitespace-pre-wrap">{standalone ? teacher.body : teacher.body.split(/\r?\n\r?\n/)[0].slice(0,420)}</p> :
        <p>I share practices that bring attention back to the body, the breath and the sounds around us. My offerings bring together singing bowl meditation, Kundalini-inspired practice and one-to-one guidance.</p>}
      {!teacher && <p className="content-note">Teacher biography and portrait are awaiting approved material.</p>}
      {standalone && (video || social) && <div className="actions">{video && <a className="text-link" href={video}>Watch the teacher introduction</a>}
        {social && <a className="text-link" href={social}>Teacher social profile</a>}</div>}
      <Link className="text-link" href={standalone ? "/experiences" : "/about"}>{standalone ? "Explore the practices" : "More about my approach"}</Link>
    </div>
  </section>;
}

export function ExperienceGrid() {
  return <div className="experience-grid">{experiences.map(({ slug, title, alt, image, line }) =>
    <article className="experience" key={slug}><Link href={`/experiences/${slug}`} className="image-link" aria-label={`Explore ${title}`}><Photo src={image} alt={alt} sizes="(max-width: 720px) 100vw, 33vw"/></Link><h3>{title}</h3><p>{line}</p><Link className="text-link" href={`/experiences/${slug}`}>Explore {title.toLowerCase()}</Link></article>
  )}</div>;
}

export function Invitation() {
  return <section className="invitation"><div className="wrap center"><p className="eyebrow">Begin where you are</p><h2>Let’s find a practice for you.</h2><p>Tell me what you’re drawn to and we can work out the next step together.</p><Link className="button button-light" href="/contact?interest=Private%20session">Enquire about a session</Link></div></section>;
}

