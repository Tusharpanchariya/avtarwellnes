import { publicContent } from "@/lib/platform/public";
import { ExperienceGrid, Intro, Invitation } from "@/components/sections";
import { pageMeta } from "@/lib/metadata";

export const metadata = pageMeta("Experiences", "Explore singing bowl meditation, Kundalini-inspired practice and private sessions.", "/experiences", "/media/bowls.webp");

export default async function Experiences() {
  const [copy] = await publicContent("page","experiences");
  return <><Intro eyebrow="Practice with me" title={copy?.title || "Experiences"}><p className="whitespace-pre-wrap">{copy?.body || "Explore the resonance of singing bowls, the rhythm of the breath, or a private practice shaped around you."}</p></Intro><section aria-label="Available experiences" className="wrap pb-24"><ExperienceGrid/></section><Invitation/></>;
}

