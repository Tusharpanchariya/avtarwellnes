import Link from "next/link";
import { Photo } from "@/components/sections";
import { brand } from "@/lib/content";
import { dateLabel, eventPath, money, safeUrl } from "@/lib/platform/format";
import { detailFields } from "@/lib/platform/forms";
import { availability, publicContent, publicTestimonials, type Testimonial, type WellnessEvent } from "@/lib/platform/public";

export function EventImage({ src,alt,priority = false }: { src?:string;alt:string;priority?:boolean }) {
  const source = safeUrl(src);
  if (!source || source.startsWith("/")) return <Photo src={source ?? "/media/retreat.webp"} alt={source ? alt : ""} className="landscape" priority={priority}/>;
  return <div className="photo landscape"><img src={source} alt={alt} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} width={900} height={675}/></div>;
}

export function eventPrice(event: WellnessEvent) {
  return Math.min(...(event.retreat_packages?.length ? event.retreat_packages.map(item => item.price) : [event.price]));
}

export function EventCards({ events }: { events:WellnessEvent[] }) {
  return <div className="listing-grid">{events.map(event => <article key={event.id} className="event-card">
    <Link href={eventPath(event)} aria-label={event.title}><EventImage src={event.cover_url} alt={event.cover_alt}/></Link>
    <div><p className="eyebrow">{event.destination || (event.format === "online" ? "Online" : event.category || event.kind)} · {dateLabel(event.starts_at,event.timezone)}</p>
      <h3><Link href={eventPath(event)}>{event.title}</Link></h3><p>{event.subtitle || event.description.slice(0,160)}</p>
      <p>{event.state === "archived" || Date.parse(event.ends_at)<Date.now() ? "Past event" : event.state === "closed" || Date.parse(event.booking_deadline)<=Date.now() ? "Registration closed" : `From ${money(eventPrice(event),event.currency)}`}</p>
      {event.state === "published" && Date.parse(event.booking_deadline)>Date.now() && event.seats !== undefined &&
        <p>{event.seats ? `${event.seats} ${event.seats === 1 ? "place" : "places"} available` : "Waitlist open"}</p>}
      <Link href={eventPath(event)} className="text-link">View details</Link>
    </div>
  </article>)}</div>;
}

export function Reviews({ reviews }: { reviews:Testimonial[] }) {
  return reviews.length ? <div className="review-list">{reviews.map(review =>
    <figure key={review.id}><blockquote>{review.body}</blockquote><figcaption>{review.attribution} · {review.event_title}</figcaption></figure>)}</div> :
    <p>Participant reviews will appear here when participants have approved them for publication.</p>;
}

export async function EventDetail({ event,preview = false }: { event:WellnessEvent;preview?:boolean }) {
  const retreat = event.kind === "retreat";
  const [seats,reviews,teacherContent] = await Promise.all([
    preview ? Promise.resolve(null) : availability(event.id),
    preview ? Promise.resolve([]) : publicTestimonials(event.id),
    publicContent("teacher","teacher"),
  ]);
  const open = !preview && event.state === "published" && Date.parse(event.booking_deadline)>Date.now();
  const cover = safeUrl(event.cover_url);
  const map = safeUrl(event.map_url);
  const video = safeUrl(event.video_url);
  const gallery = event.details.gallery?.split(/\r?\n/).map(url => safeUrl(url.trim())).filter((url):url is string => Boolean(url)) ?? [];
  const days = [...(event.retreat_days ?? [])].sort((a,b) => a.day_number-b.day_number);
  const date = retreat ? `${dateLabel(event.starts_at,event.timezone)} to ${dateLabel(event.ends_at,event.timezone)}` :
    `${dateLabel(event.starts_at,event.timezone,true)} (${event.timezone})`;
  const minutes = Math.round((Date.parse(event.ends_at)-Date.parse(event.starts_at))/60000);
  const duration = minutes < 60 ? `${minutes} minutes` : minutes < 1440 ? `${+(minutes/60).toFixed(1)} hours` : `${+(minutes/1440).toFixed(1)} days`;
  const teacher = teacherContent[0];
  return <section className="event-page">
    <header className="event-heading"><p className="eyebrow">{retreat ? "International retreats" : "Classes and workshops"}</p>
      <h1>{event.title}</h1>{event.subtitle && <p>{event.subtitle}</p>}
      <div className="event-meta"><span>{date}</span><span>{duration}</span><span>{[event.venue,event.destination].filter(Boolean).join(", ") || (event.format === "online" ? "Online" : "")}</span></div>
      {cover && <EventImage src={cover} alt={event.cover_alt} priority/>}
    </header>
    <div className="event-columns">
      <div className="event-story prose">
        <section><h2>About this {retreat ? "retreat" : "session"}</h2><p className="whitespace-pre-wrap">{event.description}</p>
          {video && (/\.(mp4|webm)(\?|$)/i.test(video) ? <video controls preload="none" src={video} aria-label="Introductory video"/> : <a className="text-link" href={video}>Watch the introductory video</a>)}</section>
        <section><h2>Your teacher</h2><p>{event.teacher || teacher?.title || brand}</p>{teacher?.body && <p>{teacher.body.split(/\r?\n\r?\n/)[0]}</p>}<Link className="text-link" href="/about">Meet your guide</Link></section>
        {gallery.length>0 && <section><h2>Gallery</h2><div className="gallery">{gallery.map((path,i) => <EventImage key={`${path}-${i}`} src={path} alt={`${event.title} gallery photograph ${i+1}`}/>)}</div></section>}
        {days.length>0 && <section><h2>Daily itinerary</h2>{days.map(day => <details key={day.id}><summary>Day {day.day_number} · {day.title}</summary><p className="whitespace-pre-wrap">{day.activities}</p></details>)}</section>}
        {!!event.retreat_packages?.length && <section><h2>Accommodation packages</h2>{event.retreat_packages.map(item => <article key={item.id}>
          {item.room_image && <EventImage src={item.room_image} alt={item.name}/>}<h3>{item.name}</h3><p className="whitespace-pre-wrap">{item.description}</p>
          <p>{money(item.price,event.currency)}{item.deposit>0 && ` · Deposit ${money(item.deposit,event.currency)}`}</p>
        </article>)}</section>}
        {Object.entries(detailFields).filter(([key]) => key !== "gallery").map(([key,label]) => {
          const value = event.details[key as keyof typeof detailFields];
          return value ? <section key={key}><h2>{label}</h2><p className="whitespace-pre-wrap">{value}</p></section> : null;
        })}
        {map && <section><h2>Location</h2><a className="text-link" href={map}>View venue map</a></section>}
        {event.policy && <section><h2>Booking policy</h2><p className="whitespace-pre-wrap">{event.policy}</p></section>}
        {reviews.length>0 && <section><h2>Participant reflections</h2><Reviews reviews={reviews}/></section>}
      </div>
      <aside className="event-booking">
        <p className="eyebrow">Registration</p><h2>{money(eventPrice(event),event.currency)}</h2>
        <p>{preview ? "Availability appears on the published listing." : open ? (seats ? `${seats} place${seats === 1 ? "" : "s"} available` : "Join the waitlist") : "Registration closed"}</p>
        <p>Deadline {dateLabel(event.booking_deadline,event.timezone,true)} · {event.timezone}</p>
        {open && <Link className="button" href={`/book/${event.slug}`}>{seats ? "Register" : "Join the waitlist"}</Link>}
        {!preview && <Link className="text-link" href={retreat ? `/contact?interest=Retreat&retreat=${encodeURIComponent(event.slug)}` : "/contact"}>Ask a question</Link>}
      </aside>
    </div>
  </section>;
}
