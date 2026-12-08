import { Invitation, TeacherIntro } from "@/components/sections";
import { pageMeta } from "@/lib/metadata";
import { publicContent } from "@/lib/platform/public";
import Link from "next/link";

export const metadata = pageMeta("About", "Meet the teacher behind Avtar Wellness and learn about the approach to sound, breath and meditation.", "/about");
export const dynamic = "force-dynamic";

export default async function About() {
  const [about] = await publicContent("page","about");
  return <><TeacherIntro standalone/><section className="section sand"><div className="wrap prose"><p className="eyebrow">Teaching approach</p>
    <h2>{about?.title || "Attention, at a sustainable pace."}</h2>
    {about ? <p className="whitespace-pre-wrap">{about.body}</p> : <>
      <p>I begin by finding out what feels familiar and what you are curious about. That might lead to listening to a singing bowl, noticing the natural rhythm of the breath, or simply getting comfortable in stillness.</p>
      <p>You are welcome to adapt the movement, open your eyes or stop whenever you need to. We can talk about access, sound sensitivity and preferences before we begin.</p></>}
    <Link className="text-link" href="/past-experiences">Past retreats and workshops</Link>
    </div></section><Invitation/></>;
}
