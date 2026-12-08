import { publicContent } from "@/lib/platform/public";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Intro, Photo } from "@/components/sections";
import { experiences, scheduler } from "@/lib/content";
import { pageMeta } from "@/lib/metadata";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const dynamic = "force-dynamic";
export function generateStaticParams() { return experiences.map(({ slug }) => ({ slug })); }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const experience = experiences.find(item => item.slug === slug);
  if (!experience) notFound();
  return pageMeta(experience.title, experience.line, `/experiences/${slug}`, experience.image);
}

export default async function Experience({ params }: Props) {
  const { slug } = await params;
  const experience = experiences.find(item => item.slug === slug);
  if (!experience) notFound();
  const [custom] = await publicContent("page",slug);
  const topic = { "sound-healing": "Sound healing", kundalini: "Kundalini", "private-sessions": "Private session" }[experience.slug];
  return <>
    <Intro eyebrow="Experiences" title={custom?.title || experience.title}><p className="whitespace-pre-wrap">{custom?.body || experience.intro}</p></Intro>
    <section className="wrap split pb-24"><Photo src={experience.image} alt={experience.alt} priority/><div className="prose"><h2>What to expect</h2><ul>{experience.details.map(detail => <li key={detail}>{detail}</li>)}</ul><h3>Preparing for the practice</h3><p>Wear something comfortable and let the teacher know about access needs, sensitivities or preferences. Beginners can ask about suitable options before booking.</p><h3>Safety and expectations</h3><p>Let the teacher know if sound, movement or changes in breathing are uncomfortable. You can adapt or pause a practice. Experiences vary and there is no promised outcome.</p><div className="actions"><Link className="button" href={`/contact?interest=${encodeURIComponent(topic)}`}>Enquire about this practice</Link>{slug === "private-sessions" && <Link className="text-link self-center" href="/classes?type=private">Browse private availability</Link>}{slug === "private-sessions" && scheduler && <a className="text-link self-center" href={scheduler}>View scheduling options</a>}</div></div></section>
  </>;
}

